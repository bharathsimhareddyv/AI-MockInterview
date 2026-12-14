/**
 * @file frontend/src/app/auth/reset/page.tsx
 * Reset password page (linked from email).
 */

"use client";

import { useState, FormEvent, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PasswordStrength } from "@/components/auth/PasswordStrength";
import { AuthShell } from "@/components/layout/AuthShell";
import { Keycap } from "@/components/illustrations/Keycap";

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
    <AuthShell title="Password reset" subtitle="You can now sign in with your new password.">
      <Keycap icon="shield" tone="moss" size={56} />
      <Link href="/auth/login" className="btn-primary mt-8">Go to sign in</Link>
    </AuthShell>
  );

  return (
    <AuthShell title="Set new password" subtitle="Choose a strong password of at least 8 characters.">
      <div>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <p className="alert-error">{error}</p>}
          <div>
            <label className="label">New password</label>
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
    </AuthShell>
  );
}

export default function ResetPage() {
  return <Suspense><ResetContent /></Suspense>;
}
