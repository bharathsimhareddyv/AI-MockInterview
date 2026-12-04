import * as SecureStore from "expo-secure-store";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiFetch, normalizeUser, type User } from "@/lib/api";

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  error: string | null;
  signIn: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  signUp: (input: {
    name: string;
    email: string;
    password: string;
    confirmPassword: string;
    consentAccepted: true;
  }) => Promise<void>;
  signOut: () => Promise<void>;
  updateUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const TOKEN_KEY = "ai-interview-access-token";

export function AuthProvider({ children }: React.PropsWithChildren) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const acceptToken = useCallback(async (accessToken: string, fallbackUser?: Partial<User>) => {
    await SecureStore.setItemAsync(TOKEN_KEY, accessToken);
    setError(null);
    setToken(accessToken);
    if (fallbackUser) setUser(normalizeUser(fallbackUser));
    try {
      const profile = await apiFetch<User | { user: User }>("/api/auth/me", { token: accessToken });
      setUser(normalizeUser("user" in profile ? profile.user : profile));
    } catch (profileError) {
      if (!fallbackUser) throw profileError;
      setUser(normalizeUser(fallbackUser));
    }
  }, []);

  const refreshAccessToken = useCallback(async () => {
    const refreshed = await apiFetch<{ accessToken: string }>("/api/auth/refresh", { method: "POST" });
    await SecureStore.setItemAsync(TOKEN_KEY, refreshed.accessToken);
    setToken(refreshed.accessToken);
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const savedToken = await SecureStore.getItemAsync(TOKEN_KEY);
        if (savedToken) {
          try {
            const profile = await apiFetch<User | { user: User }>("/api/auth/me", { token: savedToken });
            if (active) {
              setToken(savedToken);
              setUser(normalizeUser("user" in profile ? profile.user : profile));
              return;
            }
          } catch {
            const refreshed = await apiFetch<{ accessToken: string }>("/api/auth/refresh", { method: "POST" });
            await SecureStore.setItemAsync(TOKEN_KEY, refreshed.accessToken);
            const profile = await apiFetch<User | { user: User }>("/api/auth/me", { token: refreshed.accessToken });
            if (active) {
              setToken(refreshed.accessToken);
              setUser(normalizeUser("user" in profile ? profile.user : profile));
              return;
            }
          }
        }
      } catch (bootstrapError) {
        if (active && bootstrapError instanceof Error && !/401|refresh token/i.test(bootstrapError.message)) {
          setError(bootstrapError.message);
        }
        await SecureStore.deleteItemAsync(TOKEN_KEY);
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!token) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      const payload = token.split(".")[1];
      if (!payload) throw new Error("Access token is invalid.");
      const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
      const claims = JSON.parse(atob(normalized)) as { exp?: number };
      if (!claims.exp) throw new Error("Access token has no expiration.");
      const delay = Math.max(1000, claims.exp * 1000 - Date.now() - 60_000);
      timer = setTimeout(() => {
        void refreshAccessToken().catch(async (refreshError: unknown) => {
          if (!active) return;
          setError(refreshError instanceof Error ? refreshError.message : "Your session expired. Please sign in again.");
          setToken(null);
          setUser(null);
          await SecureStore.deleteItemAsync(TOKEN_KEY);
        });
      }, delay);
    } catch (tokenError) {
      setError(tokenError instanceof Error ? tokenError.message : "Could not read the access token.");
    }
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [token, refreshAccessToken]);

  const signIn = useCallback(async (email: string, password: string, rememberMe = true) => {
    const result = await apiFetch<{ accessToken: string; user: User }>("/api/auth/login", {
      method: "POST",
      body: { email, password, rememberMe },
    });
    await acceptToken(result.accessToken, result.user);
  }, [acceptToken]);

  const signUp = useCallback(async (input: {
    name: string;
    email: string;
    password: string;
    confirmPassword: string;
    consentAccepted: true;
  }) => {
    const result = await apiFetch<{ accessToken: string; user: User }>("/api/auth/register", {
      method: "POST",
      body: input,
    });
    await acceptToken(result.accessToken, result.user);
  }, [acceptToken]);

  const signOut = useCallback(async () => {
    const currentToken = token;
    setToken(null);
    setUser(null);
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    if (currentToken) {
      await apiFetch("/api/auth/logout", { method: "POST", token: currentToken });
    }
  }, [token]);

  const value = useMemo(
    () => ({ user, token, isLoading, error, signIn, signUp, signOut, updateUser: setUser }),
    [user, token, isLoading, error, signIn, signUp, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used within AuthProvider");
  return value;
}
