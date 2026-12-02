/**
 * @file frontend/src/app/auth/verify/page.tsx
 * Email verification page – called from the email link.
 */

"use client";

import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

function VerifyContent() {
  const params = useSearchParams();
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const token = params.get("token");
    const email = params.get("email");
    if (!token || !email) {
      setStatus("error");
      setMessage("Invalid verification link.");
      return;
    }
    fetch(`${API}/api/auth/verify?token=${token}&email=${encodeURIComponent(email)}`)
      .then((r) => r.json())
      .then((d: { message?: string; error?: string }) => {
        if (d.message) { setStatus("success"); setMessage(d.message); }
        else { setStatus("error"); setMessage(d.error ?? "Verification failed."); }
      })
      .catch(() => { setStatus("error"); setMessage("Network error."); });
  }, [params]);

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="glass-card w-full max-w-sm p-8 text-center animate-fade-in-up">
        <div className="text-5xl mb-4">
          {status === "loading" ? "⏳" : status === "success" ? "✅" : "❌"}
        </div>
        <h1 className="text-xl font-bold mb-2">
          {status === "loading" ? "Verifying…" : status === "success" ? "Email Verified!" : "Verification Failed"}
        </h1>
        <p className="text-sm text-slate-400 mb-6">{message}</p>
        {status !== "loading" && (
          <Link href="/auth/login" className="btn-primary">Go to Sign in</Link>
        )}
      </div>
    </main>
  );
}

export default function VerifyPage() {
  return <Suspense><VerifyContent /></Suspense>;
}
