"use client";

/**
 * @file frontend/src/app/admin/api/resetpassword/page.tsx
 * Admin self-service password reset with the security question.
 * The answer is checked on the server against a bcrypt hash, ignoring
 * upper/lower/title case and extra spaces. Rate-limited and locked after
 * repeated wrong answers. Not linked from the app.
 */
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Wordmark } from "@/components/atelier/Shells";
import { Alert, AtelierRoot, Button, Card, Field } from "@/components/atelier/ui";
import { getAdminRecoveryQuestion, resetAdminPassword } from "@/lib/api";

export default function AdminRecoveryPage() {
  const [question, setQuestion] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    getAdminRecoveryQuestion().then((response) => { setQuestion(response.question); setEnabled(response.enabled); }).catch(() => setQuestion("What is your mother's name?"));
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fd = new FormData(form);
    const input = { email: String(fd.get("email") ?? "").trim(), answer: String(fd.get("answer") ?? ""), newPassword: password, confirmPassword: String(fd.get("confirmPassword") ?? "") };
    if (!input.email || !input.answer.trim()) { setError("Enter your admin email and the answer."); return; }
    if (input.newPassword.length < 10) { setError("Use at least 10 characters for the new password."); return; }
    if (input.newPassword !== input.confirmPassword) { setError("The two passwords don't match."); return; }
    setLoading(true); setError("");
    try { setDone((await resetAdminPassword(input)).message); form.reset(); setPassword(""); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not reset the password"); }
    finally { setLoading(false); }
  }

  return (
    <AtelierRoot className="flex flex-col">
      <header className="flex h-16 items-center px-5 sm:px-8"><Wordmark /></header>
      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <Card className="w-full max-w-[440px] p-6 sm:p-8">
          <div className="mb-5 flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-ink text-canvas" aria-hidden>
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>
            </span>
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-taupe">Admin recovery</span>
          </div>
          <h1 className="text-[24px] font-bold leading-tight">Reset admin password</h1>
          <p className="mt-1.5 text-sm text-taupe">Answer your security question to set a new password. Every signed-in session is signed out afterwards.</p>

          {!enabled ? <div className="mt-5"><Alert>Admin recovery is not enabled on this server.</Alert></div> : null}
          {done ? (
            <div className="mt-6 space-y-4">
              <Alert tone="success">{done}</Alert>
              <Link href="/auth/login" className="flex h-11 w-full items-center justify-center rounded-xl bg-ink text-sm font-medium text-canvas">Go to sign in</Link>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-6 space-y-4" noValidate autoComplete="off">
              {error ? <Alert onClose={() => setError("")}>{error}</Alert> : null}
              <Field label="Admin email" name="email" type="email" autoComplete="username" required placeholder="admin@…" />
              <Field label={question ?? "Security question"} name="answer" type={show ? "text" : "password"} autoComplete="off" required placeholder="Your answer"
                hint="Upper or lower case doesn't matter." trailing={<button type="button" onClick={() => setShow((value) => !value)} className="text-xs font-medium text-taupe hover:text-ink">{show ? "Hide" : "Show"}</button>} />
              <Field label="New password" name="newPassword" type="password" autoComplete="new-password" required value={password} onChange={(event) => setPassword(event.target.value)} hint="At least 10 characters, with a letter and a number." />
              <Field label="Confirm new password" name="confirmPassword" type="password" autoComplete="new-password" required />
              <Button type="submit" size="lg" className="w-full" loading={loading} disabled={!enabled}>Reset password</Button>
              <p className="text-center text-xs text-taupe">After 5 wrong answers this account is locked for 30 minutes.</p>
            </form>
          )}
        </Card>
      </main>
    </AtelierRoot>
  );
}
