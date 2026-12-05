/**
 * @file frontend/src/app/auth/login/page.tsx
 * Login — Google SSO + email/password, beside the live 3D interviewer stage.
 */

"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth, type AuthUser } from "@/contexts/AuthContext";
import { API_BASE_URL } from "@/lib/config";
import { AuthFrame, Divider, GoogleMark } from "@/components/atelier/AuthFrame";
import { Alert, Button, Field } from "@/components/atelier/ui";

const API = API_BASE_URL;
const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

declare global {
  interface Window { google?: { accounts: { id: { initialize: (config: { client_id: string; callback: (response: { credential: string }) => void }) => void; renderButton: (element: HTMLElement, options: Record<string, unknown>) => void } } } }
}

type AuthResponse = { accessToken?: string; user?: AuthUser; error?: string };

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const googleButtonRef = useRef<HTMLDivElement>(null);

  const finish = (data: AuthResponse) => {
    if (!data.accessToken || !data.user) throw new Error(data.error ?? "Sign-in failed");
    login(data.accessToken, data.user);
    router.push(data.user.role === "admin" ? "/admin" : "/dashboard");
  };

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !googleButtonRef.current) return;
    const render = () => {
      if (!window.google || !googleButtonRef.current) return;
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async ({ credential }) => {
          setLoading(true); setError("");
          try {
            const response = await fetch(`${API}/api/auth/google`, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ idToken: credential }) });
            const data = (await response.json()) as AuthResponse;
            if (!response.ok) throw new Error(data.error ?? "Google sign-in failed");
            finish(data);
          } catch (googleError) { setError(googleError instanceof Error ? googleError.message : "Google sign-in failed"); }
          finally { setLoading(false); }
        },
      });
      window.google.accounts.id.renderButton(googleButtonRef.current, { theme: "outline", size: "large", shape: "pill", text: "continue_with", width: googleButtonRef.current.offsetWidth || 360 });
    };
    if (window.google) { render(); return; }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client"; script.async = true; script.onload = render;
    document.head.appendChild(script);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true); setError("");
    const fd = new FormData(event.currentTarget);
    try {
      const res = await fetch(`${API}/api/auth/login`, {
        method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include",
        body: JSON.stringify({ email: fd.get("email"), password: fd.get("password"), rememberMe: fd.get("rememberMe") === "on" }),
      });
      const data = (await res.json()) as AuthResponse;
      if (!res.ok) setError(data.error ?? "Login failed");
      else finish(data);
    } catch { setError("Network error. Check your connection and try again."); }
    finally { setLoading(false); }
  }

  return (
    <AuthFrame persona="male" stageCaption="Bharath is ready when you are. Pick up where you left off.">
      <h1 className="text-[28px] font-bold leading-tight">Welcome back</h1>
      <p className="mt-1.5 text-sm text-taupe">Sign in to continue your interview practice.</p>

      <div className="mt-7 space-y-3">
        {GOOGLE_CLIENT_ID ? (
          <div ref={googleButtonRef} className="flex min-h-[44px] w-full justify-center" aria-label="Continue with Google" />
        ) : (
          <Button type="button" variant="secondary" size="lg" className="w-full" onClick={() => setError("Google sign-in is not configured for this environment.")}>
            <GoogleMark />Continue with Google
          </Button>
        )}
      </div>

      <div className="my-6"><Divider>or with email</Divider></div>

      {error ? <div className="mb-4"><Alert onClose={() => setError("")}>{error}</Alert></div> : null}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Field label="Email" name="email" type="email" autoComplete="email" required placeholder="you@college.edu" />
        <Field label="Password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required placeholder="••••••••"
          trailing={<button type="button" onClick={() => setShowPassword((value) => !value)} className="text-xs font-medium text-taupe hover:text-ink">{showPassword ? "Hide" : "Show"}</button>} />
        <div className="flex items-center justify-between">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-taupe">
            <input name="rememberMe" type="checkbox" className="h-4 w-4 rounded border-line accent-[#323232]" />
            Keep me signed in
          </label>
          <Link href="/auth/forgot" className="text-sm font-medium text-ink underline-offset-4 hover:underline">Forgot password?</Link>
        </div>
        <Button type="submit" size="lg" loading={loading} className="w-full">{loading ? "Signing in…" : "Sign in"}</Button>
      </form>

      <p className="mt-8 text-center text-sm text-taupe">
        New here? <Link href="/auth/register" className="font-semibold text-ink underline-offset-4 hover:underline">Create an account</Link>
      </p>
    </AuthFrame>
  );
}
