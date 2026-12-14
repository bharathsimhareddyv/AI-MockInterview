/**
 * @file frontend/src/components/auth/PasswordStrength.tsx
 * Visual password strength meter.
 */

"use client";

interface PasswordStrengthProps {
  password: string;
}

function getStrength(pw: string): { score: number; label: string; color: string } {
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;

  if (score <= 1) return { score, label: "Weak", color: "bg-[#B3412E]" };
  if (score <= 2) return { score, label: "Fair", color: "bg-[#A66A12]" };
  if (score <= 3) return { score, label: "Good", color: "bg-ink" };
  return { score, label: "Strong", color: "bg-moss" };
}

export function PasswordStrength({ password }: PasswordStrengthProps) {
  if (!password) return null;
  const { score, label, color } = getStrength(password);
  const pct = Math.min((score / 4) * 100, 100);

  return (
    <div className="mt-1.5 space-y-1">
      <div className="h-1.5 w-full rounded-full bg-ink/[0.04]">
        <div
          className={`h-full rounded-full transition-all duration-300 ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-xs text-taupe">
        Password strength: <span className="font-medium text-ink">{label}</span>
      </p>
    </div>
  );
}
