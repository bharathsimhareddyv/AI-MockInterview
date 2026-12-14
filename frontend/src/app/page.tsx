/**
 * @file frontend/src/app/page.tsx
 * Landing page (Atelier theme): short welcome, then Avik & Arvi working at
 * their laptops on the live 3D stage (same "laptop" scene as the mobile app).
 */
"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { APP_NAME, BrandLink, Logo } from "@/components/brand/Brand";
import { StageSlot } from "@/components/atelier/StageSlot";
import { Tile3D, type Tile3DTone } from "@/components/atelier/Tile3D";
import { Chip, StatusDot } from "@/components/atelier/ui";
import { useAuth } from "@/contexts/AuthContext";

const greeting = [
  { speaker: 0 as const, text: "Hello! I'm Avik. Welcome to AI Mentor Studio." },
  { speaker: 1 as const, text: "And I'm Arvi. We'll help you practise interviews, learn new topics and speak with confidence." },
];

type GlyphName = "home" | "play" | "book" | "user" | "grid" | "users" | "file" | "cube" | "chip" | "tag";

const features: { icon: GlyphName; tone: Tile3DTone; title: string; text: string }[] = [
  { icon: "play", tone: "ink", title: "Live voice interviews", text: "Talk naturally. Avik and Arvi listen, follow up and adapt to your level." },
  { icon: "book", tone: "clay", title: "Mentor classes", text: "Step-by-step lessons with live notes you can export as a PDF." },
  { icon: "users", tone: "moss", title: "Communication studio", text: "Practise introductions, STAR stories and fluent, confident English." },
  { icon: "file", tone: "stage", title: "Detailed reports", text: "Question-by-question analysis, scores, mistakes to fix and a study plan." },
];

const steps = [
  { n: "01", title: "Choose your session", text: "Pick interview, mentor class or communication practice, your topics and difficulty." },
  { n: "02", title: "Talk it through", text: "Answer out loud. Avik and Arvi ask follow-ups and set coding tasks when it fits." },
  { n: "03", title: "Read your report", text: "Scores, transcript, the mistakes to fix and what to practise next." },
];

function pickVoice(female: boolean) {
  const voices = window.speechSynthesis?.getVoices().filter((voice) => voice.lang.startsWith("en")) ?? [];
  const re = female ? /female|zira|aria|jenny|samantha|heera|neerja|google uk english female|veena/i : /(^|[^e])male|david|mark|guy|ravi|prabhat|google uk english male|daniel/i;
  return voices.find((voice) => /en-IN/i.test(voice.lang) && re.test(voice.name)) ?? voices.find((voice) => re.test(voice.name)) ?? voices[0];
}

export default function HomePage() {
  const { user, isLoading } = useAuth();
  const [intro, setIntro] = useState<"welcome" | "done">("welcome");
  const [line, setLine] = useState(-1);
  const [speaking, setSpeaking] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    let seen = false;
    try { seen = sessionStorage.getItem("ams-welcome") === "1"; } catch { /* private mode */ }
    if (seen) { setIntro("done"); setLine(0); return; }
    timers.current.push(setTimeout(() => { setIntro("done"); try { sessionStorage.setItem("ams-welcome", "1"); } catch { /* ignore */ } }, 2600));
    timers.current.push(setTimeout(() => setLine(0), 3000));
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  // Silent caption greeting: cycle the two lines.
  useEffect(() => {
    if (line < 0 || speaking) return;
    const t = setTimeout(() => setLine((current) => (current + 1) % greeting.length), 4200);
    return () => clearTimeout(t);
  }, [line, speaking]);

  function hearThem() {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    setSpeaking(true);
    greeting.forEach((item, index) => {
      const utterance = new SpeechSynthesisUtterance(item.text);
      utterance.voice = pickVoice(item.speaker === 1) ?? null;
      utterance.pitch = item.speaker === 1 ? 1.15 : 0.9;
      utterance.rate = 0.98;
      utterance.onstart = () => setLine(index);
      if (index === greeting.length - 1) utterance.onend = () => setSpeaking(false);
      window.speechSynthesis.speak(utterance);
    });
  }

  const current = line >= 0 ? greeting[line] : null;
  const startHref = user ? "/interview/setup" : "/auth/register";

  return (
    <main className="relative flex min-h-screen flex-col">
      {intro === "welcome" ? (
        <button type="button" onClick={() => setIntro("done")} className="fixed inset-0 z-50 flex cursor-default flex-col items-center justify-center bg-canvas px-6 text-center" aria-label="Skip welcome">
          <div className="animate-fade-in-up"><Logo size={104} className="animate-float" /></div>
          <p className="mt-8 font-mono text-xs uppercase tracking-[0.3em] text-taupe animate-fade-in-up" style={{ animationDelay: "300ms" }}>Welcome to</p>
          <h1 className="mt-2 text-5xl font-extrabold tracking-tight text-ink animate-fade-in-up sm:text-6xl" style={{ animationDelay: "550ms" }}>
            AI Mentor <span className="text-clay">Studio</span>
          </h1>
          <span className="relative mt-5 block h-1 w-48 overflow-hidden rounded-full bg-ink/10 animate-fade-in-up" style={{ animationDelay: "800ms" }}>
            <span className="absolute inset-0 animate-shine bg-ink" style={{ animationDelay: "1000ms" }} />
          </span>
          <p className="mt-4 text-base font-medium text-taupe animate-fade-in-up" style={{ animationDelay: "1100ms" }}>by Bharath</p>
          <span className="absolute bottom-8 text-xs text-taupe">Click anywhere to skip</span>
        </button>
      ) : null}

      {/* ── Nav ─────────────────────────────────────────── */}
      <nav className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 md:px-6">
          <BrandLink size={36} subtitle="Practice · Learn · Grow" />
          <div className="hidden items-center gap-7 text-sm text-taupe md:flex">
            <a href="#features" className="hover:text-ink">Features</a>
            <a href="#how" className="hover:text-ink">How it works</a>
            <a href="#reports" className="hover:text-ink">Reports</a>
          </div>
          <div className="flex items-center gap-2">
            {user && !isLoading ? (
              <Link href={user.role === "admin" ? "/admin" : "/dashboard"} className="btn-primary px-4 py-2 text-sm">Open dashboard</Link>
            ) : (
              <>
                <Link href="/auth/login" className="btn-ghost px-4 py-2 text-sm">Log in</Link>
                <Link href="/auth/register" className="btn-primary hidden px-4 py-2 text-sm sm:inline-flex">Get started</Link>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* ── Hero ────────────────────────────────────────── */}
      <section className="mx-auto grid w-full max-w-7xl items-center gap-10 px-4 py-12 md:px-6 lg:grid-cols-[1fr_1.1fr] lg:py-20">
        <div className="animate-fade-in-up">
          <span className="inline-flex items-center gap-2 rounded-full border border-moss/15 bg-moss-soft px-3.5 py-1.5 text-sm font-medium text-moss">
            <StatusDot tone="moss" pulse /> Your AI interview team is online
          </span>
          <h1 className="mt-6 text-4xl font-extrabold leading-[1.06] tracking-tight text-ink sm:text-5xl lg:text-[64px]">
            Walk in prepared.<br /><span className="text-clay">Leave confident.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-taupe">
            Practise real interviews by voice with <b className="font-semibold text-avik">Avik</b> and <b className="font-semibold text-arvi">Arvi</b>.
            Get instant feedback, live class notes and a detailed report after every session.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={startHref} className="btn-primary px-7 py-3.5 text-base">Start practising free →</Link>
            <Link href={user ? "/mentor" : "/auth/login"} className="btn-ghost px-7 py-3.5 text-base">{user ? "Mentor classes" : "I have an account"}</Link>
          </div>
          <div className="mt-8 flex flex-wrap gap-2">
            {["Voice + chat", "Panel of 2 mentors", "Coding tasks", "PDF reports"].map((chip) => <Chip key={chip}>{chip}</Chip>)}
          </div>
        </div>

        <div className="animate-fade-in-up" style={{ animationDelay: "150ms" }}>
          <div className="rounded-[28px] border border-line bg-white p-3">
            <StageSlot persona="panel" greet label="Avik & Arvi · at their desks" className="aspect-[4/3] w-full" rounded="rounded-[20px]" />
            <div className="mt-3 min-h-[92px] rounded-2xl border border-line bg-canvas p-4">
              {current ? (
                <>
                  <p className={`font-mono text-[11px] uppercase tracking-[0.18em] ${current.speaker === 1 ? "text-arvi" : "text-avik"}`}>{current.speaker === 1 ? "Arvi" : "Avik"}</p>
                  <p key={line} className="mt-1 animate-fade-in-up text-[15px] font-medium leading-relaxed text-ink">{current.text}</p>
                </>
              ) : <p className="text-sm text-taupe">Your mentors are joining…</p>}
            </div>
            <div className="flex items-center justify-between px-1 pb-1 pt-3">
              <span className="text-xs text-taupe">Live 3D · real-time lip-sync in sessions</span>
              <button type="button" onClick={hearThem} className="btn-ghost px-4 py-2 text-sm">🔊 Hear them</button>
            </div>
          </div>
        </div>
      </section>

      {/* ── Features ────────────────────────────────────── */}
      <section id="features" className="border-t border-line bg-white/50 px-4 py-20 md:px-6">
        <div className="mx-auto max-w-7xl">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-taupe">Features</p>
          <h2 className="mt-3 max-w-2xl text-3xl font-bold text-ink sm:text-4xl">Everything you need to walk in prepared.</h2>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature, index) => (
              <div key={feature.title} className="glass-card animate-fade-in-up p-6 transition hover:-translate-y-1 hover:border-ink/20" style={{ animationDelay: `${index * 80}ms` }}>
                <Tile3D icon={feature.icon} tone={feature.tone} />
                <h3 className="mt-6 text-lg font-semibold text-ink">{feature.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-taupe">{feature.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ────────────────────────────────── */}
      <section id="how" className="px-4 py-20 md:px-6">
        <div className="mx-auto max-w-7xl">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-taupe">How it works</p>
          <h2 className="mt-3 max-w-2xl text-3xl font-bold text-ink sm:text-4xl">Three steps, about thirty minutes.</h2>
          <div className="mt-12 grid gap-4 lg:grid-cols-3">
            {steps.map((step) => (
              <div key={step.n} className="glass-card p-7">
                <span className="font-mono text-sm text-clay">{step.n}</span>
                <h3 className="mt-3 text-lg font-semibold text-ink">{step.title}</h3>
                <p className="mt-2 leading-relaxed text-taupe">{step.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Report preview ──────────────────────────────── */}
      <section id="reports" className="border-t border-line bg-white/50 px-4 py-20 md:px-6">
        <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-taupe">Reports</p>
            <h2 className="mt-3 text-3xl font-bold text-ink sm:text-4xl">See exactly where you&apos;re improving.</h2>
            <p className="mt-4 text-lg leading-relaxed text-taupe">Practice time, active days and score trends in one view: the same view your mentor sees.</p>
            <Link href={startHref} className="btn-primary mt-8 px-6 py-3">Start your first session →</Link>
          </div>
          <div className="rounded-[24px] border border-line bg-canvas p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-semibold text-ink">Activity</h3>
              <div className="inline-flex rounded-full border border-line bg-white p-1 text-sm">
                <span className="rounded-full px-3 py-1 text-taupe">7 days</span>
                <span className="rounded-full bg-ink px-3 py-1 text-canvas">30 days</span>
                <span className="rounded-full px-3 py-1 text-taupe">90 days</span>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {[
                { label: "Practice time · 30d", value: "6h 16m", foot: "1h 34m / active day" },
                { label: "Average score", value: "78", unit: "/100", foot: "Best 86 · last 81", dot: "bg-clay" },
                { label: "Active days · 30d", value: "12", unit: "/30", foot: "Current streak 4d", dot: "bg-moss" },
                { label: "Sessions", value: "18", foot: "5 coding · 13 voice" },
              ].map((kpi) => (
                <div key={kpi.label} className="rounded-2xl border border-line bg-white p-4">
                  <p className="flex items-center gap-2 text-sm text-taupe">{kpi.dot ? <span className={`h-2 w-2 rounded-full ${kpi.dot}`} /> : null}{kpi.label}</p>
                  <p className="mt-2"><span className="font-mono text-3xl tracking-tight text-ink">{kpi.value}</span>{kpi.unit ? <span className="ml-1 font-mono text-sm text-taupe">{kpi.unit}</span> : null}</p>
                  <p className="mt-1 text-sm text-taupe">{kpi.foot}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 rounded-2xl border border-line bg-white p-4">
              <p className="text-sm font-medium text-ink">Practice time per day</p>
              <div className="mt-4 flex h-24 items-end gap-1.5">
                {[20, 0, 35, 50, 0, 15, 60, 40, 0, 70, 55, 0, 30, 85, 65, 0, 45, 90, 75, 100].map((h, i) => (
                  <div key={i} className={`flex-1 rounded-t-[4px] ${i === 19 ? "bg-clay" : "bg-ink"}`} style={{ height: `${Math.max(h, 3)}%`, opacity: h ? 0.9 : 0.12 }} />
                ))}
              </div>
            </div>
            <p className="mt-3 text-center text-xs text-taupe">Sample data</p>
          </div>
        </div>
      </section>

      {/* ── CTA ─────────────────────────────────────────── */}
      <section className="px-4 py-20 md:px-6">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 rounded-[28px] bg-ink px-8 py-12 sm:px-12 lg:flex-row lg:items-center">
          <div className="flex items-center gap-6">
            <Tile3D icon="play" tone="clay" size={60} />
            <div>
              <h2 className="text-3xl font-bold text-canvas">Your next interview starts here.</h2>
              <p className="mt-2 text-[#B9B2A8]">Set up your first session in under a minute.</p>
            </div>
          </div>
          <Link href={startHref} className="inline-flex items-center gap-2 rounded-xl bg-canvas px-6 py-3 font-medium text-ink transition-colors hover:bg-white">Get started →</Link>
        </div>
      </section>

      <footer className="border-t border-line px-6 py-8 text-sm text-taupe">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2"><Logo size={22} /> {APP_NAME} · by Bharath · © {new Date().getFullYear()}</div>
          <span>AI practice for learning.</span>
        </div>
      </footer>
    </main>
  );
}
