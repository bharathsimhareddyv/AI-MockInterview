/**
 * @file frontend/src/app/auth/reset/page.tsx
 * Reset password page (linked from email).
 */

"use client";

import { useState, FormEvent, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PasswordStrength } from "@/components/auth/PasswordStrength";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

function ResetContent() {
  const params = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [password, setPassword] = useState("");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const fd = new FormData(e.currentTarget);
    const token = params.get("token");
    const email = params.get("email");
    if (!token || !email) { setError("Invalid reset link."); setLoading(false); return; }
    try {
      const res = await fetch(`${API}/api/auth/reset-password?email=${encodeURIComponent(email)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password: fd.get("password") }),
      });
      const d = await res.json() as { message?: string; error?: string };
      if (res.ok) setDone(true);
      else setError(d.error ?? "Reset failed.");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (done) return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="glass-card max-w-sm w-full p-8 text-center">
        <div className="text-4xl mb-3">🔑</div>
        <h1 className="text-xl font-bold mb-2">Password reset!</h1>
        <p className="text-sm text-slate-400 mb-4">You can now sign in with your new password.</p>
        <Link href="/auth/login" className="btn-primary">Go to Sign in</Link>
      </div>
    </main>
  );

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="glass-card w-full max-w-sm p-8 animate-fade-in-up">
        <h1 className="text-2xl font-bold mb-1">Set new password</h1>
        <p className="text-sm text-slate-400 mb-6">Choose a strong password of at least 8 characters.</p>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <p className="text-sm text-red-400">{error}</p>}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">New password</label>
            <input
              name="password" type="password" required minLength={8}
              value={password} onChange={(e) => setPassword(e.target.value)}
              className="input-field w-full" placeholder="Min. 8 characters"
            />
            <PasswordStrength password={password} />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? "Saving…" : "Reset password"}
          </button>
        </form>
      </div>
    </main>
  );
}

export default function ResetPage() {
  return <Suspense><ResetContent /></Suspense>;
}
