/**
 * @file frontend/src/app/auth/forgot/page.tsx
 * Forgot password — same split layout as login, with Arvi on the 3D stage.
 */

"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { API_BASE_URL } from "@/lib/config";
import { AuthFrame } from "@/components/atelier/AuthFrame";
import { Tile3D } from "@/components/atelier/Tile3D";
import { Alert, Button, ButtonLink, Field } from "@/components/atelier/ui";

const API = API_BASE_URL;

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
    <AuthFrame persona="female" stageCaption="Locked out? It happens. We'll get you back to practising.">
      {sent ? (
        <div className="animate-fade-in-up">
          <Tile3D icon="file" tone="moss" size={56} />
          <h1 className="mt-7 text-[28px] font-bold leading-tight">Check your inbox</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-taupe">If that email is registered, a reset link is on its way.</p>
          <ButtonLink href="/auth/login" size="lg" className="mt-8 w-full">Back to sign in</ButtonLink>
        </div>
      ) : (
        <div className="animate-fade-in-up">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-taupe">Account recovery</p>
          <h1 className="mt-1 text-[28px] font-bold leading-tight">Forgot your password?</h1>
          <p className="mt-2 text-[15px] text-taupe">Enter your email and we&apos;ll send you a reset link.</p>
          <form onSubmit={handleSubmit} className="mt-8 space-y-4" noValidate>
            {error ? <Alert onClose={() => setError("")}>{error}</Alert> : null}
            <Field label="Email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" />
            <Button type="submit" size="lg" loading={loading} className="w-full">{loading ? "Sending…" : "Send reset link"}</Button>
          </form>
          <p className="mt-6 text-center text-sm text-taupe">
            Remembered it? <Link href="/auth/login" className="font-medium text-ink underline decoration-ink/20 underline-offset-4 hover:decoration-ink">Sign in</Link>
          </p>
        </div>
      )}
    </AuthFrame>
  );
}
