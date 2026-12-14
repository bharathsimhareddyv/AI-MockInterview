/**
 * @file frontend/src/app/auth/reset/page.tsx
 * Reset password (linked from email) — split layout with Avik on the 3D stage.
 */

"use client";

import { useState, type FormEvent, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { PasswordStrength } from "@/components/auth/PasswordStrength";
import { API_BASE_URL } from "@/lib/config";
import { AuthFrame } from "@/components/atelier/AuthFrame";
import { Tile3D } from "@/components/atelier/Tile3D";
import { Alert, Button, ButtonLink, Field } from "@/components/atelier/ui";

const API = API_BASE_URL;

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

  return (
    <AuthFrame persona="male" stageCaption="A fresh password, then straight back to practice.">
      {done ? (
        <div className="animate-fade-in-up">
          <Tile3D icon="user" tone="moss" size={56} />
          <h1 className="mt-7 text-[28px] font-bold leading-tight">Password updated</h1>
          <p className="mt-2 text-[15px] text-taupe">You can now sign in with your new password.</p>
          <ButtonLink href="/auth/login" size="lg" className="mt-8 w-full">Go to sign in</ButtonLink>
        </div>
      ) : (
        <div className="animate-fade-in-up">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-taupe">Account recovery</p>
          <h1 className="mt-1 text-[28px] font-bold leading-tight">Set a new password</h1>
          <p className="mt-2 text-[15px] text-taupe">Choose a strong password of at least 8 characters.</p>
          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            {error ? <Alert onClose={() => setError("")}>{error}</Alert> : null}
            <div>
              <Field label="New password" name="password" type="password" autoComplete="new-password" required minLength={8}
                value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min. 8 characters" />
              <PasswordStrength password={password} />
            </div>
            <Button type="submit" size="lg" loading={loading} className="w-full">{loading ? "Saving…" : "Reset password"}</Button>
          </form>
        </div>
      )}
    </AuthFrame>
  );
}

export default function ResetPage() {
  return <Suspense><ResetContent /></Suspense>;
}
