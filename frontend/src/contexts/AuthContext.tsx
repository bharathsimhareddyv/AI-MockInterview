/**
 * @file frontend/src/contexts/AuthContext.tsx
 * React context for authentication state.
 * Stores the access token in memory (not localStorage).
 * Calls /api/auth/refresh on mount and before the token expires.
 */

"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import { API_BASE_URL } from "@/lib/config";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "student" | "admin";
  avatarUrl?: string;
  monthlyMinutesUsed?: number;
  monthlyMinutesQuota?: number;
  technologies?: Array<{
    techId: string;
    name: string;
    selfLevel: "beginner" | "intermediate" | "advanced";
    goal?: string;
    addedAt: string;
  }>;
  targetRole?: string;
  experienceLevel?: "student" | "fresher" | "junior" | "mid" | "senior";
  preferredInterviewer?: "male" | "female" | "panel";
  onboardedAt?: string;
}

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  isLoading: boolean;
}

interface AuthContextValue extends AuthState {
  login: (accessToken: string, user: AuthUser) => void;
  updateUser: (patch: Partial<AuthUser>) => void;
  logout: () => Promise<void>;
  refreshToken: () => Promise<boolean>;
}

// ─── Context ──────────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextValue | null>(null);

const API = API_BASE_URL;

// ─── Provider ─────────────────────────────────────────────────────────────────

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    accessToken: null,
    isLoading: true,
  });
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Attempt to refresh the access token using the httpOnly cookie. */
  const refreshToken = useCallback(async (): Promise<boolean> => {
    try {
      const res = await fetch(`${API}/api/auth/refresh`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) {
        setState({ user: null, accessToken: null, isLoading: false });
        return false;
      }
      const data = (await res.json()) as { accessToken: string };

      // Decode user info from token payload (simple base64 decode — no verify needed here)
      const [, payloadB64] = data.accessToken.split(".");
      const payload = JSON.parse(atob(payloadB64)) as {
        sub: string;
        email: string;
        role: "student" | "admin";
        exp: number;
      };

      // Fetch full user profile
      const profileRes = await fetch(`${API}/api/auth/me`, {
        headers: { Authorization: `Bearer ${data.accessToken}` },
        credentials: "include",
      });
      const user: AuthUser = profileRes.ok
        ? await profileRes.json()
        : { id: payload.sub, name: "", email: payload.email, role: payload.role };

      setState({ user, accessToken: data.accessToken, isLoading: false });

      // Schedule next refresh 1 minute before expiry
      const msUntilExpiry = payload.exp * 1000 - Date.now() - 60_000;
      if (msUntilExpiry > 0) {
        if (refreshTimer.current) clearTimeout(refreshTimer.current);
        refreshTimer.current = setTimeout(refreshToken, msUntilExpiry);
      }

      return true;
    } catch {
      setState({ user: null, accessToken: null, isLoading: false });
      return false;
    }
  }, []);

  /** Called after successful login. */
  const login = useCallback(
    (accessToken: string, user: AuthUser) => {
      setState({ user, accessToken, isLoading: false });
      // Schedule refresh
      const [, payloadB64] = accessToken.split(".");
      const payload = JSON.parse(atob(payloadB64)) as { exp: number };
      const msUntilExpiry = payload.exp * 1000 - Date.now() - 60_000;
      if (msUntilExpiry > 0) {
        if (refreshTimer.current) clearTimeout(refreshTimer.current);
        refreshTimer.current = setTimeout(refreshToken, msUntilExpiry);
      }
    },
    [refreshToken]
  );

  const updateUser = useCallback((patch: Partial<AuthUser>) => {
    setState((current) => ({
      ...current,
      user: current.user ? { ...current.user, ...patch } : current.user,
    }));
  }, []);

  /** Logout: revoke refresh token on server, clear state. */
  const logout = useCallback(async () => {
    if (state.accessToken) {
      await fetch(`${API}/api/auth/logout`, {
        method: "POST",
        credentials: "include",
        headers: { Authorization: `Bearer ${state.accessToken}` },
      }).catch(() => {}); // best-effort
    }
    if (refreshTimer.current) clearTimeout(refreshTimer.current);
    setState({ user: null, accessToken: null, isLoading: false });
  }, [state.accessToken]);

  // On mount: try to restore session via refresh cookie
  useEffect(() => {
    refreshToken();
    return () => {
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <AuthContext.Provider value={{ ...state, login, updateUser, logout, refreshToken }}>
      {children}
    </AuthContext.Provider>
  );
}

/** Hook to access auth context. Must be inside <AuthProvider>. */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
