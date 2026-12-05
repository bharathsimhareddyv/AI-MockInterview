/**
 * @file frontend/src/app/auth/register/page.tsx
 * Two-step registration:
 *   1. Account — name, email, password (+ strength), optional phone/college, consent.
 *   2. Onboarding — target role, experience level and interviewer persona,
 *      saved with PATCH /api/profile { completeOnboarding: true }.
 * `?preview=onboarding` opens step 2 with no account (dev / preview builds only).
 */

"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth, type AuthUser } from "@/contexts/AuthContext";
import { API_BASE_URL } from "@/lib/config";
import { updateProfile, type ExperienceLevel, type InterviewerPersona } from "@/lib/api";
import { AuthFrame, Divider, PersonaCard, PREVIEW_ENABLED } from "@/components/atelier/AuthFrame";
import { Alert, Button, Field, cx } from "@/components/atelier/ui";

const API = API_BASE_URL;

interface FieldErrors { name?: string[]; email?: string[]; password?: string[]; confirmPassword?: string[]; consentAccepted?: string[]; _form?: string }

const ROLE_SUGGESTIONS = ["Software Engineer", "Frontend Developer", "Backend Developer", "Data Analyst", "Java Developer", "QA Engineer"];
const LEVELS: Array<{ value: ExperienceLevel; label: string; hint: string }> = [
  { value: "student", label: "Student", hint: "Still in college" },
  { value: "fresher", label: "Fresher", hint: "0–1 years" },
  { value: "junior", label: "Junior", hint: "1–3 years" },
  { value: "mid", label: "Mid-level", hint: "3–6 years" },
  { value: "senior", label: "Senior", hint: "6+ years" },
];

function strength(password: string) {
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  return Math.min(4, score);
}

function Steps({ step }: { step: 1 | 2 }) {
  return (
    <ol className="mb-6 flex items-center gap-3 text-xs font-medium" aria-label="Registration progress">
      {["Account", "Your interview"].map((label, index) => {
        const n = (index + 1) as 1 | 2;
        const done = step > n, current = step === n;
        return (
          <li key={label} className="flex items-center gap-2" aria-current={current ? "step" : undefined}>
            <span className={cx("grid h-6 w-6 place-items-center rounded-full font-mono text-[11px]", done ? "bg-moss text-white" : current ? "bg-ink text-canvas" : "border border-line bg-white text-taupe")}>{done ? "✓" : n}</span>
            <span className={current ? "text-ink" : "text-taupe"}>{label}</span>
            {index === 0 ? <span className="mx-1 h-px w-8 bg-line" /> : null}
          </li>
        );
      })}
    </ol>
  );
}

export default function RegisterPage() {
  const router = useRouter();
  const { login, accessToken, updateUser } = useAuth();
  const [step, setStep] = useState<1 | 2>(1);
  const [preview, setPreview] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");

  const [targetRole, setTargetRole] = useState("");
  const [level, setLevel] = useState<ExperienceLevel | null>(null);
  const [persona, setPersona] = useState<InterviewerPersona>("panel");
  const [saveError, setSaveError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (PREVIEW_ENABLED && new URLSearchParams(window.location.search).get("preview") === "onboarding") { setPreview(true); setStep(2); setFirstName("Priya"); }
  }, []);

  async function createAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true); setErrors({});
    const fd = new FormData(event.currentTarget);
    const body = {
      name: fd.get("name"), email: fd.get("email"), password: fd.get("password"), confirmPassword: fd.get("confirmPassword"),
      phone: fd.get("phone") || undefined, college: fd.get("college") || undefined,
      consentAccepted: fd.get("consent") === "on" ? true : undefined,
    };
    try {
      const res = await fetch(`${API}/api/auth/register`, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify(body) });
      const data = (await res.json()) as { accessToken?: string; user?: AuthUser; errors?: FieldErrors; error?: string };
      if (!res.ok) setErrors(data.errors ?? { _form: data.error ?? "Registration failed" });
      else if (data.accessToken && data.user) {
        login(data.accessToken, data.user);
        if (data.user.role === "admin") { router.push("/admin"); return; }
        setFirstName(String(body.name ?? "").split(" ")[0]);
        setStep(2);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else setErrors({ _form: "Your account was created, but we couldn't sign you in. Log in to continue." });
    } catch { setErrors({ _form: "Network error. Check your connection and try again." }); }
    finally { setLoading(false); }
  }

  async function finishOnboarding(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (targetRole.trim().length < 2) { setSaveError("Tell us the role you're preparing for."); return; }
    if (!level) { setSaveError("Choose your experience level."); return; }
    setSaveError(""); setLoading(true);
    try {
      if (preview) { setSaved(true); return; }
      if (!accessToken) throw new Error("Your session expired. Log in to finish setup.");
      const patch = { targetRole: targetRole.trim(), experienceLevel: level, preferredInterviewer: persona, completeOnboarding: true as const };
      await updateProfile(accessToken, patch);
      updateUser({ targetRole: patch.targetRole, experienceLevel: level, preferredInterviewer: persona, onboardedAt: new Date().toISOString() });
      router.push("/dashboard");
    } catch (error) { setSaveError(error instanceof Error ? error.message : "Could not save your preferences"); }
    finally { setLoading(false); }
  }

  const score = strength(password);
  const strengthLabel = ["Too short", "Weak", "Fair", "Good", "Strong"][score];

  if (step === 2) {
    return (
      <AuthFrame persona={persona} stageCaption={persona === "panel" ? "Bharath and Bhargavi will take turns, just like a real panel." : `${persona === "male" ? "Bharath" : "Bhargavi"} will run your next session.`}>
        <Steps step={2} />
        <h1 className="text-[28px] font-bold leading-tight">{firstName ? `Nice to meet you, ${firstName}.` : "Set up your interview"}</h1>
        <p className="mt-1.5 text-sm text-taupe">Three quick choices so every question fits the job you want.</p>
        {saved ? <div className="mt-4"><Alert tone="success">Preview only — in the app this saves your choices and opens the dashboard.</Alert></div> : null}

        <form onSubmit={finishOnboarding} className="mt-7 space-y-7" noValidate>
          <div>
            <Field label="Target role" name="targetRole" value={targetRole} onChange={(event) => setTargetRole(event.target.value)} maxLength={80} placeholder="e.g. Backend Developer" autoComplete="organization-title" />
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {ROLE_SUGGESTIONS.map((role) => (
                <button key={role} type="button" onClick={() => setTargetRole(role)} className={cx("rounded-full border px-2.5 py-1 text-xs transition-colors", targetRole === role ? "border-ink bg-ink text-canvas" : "border-line bg-white text-taupe hover:text-ink")}>{role}</button>
              ))}
            </div>
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium">Experience level</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup">
              {LEVELS.map((option) => (
                <button key={option.value} type="button" role="radio" aria-checked={level === option.value} onClick={() => setLevel(option.value)}
                  className={cx("rounded-xl border px-3 py-2.5 text-left transition-colors sm:px-2.5", level === option.value ? "border-ink bg-ink text-canvas" : "border-line bg-white hover:border-ink/30")}>
                  <span className="block text-sm font-medium">{option.label}</span>
                  <span className={cx("block font-mono text-[10px]", level === option.value ? "text-canvas/70" : "text-taupe")}>{option.hint}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-2 text-sm font-medium">Your interviewer</legend>
            <div className="grid grid-cols-3 gap-2.5">
              {(["male", "female", "panel"] as const).map((option) => <PersonaCard key={option} persona={option} selected={persona === option} onSelect={() => setPersona(option)} />)}
            </div>
            <p className="mt-2 text-xs text-taupe">You can switch interviewers before any session.</p>
          </fieldset>

          {saveError ? <Alert onClose={() => setSaveError("")}>{saveError}</Alert> : null}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Link href="/dashboard" className="text-center text-sm font-medium text-taupe hover:text-ink">Skip for now</Link>
            <Button type="submit" size="lg" loading={loading} className="sm:min-w-[200px]">Enter the studio →</Button>
          </div>
        </form>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame persona="female" stageCaption="Bhargavi will help you find the right practice plan.">
      <Steps step={1} />
      <h1 className="text-[28px] font-bold leading-tight">Create your account</h1>
      <p className="mt-1.5 text-sm text-taupe">Free to start. Takes under a minute.</p>
      <div className="mt-6"><Link href="/auth/login" className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-line bg-white text-[15px] font-medium hover:bg-[#FAF8F5]">Have a Google account? Sign in with Google</Link></div>
      <div className="my-6"><Divider>or with email</Divider></div>

      {errors._form ? <div className="mb-4"><Alert onClose={() => setErrors({})}>{errors._form}</Alert></div> : null}

      <form onSubmit={createAccount} className="space-y-4" noValidate>
        <Field label="Full name" name="name" autoComplete="name" required placeholder="Priya Sharma" error={errors.name?.[0]} />
        <Field label="Email" name="email" type="email" autoComplete="email" required placeholder="you@college.edu" error={errors.email?.[0]} />
        <div>
          <Field label="Password" name="password" type="password" autoComplete="new-password" required placeholder="At least 8 characters" value={password} onChange={(event) => setPassword(event.target.value)} error={errors.password?.[0]} />
          {password ? (
            <div className="mt-2 flex items-center gap-2" aria-live="polite">
              <div className="flex flex-1 gap-1">{[1, 2, 3, 4].map((bar) => <span key={bar} className={cx("h-1 flex-1 rounded-full", bar <= score ? (score >= 3 ? "bg-moss" : "bg-clay") : "bg-ink/10")} />)}</div>
              <span className="w-16 text-right font-mono text-[11px] text-taupe">{strengthLabel}</span>
            </div>
          ) : null}
        </div>
        <Field label="Confirm password" name="confirmPassword" type="password" autoComplete="new-password" required placeholder="Repeat password" error={errors.confirmPassword?.[0]} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Phone" name="phone" type="tel" autoComplete="tel" placeholder="Optional" />
          <Field label="College" name="college" autoComplete="organization" placeholder="Optional" />
        </div>
        <label className="flex cursor-pointer items-start gap-2.5 text-sm text-taupe">
          <input name="consent" type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-[#323232]" />
          <span>I agree to the terms and to my practice sessions being processed to generate feedback.</span>
        </label>
        {errors.consentAccepted?.[0] ? <p className="text-xs text-[#9C3524]">{errors.consentAccepted[0]}</p> : null}
        <Button type="submit" size="lg" loading={loading} className="w-full">Continue</Button>
      </form>

      <p className="mt-8 text-center text-sm text-taupe">
        Already registered? <Link href="/auth/login" className="font-semibold text-ink underline-offset-4 hover:underline">Sign in</Link>
      </p>
    </AuthFrame>
  );
}
