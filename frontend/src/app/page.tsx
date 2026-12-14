/**
 * @file frontend/src/app/page.tsx
 * Landing page — warm paper theme with 3D desk scenes.
 */

import Link from "next/link";
import { SiteNav } from "@/components/layout/SiteNav";
import { LaptopDesk } from "@/components/illustrations/LaptopDesk";
import { Keycap, type KeycapTone } from "@/components/illustrations/Keycap";
import { Icon, type IconName } from "@/components/ui/Icon";

const FEATURES: { icon: IconName; tone: KeycapTone; title: string; body: string }[] = [
  { icon: "mic", tone: "ink", title: "Live voice interviews", body: "Speak your answers out loud. Bharath listens, follows up and pushes on weak spots like a real panel." },
  { icon: "code", tone: "clay", title: "Coding rounds", body: "Solve problems in a built-in editor while you talk through your approach, then get a code walkthrough." },
  { icon: "chart", tone: "moss", title: "Scored reports", body: "Every session ends with a score, a transcript and specific fixes for clarity, depth and structure." },
  { icon: "users", tone: "sand", title: "Mentor classes", body: "Join scheduled sessions on the topics you keep missing: system design, DSA, behavioural." },
  { icon: "clock", tone: "sand", title: "Track your streak", body: "See practice time, active days and score trends so you know whether you're improving." },
  { icon: "shield", tone: "ink", title: "Private by default", body: "Your recordings and reports stay in your account. Nothing is shared without you choosing to." },
];

const STEPS: { n: string; title: string; body: string; screen: "interview" | "code" | "report" }[] = [
  { n: "01", title: "Pick a role and topics", body: "Choose the track, difficulty and length. Bharath builds the question plan.", screen: "interview" },
  { n: "02", title: "Interview out loud", body: "Answer by voice, write code when asked, and handle follow-up questions.", screen: "code" },
  { n: "03", title: "Read your report", body: "Get a score, a full transcript and the three things to fix before next time.", screen: "report" },
];

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <SiteNav />

      {/* ── Hero ─────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]"
          style={{ backgroundImage: "radial-gradient(circle at 1px 1px, #D6CEC2 1px, transparent 0)", backgroundSize: "28px 28px" }}
        />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-6 pb-16 pt-14 lg:grid-cols-[1fr_1.1fr] lg:pb-24 lg:pt-20">
          <div className="animate-fade-in-up">
            <span className="pill-moss">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-moss-500" />
              Live voice interviews
            </span>
            <h1 className="mt-6 text-5xl font-semibold leading-[1.05] sm:text-6xl lg:text-[68px]">
              Ace your next interview with <span className="text-clay-500">Bharath</span>.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-500">
              Practice realistic voice interviews with an AI mentor. Get follow-up questions, code
              walkthroughs and a scored report after every session.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/auth/register" className="btn-primary btn-lg">
                Start practising free <Icon name="arrow" className="h-4 w-4" />
              </Link>
              <Link href="/mentor" className="btn-ghost btn-lg">Mentor class</Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-500">
              {["No credit card", "Voice + code rounds", "Report in minutes"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <Icon name="check" className="h-4 w-4 text-moss-500" /> {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="relative animate-fade-in-up [animation-delay:120ms]">
            <LaptopDesk id="hero" />
          </div>
        </div>
      </section>

      {/* ── Features ─────────────────────────────────────── */}
      <section id="features" className="border-t border-paper-300 bg-paper-100/60 px-6 py-20 lg:py-28">
        <div className="mx-auto max-w-7xl">
          <p className="eyebrow">Features</p>
          <h2 className="mt-3 max-w-2xl text-4xl font-semibold">Everything you need to walk in prepared.</h2>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="card card-hover p-7">
                <Keycap icon={f.icon} tone={f.tone} size={52} />
                <h3 className="mt-6 text-lg font-semibold">{f.title}</h3>
                <p className="mt-2 leading-relaxed text-ink-500">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ─────────────────────────────────── */}
      <section id="how" className="px-6 py-20 lg:py-28">
        <div className="mx-auto max-w-7xl">
          <p className="eyebrow">How it works</p>
          <h2 className="mt-3 max-w-2xl text-4xl font-semibold">Three steps, about thirty minutes.</h2>
          <div className="mt-12 grid gap-5 lg:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n} className="card card-hover overflow-hidden">
                <div className="border-b border-paper-300 bg-paper-100 px-4 pt-4">
                  <LaptopDesk id={`step-${s.n}`} screen={s.screen} floating={false} />
                </div>
                <div className="p-7">
                  <span className="font-mono text-sm text-clay-500">{s.n}</span>
                  <h3 className="mt-2 text-lg font-semibold">{s.title}</h3>
                  <p className="mt-2 leading-relaxed text-ink-500">{s.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Report preview ───────────────────────────────── */}
      <section id="reports" className="border-t border-paper-300 bg-paper-100/60 px-6 py-20 lg:py-28">
        <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="eyebrow">Reports</p>
            <h2 className="mt-3 text-4xl font-semibold">See exactly where you&apos;re improving.</h2>
            <p className="mt-4 text-lg leading-relaxed text-ink-500">
              Practice time, active days, score trends and logins in one view, the same view your
              mentor sees.
            </p>
            <Link href="/auth/register" className="btn-primary btn-lg mt-8">
              Create your account <Icon name="arrow" className="h-4 w-4" />
            </Link>
          </div>

          <div className="card p-6 shadow-lift">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-semibold">Activity</h3>
              <div className="segmented">
                <span>7 days</span>
                <span data-active="true">30 days</span>
                <span>90 days</span>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <Stat label="Practice time · 30d" value="6h 16m" note="1h 34m / active day" />
              <Stat label="Average score" value="78" unit="/100" note="Best 86 · last 81" dot="bg-clay-500" />
              <Stat label="Active days · 30d" value="12" unit="/30" note="Current streak 4d" dot="bg-moss-500" />
              <Stat label="Sessions" value="18" note="5 coding · 13 voice" />
            </div>
            <div className="mt-3 rounded-2xl border border-paper-300 bg-white p-5">
              <p className="text-sm font-medium">Practice time per day</p>
              <div className="mt-4 flex h-28 items-end gap-1.5">
                {[20, 0, 35, 50, 0, 15, 60, 40, 0, 70, 55, 0, 30, 85, 65, 0, 45, 90, 75, 100].map((h, i) => (
                  <div key={i} className="flex-1 rounded-t-[4px] bg-ink" style={{ height: `${Math.max(h, 3)}%`, opacity: h ? 0.9 : 0.12 }} />
                ))}
              </div>
            </div>
            <p className="mt-3 text-center text-xs text-ink-400">Sample data</p>
          </div>
        </div>
      </section>

      {/* ── CTA ──────────────────────────────────────────── */}
      <section className="px-6 py-20">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 rounded-3xl bg-ink px-8 py-12 text-paper-50 sm:px-12 lg:flex-row lg:items-center">
          <div className="flex items-center gap-6">
            <Keycap icon="play" tone="clay" size={64} />
            <div>
              <h2 className="text-3xl font-semibold text-paper-50">Your next interview starts here.</h2>
              <p className="mt-2 text-ink-300">Set up your first session in under a minute.</p>
            </div>
          </div>
          <Link href="/auth/register" className="btn btn-lg bg-paper-50 text-ink hover:bg-white">
            Get started <Icon name="arrow" className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <footer className="border-t border-paper-300 px-6 py-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 text-sm text-ink-500">
          <span>© {new Date().getFullYear()} AI Interview with Bharath</span>
          <div className="flex gap-6">
            <Link href="/terms" className="hover:text-ink">Terms</Link>
            <Link href="/privacy" className="hover:text-ink">Privacy</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Stat({ label, value, unit, note, dot }: { label: string; value: string; unit?: string; note: string; dot?: string }) {
  return (
    <div className="rounded-2xl border border-paper-300 bg-white p-5">
      <p className="stat-label">
        {dot && <span className={`h-2 w-2 rounded-full ${dot}`} />}
        {label}
      </p>
      <p className="mt-2">
        <span className="font-mono text-3xl tracking-tight">{value}</span>
        {unit && <span className="stat-unit ml-1">{unit}</span>}
      </p>
      <p className="mt-1 text-sm text-ink-500">{note}</p>
    </div>
  );
}
