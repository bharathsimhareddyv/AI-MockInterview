"use client";

/**
 * Split auth layout: live 3D stage + proof points on the left (desktop),
 * a short stage banner on mobile, and the form column on the right.
 */
import { useEffect, useState, type ReactNode } from "react";
import { Wordmark } from "./Shells";
import { PERSONAS, StageSlot, type Persona } from "./StageSlot";
import { cx } from "./ui";

export const PREVIEW_ENABLED = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_ENABLE_PREVIEW === "true";

/** True on wide screens only — keeps the 3D engine off small phones on auth pages. */
function useIsDesktop() {
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const update = () => setDesktop(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return desktop;
}

const proofPoints = [
  { value: "2", label: "real-time 3D interviewers" },
  { value: "4", label: "session modes" },
  { value: "100", label: "point scored debrief" },
];

export function AuthFrame({ persona = "male", stageCaption, children }: { persona?: Persona; stageCaption?: ReactNode; children: ReactNode }) {
  const desktop = useIsDesktop();
  const who = PERSONAS[persona];
  return (
    <div className="atelier min-h-screen bg-canvas text-ink lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* Stage column */}
      <aside className="relative p-3 lg:sticky lg:top-0 lg:h-screen lg:p-4">
        <StageSlot persona={persona} live={desktop} greet className="h-[200px] sm:h-[260px] lg:h-full"
          label={<span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-clay" />{who.name} · {who.role}</span>}>
        </StageSlot>
        <div className="pointer-events-none absolute inset-x-3 bottom-3 hidden p-6 lg:inset-x-4 lg:bottom-4 lg:block">
          <div className="pointer-events-auto max-w-md rounded-2xl border border-line bg-white/85 p-5 backdrop-blur">
            <p className="font-jakarta text-lg font-semibold leading-snug">{stageCaption ?? "Rehearse with an interviewer who looks back at you."}</p>
            <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-4">
              {proofPoints.map((point) => (
                <div key={point.label}>
                  <dt className="sr-only">{point.label}</dt>
                  <dd className="font-mono text-xl font-medium tabular">{point.value}</dd>
                  <dd className="mt-0.5 text-[11px] leading-tight text-taupe">{point.label}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </aside>

      {/* Form column */}
      <main className="flex min-h-[calc(100vh-200px)] flex-col px-5 pb-10 pt-6 sm:px-10 lg:min-h-screen lg:px-14 lg:pt-8">
        <div className="flex items-center justify-between"><Wordmark /></div>
        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-8">{children}</div>
        <p className="mx-auto max-w-[420px] text-center text-[11px] text-taupe">Your interview audio is processed live and never sold. By continuing you agree to the terms.</p>
      </main>
    </div>
  );
}

export function GoogleMark() {
  return (
    <svg aria-hidden className="h-4 w-4" viewBox="0 0 24 24">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

export function Divider({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 text-xs text-taupe">
      <span className="h-px flex-1 bg-line" />{children}<span className="h-px flex-1 bg-line" />
    </div>
  );
}

/** Selectable persona preview in a beige stage container. */
export function PersonaCard({ persona, selected, onSelect, disabled, footer }: { persona: Persona; selected: boolean; onSelect?: () => void; disabled?: boolean; footer?: ReactNode }) {
  const info = PERSONAS[persona];
  const Tag = onSelect ? "button" : "div";
  return (
    <Tag type={onSelect ? "button" : undefined} onClick={onSelect} disabled={onSelect ? disabled : undefined} aria-pressed={onSelect ? selected : undefined}
      className={cx("group flex w-full flex-col overflow-hidden rounded-2xl border bg-white text-left transition-colors", selected ? "border-ink ring-1 ring-ink" : "border-line hover:border-ink/30", disabled && "opacity-50")}>
      <StageSlot persona={persona} rounded="rounded-none" className="aspect-[4/3] w-full"
        status={selected ? <span className="grid h-6 w-6 place-items-center rounded-full bg-ink text-xs text-canvas">✓</span> : <span className="block h-6 w-6 rounded-full border border-ink/20 bg-white/70" />} />
      <div className="p-3">
        <p className="font-jakarta text-sm font-semibold">{info.name}</p><p className="truncate text-[11px] text-taupe">{info.role}</p>
        <p className="mt-1.5 hidden text-xs leading-relaxed text-taupe sm:block">{info.blurb}</p>
        {footer}
      </div>
    </Tag>
  );
}
