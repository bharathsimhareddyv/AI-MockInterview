/**
 * @file frontend/src/app/auth/forgot/page.tsx
 * Forgot password page.
 */

"use client";

import { useState, FormEvent } from "react";
import Link from "next/link";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export default function ForgotPage() {
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const fd = new FormData(e.currentTarget);
    try {
      const res = await fetch(`${API}/api/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: fd.get("email") }),
      });
      const d = await res.json() as { message?: string; error?: string };
      if (res.ok) setSent(true);
      else setError(d.error ?? "Failed to send reset email.");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="glass-card w-full max-w-sm p-8 animate-fade-in-up">
        <h1 className="text-2xl font-bold mb-1">Forgot password?</h1>
        <p className="text-sm text-slate-400 mb-6">
          Enter your email and we&apos;ll send a reset link.
        </p>
        {sent ? (
          <div className="text-center">
            <div className="text-4xl mb-3">📧</div>
            <p className="text-sm text-slate-300">If that email is registered, a reset link has been sent.</p>
            <Link href="/auth/login" className="btn-ghost mt-4 inline-block text-sm">Back to Sign in</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <p className="text-sm text-red-400">{error}</p>}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Email</label>
              <input name="email" type="email" required className="input-field w-full" placeholder="you@example.com" />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? "Sending…" : "Send reset link"}
            </button>
            <Link href="/auth/login" className="block text-center text-sm text-slate-400 hover:text-slate-200">← Back to Sign in</Link>
          </form>
        )}
      </div>
    </main>
  );
}
