/**
 * @file frontend/src/app/auth/login/page.tsx
 * Full login page with email, password, remember-me, and Google sign-in stub.
 */

"use client";

import { useState, FormEvent, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { API_BASE_URL } from "@/lib/config";
import { Logo } from "@/components/brand/Brand";

const API = API_BASE_URL;
const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

declare global {
  interface Window { google?: { accounts: { id: { initialize: (config: { client_id: string; callback: (response: { credential: string }) => void }) => void; renderButton: (element: HTMLElement, options: Record<string, unknown>) => void } } } }
}

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const googleButtonRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !googleButtonRef.current) return;
    const render = () => {
      if (!window.google || !googleButtonRef.current) return;
      window.google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: async ({ credential }) => {
        setLoading(true); setError("");
        try {
          const response = await fetch(`${API}/api/auth/google`, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ idToken: credential }) });
          const data = await response.json() as { accessToken?: string; user?: { id: string; name: string; email: string; role: "student" | "admin"; avatarUrl?: string }; error?: string };
          if (!response.ok || !data.accessToken || !data.user) throw new Error(data.error ?? "Google sign-in failed");
          login(data.accessToken, data.user); router.push(data.user.role === "admin" ? "/admin" : "/dashboard");
        } catch (googleError) { setError(googleError instanceof Error ? googleError.message : "Google sign-in failed"); } finally { setLoading(false); }
      } });
      window.google.accounts.id.renderButton(googleButtonRef.current, { theme: "filled_black", size: "large", width: 320 });
    };
    if (window.google) { render(); return; }
    const script = document.createElement("script"); script.src = "https://accounts.google.com/gsi/client"; script.async = true; script.onload = render; document.head.appendChild(script);
  }, [login, router]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const fd = new FormData(e.currentTarget);
    const body = {
      email: fd.get("email"),
      password: fd.get("password"),
      rememberMe: fd.get("rememberMe") === "on",
    };

    try {
      const res = await fetch(`${API}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });

      const data = await res.json() as {
        accessToken?: string;
        user?: { id: string; name: string; email: string; role: "student" | "admin"; avatarUrl?: string };
        error?: string;
        errors?: Record<string, string[]>;
      };

      if (!res.ok) {
        setError(data.error ?? "Login failed");
      } else if (data.accessToken && data.user) {
        login(data.accessToken, data.user);
        router.push(data.user.role === "admin" ? "/admin" : "/dashboard");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm animate-fade-in-up">
        <div className="mb-6 flex flex-col items-center text-center">
          <Link href="/" aria-label="Home"><Logo size={72} /></Link>
          <h1 className="mt-4 font-display text-3xl font-extrabold">Log in</h1>
          <p className="mt-1 text-sm text-slate-400">Welcome back to AI Mentor Studio</p>
        </div>
      <div className="glow-card p-7">

        {error && (
          <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">Email</label>
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              className="input-field w-full"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-sm font-medium text-slate-300">Password</label>
              <Link href="/auth/forgot" className="text-xs text-violet-400 hover:underline">
                Forgot password?
              </Link>
            </div>
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className="input-field w-full"
              placeholder="••••••••"
            />
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              name="rememberMe"
              type="checkbox"
              className="h-4 w-4 rounded border-white/20 bg-navy-800 text-violet-500"
            />
            <span className="text-sm text-slate-400">Remember me for 7 days</span>
          </label>

          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? "Logging in…" : "Log in"}
          </button>
        </form>

        {GOOGLE_CLIENT_ID ? <div ref={googleButtonRef} className="mt-4 flex justify-center" /> : null}
        <div className="mt-4 flex items-center gap-3">
          <hr className="flex-1 border-white/10" />
          <span className="text-xs text-slate-500">or</span>
          <hr className="flex-1 border-white/10" />
        </div>
        <button
          type="button"
          className="btn-ghost w-full mt-4 flex items-center justify-center gap-2 text-sm"
          onClick={() => setError(GOOGLE_CLIENT_ID ? "Use the Google button above to continue." : "Google sign-in is not configured for this environment.")}
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          Continue with Google
        </button>

      </div>
        <p className="mt-6 text-center text-sm text-slate-400">
          New here?{" "}
          <Link href="/auth/register" className="font-semibold text-violet-300 hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </main>
  );
}
