/**
 * @file frontend/src/app/auth/forgot/page.tsx
 * Forgot password page.
 */

"use client";

import { useState, FormEvent } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/layout/AuthShell";
import { Keycap } from "@/components/illustrations/Keycap";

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
    <AuthShell title="Forgot password?" subtitle="Enter your email and we'll send a reset link.">
      <div>
        {sent ? (
          <div>
            <Keycap icon="message" tone="moss" size={56} />
            <p className="mt-6 text-ink-600">If that email is registered, a reset link has been sent.</p>
            <Link href="/auth/login" className="btn-ghost mt-6">Back to sign in</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <p className="alert-error">{error}</p>}
            <div>
              <label className="label">Email</label>
              <input name="email" type="email" required className="input-field w-full" placeholder="you@example.com" />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? "Sending…" : "Send reset link"}
            </button>
            <Link href="/auth/login" className="block text-center text-sm text-ink-500 hover:text-ink">← Back to Sign in</Link>
          </form>
        )}
      </div>
    </AuthShell>
  );
}
