/**
 * @file frontend/src/app/auth/register/page.tsx
 * Full register page: name, email, password with strength meter,
 * confirm password, optional phone/college, consent checkbox.
 */

"use client";

import { useState, FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PasswordStrength } from "@/components/auth/PasswordStrength";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

interface FieldErrors {
  name?: string[];
  email?: string[];
  password?: string[];
  confirmPassword?: string[];
  consentAccepted?: string[];
  _form?: string;
}

export default function RegisterPage() {
  const router = useRouter();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [password, setPassword] = useState("");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setErrors({});

    const fd = new FormData(e.currentTarget);
    const body = {
      name: fd.get("name"),
      email: fd.get("email"),
      password: fd.get("password"),
      confirmPassword: fd.get("confirmPassword"),
      phone: fd.get("phone") || undefined,
      college: fd.get("college") || undefined,
      consentAccepted: fd.get("consent") === "on" ? true : undefined,
    };

    try {
      const res = await fetch(`${API}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json() as { errors?: FieldErrors; error?: string; message?: string };

      if (!res.ok) {
        setErrors(data.errors ?? { _form: data.error ?? "Registration failed" });
      } else {
        setSuccess(true);
      }
    } catch {
      setErrors({ _form: "Network error. Please try again." });
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <div className="glass-card max-w-md w-full p-8 text-center animate-fade-in-up">
          <div className="text-5xl mb-4">📧</div>
          <h1 className="text-2xl font-bold mb-2">Check your email</h1>
          <p className="text-slate-400 text-sm mb-6">
            We&apos;ve sent a verification link to your email address.
            Click it to activate your account.
          </p>
          <Link href="/auth/login" className="btn-ghost text-sm">
            Back to Sign in
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-16">
      <div className="glass-card w-full max-w-md p-8 animate-fade-in-up">
        {/* Header */}
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold">Create your account</h1>
          <p className="mt-1 text-sm text-slate-400">
            Start practising with{" "}
            <span className="text-violet-400 font-medium">Bharath</span>, your AI-powered mentor
          </p>
        </div>

        {errors._form && (
          <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
            {errors._form}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {/* Name */}
          <Field label="Full name" name="name" placeholder="Priya Sharma" error={errors.name?.[0]} />

          {/* Email */}
          <Field label="Email" name="email" type="email" placeholder="you@example.com" error={errors.email?.[0]} />

          {/* Password */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">
              Password
            </label>
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field w-full"
              placeholder="Min. 8 characters"
            />
            <PasswordStrength password={password} />
            {errors.password?.[0] && <FieldError msg={errors.password[0]} />}
          </div>

          {/* Confirm password */}
          <Field
            label="Confirm password"
            name="confirmPassword"
            type="password"
            placeholder="Same password again"
            error={errors.confirmPassword?.[0]}
            autoComplete="new-password"
          />

          {/* Optional fields */}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Phone (optional)" name="phone" placeholder="+91 98765 43210" />
            <Field label="College (optional)" name="college" placeholder="IIT Bombay" />
          </div>

          {/* Consent */}
          <div>
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                name="consent"
                type="checkbox"
                required
                className="mt-0.5 h-4 w-4 rounded border-white/20 bg-navy-800 text-violet-500 focus:ring-violet-500"
              />
              <span className="text-sm text-slate-400">
                I agree to the{" "}
                <Link href="/terms" className="text-violet-400 hover:underline">Terms of Service</Link>{" "}
                and{" "}
                <Link href="/privacy" className="text-violet-400 hover:underline">Privacy Policy</Link>,
                and understand I am interacting with an AI-powered mentor.
              </span>
            </label>
            {errors.consentAccepted?.[0] && <FieldError msg={errors.consentAccepted[0]} />}
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? "Creating account…" : "Create account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-400">
          Already have an account?{" "}
          <Link href="/auth/login" className="text-violet-400 hover:underline font-medium">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function Field({
  label,
  name,
  type = "text",
  placeholder,
  error,
  autoComplete,
}: {
  label: string;
  name: string;
  type?: string;
  placeholder?: string;
  error?: string;
  autoComplete?: string;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-300 mb-1.5">{label}</label>
      <input
        name={name}
        type={type}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className="input-field w-full"
      />
      {error && <FieldError msg={error} />}
    </div>
  );
}

function FieldError({ msg }: { msg: string }) {
  return <p className="mt-1 text-xs text-red-400">{msg}</p>;
}
