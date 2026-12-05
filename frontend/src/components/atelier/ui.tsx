"use client";

/**
 * Atelier UI primitives — the light "architectural beige & charcoal" system.
 * Tokens (tailwind.config.js): canvas #F5F1EC · stage #DDD0C8 · ink #323232 ·
 * taupe #6E6A66 · clay #C86D51 (AI accent) · moss #2E6F40 (positive) ·
 * line rgba(50,50,50,0.10). Headings: Plus Jakarta Sans. Body: Inter.
 * Numbers that matter (scores, metrics, timestamps): JetBrains Mono.
 */
import Link from "next/link";
import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";

export function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

/** Full-bleed light surface. Covers the dark Aurora backdrop of the root layout. */
export function AtelierRoot({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("atelier relative isolate min-h-screen bg-canvas text-ink antialiased", className)}>{children}</div>;
}

// ─── Buttons ────────────────────────────────────────────────────────────────

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "accent";
type ButtonSize = "sm" | "md" | "lg";

const buttonBase = "inline-flex select-none items-center justify-center gap-2 rounded-xl font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45";
const buttonVariants: Record<ButtonVariant, string> = {
  primary: "bg-ink text-canvas hover:bg-[#1F1F1F]",
  secondary: "border border-line bg-white text-ink hover:bg-[#FAF8F5]",
  ghost: "text-ink hover:bg-ink/[0.05]",
  danger: "border border-[#B3412E]/25 bg-white text-[#9C3524] hover:bg-[#B3412E]/[0.06]",
  accent: "bg-clay text-white hover:bg-[#B65F44]",
};
const buttonSizes: Record<ButtonSize, string> = { sm: "h-8 px-3 text-xs", md: "h-10 px-4 text-sm", lg: "h-12 px-5 text-[15px]" };

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string) {
  return cx(buttonBase, buttonVariants[variant], buttonSizes[size], className);
}

export function Button({ variant = "primary", size = "md", className, loading, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize; loading?: boolean }) {
  return (
    <button {...props} disabled={props.disabled || loading} className={buttonClass(variant, size, className)}>
      {loading ? <Spinner /> : null}
      {children}
    </button>
  );
}

export function ButtonLink({ href, variant = "primary", size = "md", className, children }: { href: string; variant?: ButtonVariant; size?: ButtonSize; className?: string; children: ReactNode }) {
  return <Link href={href} className={buttonClass(variant, size, className)}>{children}</Link>;
}

export function Spinner({ className }: { className?: string }) {
  return <span aria-hidden className={cx("h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent", className)} />;
}

// ─── Surfaces ───────────────────────────────────────────────────────────────

export function Card({ children, className, as: Tag = "section", id }: { children: ReactNode; className?: string; as?: "section" | "div" | "article" | "aside"; id?: string }) {
  return <Tag id={id} className={cx("rounded-2xl border border-line bg-white", className)}>{children}</Tag>;
}

export function CardHeader({ eyebrow, title, description, action }: { eyebrow?: string; title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
        <h2 className="text-[17px] font-semibold text-ink">{title}</h2>
        {description ? <p className="mt-1 text-sm text-taupe">{description}</p> : null}
      </div>
      {action ? <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div> : null}
    </div>
  );
}

export function Eyebrow({ children, tone = "taupe" }: { children: ReactNode; tone?: "taupe" | "clay" }) {
  return <p className={cx("mb-1 text-[11px] font-semibold uppercase tracking-[0.14em]", tone === "clay" ? "text-clay" : "text-taupe")}>{children}</p>;
}

// ─── Form controls ──────────────────────────────────────────────────────────

const inputClass = "h-11 w-full rounded-xl border border-line bg-white px-3.5 text-[15px] text-ink placeholder:text-taupe/60 transition-colors hover:border-ink/25 focus:border-ink focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-ink/10 disabled:bg-canvas";

export function Field({ label, hint, error, trailing, className, id, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: ReactNode; error?: string; trailing?: ReactNode }) {
  const fieldId = id ?? `f-${props.name ?? label.replace(/\s+/g, "-").toLowerCase()}`;
  return (
    <div className={className}>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={fieldId} className="text-sm font-medium text-ink">{label}</label>
        {trailing}
      </div>
      <input id={fieldId} aria-invalid={error ? true : undefined} aria-describedby={error ? `${fieldId}-error` : undefined} className={cx(inputClass, error && "border-[#B3412E]/60")} {...props} />
      {error ? <p id={`${fieldId}-error`} className="mt-1.5 text-xs text-[#9C3524]">{error}</p> : hint ? <p className="mt-1.5 text-xs text-taupe">{hint}</p> : null}
    </div>
  );
}

export function SelectField({ label, children, className, id, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { label?: string }) {
  const fieldId = id ?? `s-${props.name ?? label ?? "select"}`;
  return (
    <div className={className}>
      {label ? <label htmlFor={fieldId} className="mb-1.5 block text-sm font-medium text-ink">{label}</label> : null}
      <select id={fieldId} className={cx(inputClass, "appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%2212%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%236E6A66%22 stroke-width=%222%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[length:14px] bg-[right_12px_center] bg-no-repeat pr-9")} {...props}>{children}</select>
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder, className, shortcut }: { value: string; onChange: (value: string) => void; placeholder: string; className?: string; shortcut?: string }) {
  return (
    <label className={cx("relative flex items-center", className)}>
      <span className="sr-only">{placeholder}</span>
      <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute left-3 h-4 w-4 text-taupe" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      <input type="search" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className={cx(inputClass, "h-10 pl-9 text-sm", shortcut && "pr-14")} />
      {shortcut ? <kbd className="pointer-events-none absolute right-2.5 rounded-md border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-taupe">{shortcut}</kbd> : null}
    </label>
  );
}

/** Segmented control (single choice). */
export function Segmented<T extends string>({ value, onChange, options, label, size = "md" }: { value: T; onChange: (value: T) => void; options: Array<{ value: T; label: ReactNode }>; label: string; size?: "sm" | "md" }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl border border-line bg-white p-0.5">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button key={option.value} type="button" role="radio" aria-checked={active} onClick={() => onChange(option.value)}
            className={cx("rounded-[10px] font-medium transition-colors", size === "sm" ? "px-2.5 py-1 text-xs" : "px-3.5 py-1.5 text-sm", active ? "bg-ink text-canvas" : "text-taupe hover:text-ink")}>
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

// ─── Data display ───────────────────────────────────────────────────────────

/** Score pill in JetBrains Mono. Tone follows the score band, label is always text. */
export function ScoreBadge({ score, size = "md", suffix = true }: { score: number | null | undefined; size?: "sm" | "md" | "lg"; suffix?: boolean }) {
  const sizes = { sm: "h-6 px-2 text-[11px]", md: "h-7 px-2.5 text-xs", lg: "h-9 px-3 text-sm" };
  if (score === null || score === undefined) return <span className={cx("inline-flex items-center rounded-lg border border-dashed border-ink/20 font-mono text-taupe", sizes[size])}>—</span>;
  const tone = score >= 75 ? "bg-moss-soft text-moss border-moss/15" : score >= 50 ? "bg-[#F1ECE6] text-ink border-line" : "bg-clay-soft text-[#9C4B33] border-clay/20";
  return (
    <span className={cx("inline-flex items-center rounded-lg border font-mono font-medium tabular", tone, sizes[size])}>
      {Math.round(score)}{suffix ? <span className="opacity-55">/100</span> : null}
    </span>
  );
}

export function Chip({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "clay" | "moss" | "ink"; className?: string }) {
  const tones = { neutral: "border-line bg-white text-taupe", clay: "border-clay/20 bg-clay-soft text-[#9C4B33]", moss: "border-moss/15 bg-moss-soft text-moss", ink: "border-ink bg-ink text-canvas" };
  return <span className={cx("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium", tones[tone], className)}>{children}</span>;
}

export function StatusDot({ tone = "moss", pulse }: { tone?: "moss" | "clay" | "taupe"; pulse?: boolean }) {
  const color = tone === "moss" ? "bg-moss" : tone === "clay" ? "bg-clay" : "bg-taupe";
  return (
    <span className="relative inline-flex h-2 w-2" aria-hidden>
      {pulse ? <span className={cx("absolute inset-0 animate-ping rounded-full opacity-40", color)} /> : null}
      <span className={cx("relative h-2 w-2 rounded-full", color)} />
    </span>
  );
}

/** KPI tile: label, mono value, optional unit / delta / footnote. */
export function Kpi({ label, value, unit, delta, foot, tone }: { label: string; value: ReactNode; unit?: string; delta?: number | null; foot?: ReactNode; tone?: "clay" | "moss" }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4 sm:p-5">
      <p className="flex items-center gap-2 text-xs font-medium text-taupe">{tone ? <StatusDot tone={tone} /> : null}{label}</p>
      <p className="mt-2 flex items-baseline gap-1.5">
        <span className="font-mono text-[26px] font-medium leading-none tracking-tight text-ink tabular sm:text-[30px]">{value}</span>
        {unit ? <span className="font-mono text-xs text-taupe">{unit}</span> : null}
        {delta !== undefined && delta !== null && delta !== 0 ? (
          <span className={cx("ml-1 font-mono text-xs", delta > 0 ? "text-moss" : "text-[#9C4B33]")}>{delta > 0 ? "▲" : "▼"} {Math.abs(delta)}</span>
        ) : null}
      </p>
      {foot ? <div className="mt-2 text-xs text-taupe">{foot}</div> : null}
    </div>
  );
}

export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} className="h-1.5 overflow-hidden rounded-full bg-ink/[0.07]">
      <div className={cx("h-full rounded-full", pct > 90 ? "bg-clay" : "bg-ink")} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Alert({ tone = "error", children, onClose }: { tone?: "error" | "success" | "info"; children: ReactNode; onClose?: () => void }) {
  const tones = { error: "border-[#B3412E]/20 bg-[#FBEFEA] text-[#8A2F20]", success: "border-moss/20 bg-moss-soft text-moss", info: "border-line bg-white text-ink" };
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cx("flex items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-sm", tones[tone])}>
      <div className="min-w-0">{children}</div>
      {onClose ? <button type="button" onClick={onClose} aria-label="Dismiss" className="shrink-0 opacity-60 hover:opacity-100">✕</button> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cx("animate-pulse rounded-xl bg-ink/[0.06]", className)} />;
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-ink/15 px-6 py-10 text-center">
      <p className="font-jakarta text-[15px] font-semibold text-ink">{title}</p>
      {children ? <p className="mt-1 max-w-sm text-sm text-taupe">{children}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

/** Right-hand drawer on desktop, bottom sheet on mobile. Esc / backdrop closes. */
export function Sheet({ open, onClose, title, subtitle, children, width = "md" }: { open: boolean; onClose: () => void; title: ReactNode; subtitle?: ReactNode; children: ReactNode; width?: "md" | "lg" }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="atelier fixed inset-0 z-50 !bg-transparent" role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-ink/25 backdrop-blur-[2px]" />
      <div className={cx("absolute inset-x-0 bottom-0 flex max-h-[88vh] flex-col rounded-t-3xl border border-line bg-canvas sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:rounded-none sm:rounded-l-3xl", width === "lg" ? "sm:w-[640px]" : "sm:w-[480px]")}>
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold">{title}</h2>
            {subtitle ? <div className="mt-0.5 text-sm text-taupe">{subtitle}</div> : null}
          </div>
          <button type="button" onClick={onClose} className={buttonClass("ghost", "sm")} aria-label="Close panel">✕</button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
      </div>
    </div>
  );
}

// ─── Formatting helpers ─────────────────────────────────────────────────────

export function formatMinutes(minutes: number) {
  if (!minutes) return "0m";
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return h ? `${h}h ${m.toString().padStart(2, "0")}m` : `${m}m`;
}

export function formatDate(value: string | Date | null | undefined, withTime = false) {
  if (!value) return "—";
  const date = new Date(value);
  return date.toLocaleDateString(undefined, { day: "2-digit", month: "short", ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}) });
}

export function timeAgo(value: string | Date | null | undefined) {
  if (!value) return "never";
  const seconds = Math.max(0, (Date.now() - new Date(value).getTime()) / 1000);
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

export const modeLabel = (mode: string) => ({ interview: "Interview", mentor_class: "Mentor class", mixed: "Mixed", communication: "Communication" }[mode] ?? mode.replace(/_/g, " "));
