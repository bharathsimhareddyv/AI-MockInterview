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
import { AuthShell } from "@/components/layout/AuthShell";
import { Keycap } from "@/components/illustrations/Keycap";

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
      <AuthShell
        title="Check your email"
        subtitle="We've sent a verification link to your email address. Click it to activate your account."
      >
        <Keycap icon="message" tone="moss" size={56} />
        <Link href="/auth/login" className="btn-primary mt-8">
          Back to sign in
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Create your account"
      screen="code"
      subtitle={<>Start practising with <span className="font-medium text-clay-500">Bharath</span>, your AI-powered mentor.</>}
    >
      <div>

        {errors._form && (
          <div className="mb-4 alert-error">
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
            <label className="label">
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
                className="mt-0.5 h-4 w-4 rounded border-paper-400 accent-ink"
              />
              <span className="text-sm text-ink-500">
                I agree to the{" "}
                <Link href="/terms" className="link">Terms of Service</Link>{" "}
                and{" "}
                <Link href="/privacy" className="link">Privacy Policy</Link>,
                and understand I am interacting with an AI-powered mentor.
              </span>
            </label>
            {errors.consentAccepted?.[0] && <FieldError msg={errors.consentAccepted[0]} />}
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? "Creating account…" : "Create account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-ink-500">
          Already have an account?{" "}
          <Link href="/auth/login" className="link">
            Sign in
          </Link>
        </p>
      </div>
    </AuthShell>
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
      <label className="label">{label}</label>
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
  return <p className="mt-1 text-xs text-clay-700">{msg}</p>;
}
