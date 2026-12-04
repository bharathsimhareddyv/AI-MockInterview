/**
 * @file frontend/src/app/page.tsx
 * Landing page: animated welcome, then Bharath & Bhargavi greet the visitor.
 */
"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MentorStage } from "@/components/avatar/MentorStage";
import { APP_NAME, BrandLink, Logo } from "@/components/brand/Brand";
import { useAuth } from "@/contexts/AuthContext";

const greeting = [
  { speaker: 0 as const, text: "Hello! I'm Bharath. Welcome to AI Mentor Studio." },
  { speaker: 1 as const, text: "And I'm Bhargavi. We'll help you practise interviews, learn new topics and speak with confidence." },
];

const features = [
  { icon: "🎙", title: "Live voice interviews", text: "Talk naturally. Bharath and Bhargavi listen, follow up and adapt to your level." },
  { icon: "📚", title: "Mentor classes", text: "Step-by-step lessons with live notes you can export as a PDF." },
  { icon: "🗣", title: "Communication studio", text: "Practise introductions, STAR stories and fluent, confident English." },
  { icon: "📈", title: "Detailed reports", text: "Question-by-question analysis, scores, mistakes to fix and a study plan." },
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
    timers.current.push(setTimeout(() => { setIntro("done"); try { sessionStorage.setItem("ams-welcome", "1"); } catch { /* ignore */ } }, 2900));
    timers.current.push(setTimeout(() => setLine(0), 3300));
    return () => timers.current.forEach(clearTimeout);
  }, []);

  // Silent caption greeting: cycle the two lines with a talking animation.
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

  return (
    <main className="relative flex min-h-screen flex-col">
      {intro === "welcome" ? (
        <button type="button" onClick={() => setIntro("done")} className="fixed inset-0 z-50 flex cursor-default flex-col items-center justify-center bg-[#0B1020]/95 px-6 text-center backdrop-blur" aria-label="Skip welcome">
          <div className="animate-fade-in-up"><Logo size={112} className="animate-float" /></div>
          <p className="mt-8 text-sm font-bold uppercase tracking-[0.35em] text-slate-400 animate-fade-in-up" style={{ animationDelay: "350ms" }}>Welcome to</p>
          <h1 className="mt-2 font-display text-5xl font-black tracking-tight text-white animate-fade-in-up sm:text-6xl" style={{ animationDelay: "650ms" }}>
            AI Mentor <span className="text-gradient">Studio</span>
          </h1>
          <span className="relative mt-4 block h-1 w-56 overflow-hidden rounded-full bg-white/10 animate-fade-in-up" style={{ animationDelay: "900ms" }}>
            <span className="absolute inset-0 animate-shine bg-brand-gradient" style={{ animationDelay: "1100ms" }} />
          </span>
          <p className="mt-4 text-lg font-bold tracking-wide text-cyan-300 animate-fade-in-up" style={{ animationDelay: "1200ms" }}>by Bharath</p>
          <span className="absolute bottom-8 text-xs font-semibold text-slate-500">Click anywhere to skip</span>
        </button>
      ) : null}

      <nav className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#0B1020]/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 md:px-6">
          <BrandLink size={36} subtitle="Practice · Learn · Grow" />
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

      <section className="mx-auto grid w-full max-w-7xl flex-1 items-center gap-10 px-4 py-12 md:px-6 lg:grid-cols-[1.05fr_1fr] lg:py-20">
        <div className="animate-fade-in-up">
          <span className="inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-violet-500/10 px-4 py-1.5 text-sm font-semibold text-violet-200">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" /> Your AI interview team is online
          </span>
          <h1 className="mt-6 font-display text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
            Walk in prepared.<br /><span className="text-gradient">Leave confident.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-400">
            Practise real interviews by voice with <b className="text-blue-300">Bharath</b> and <b className="text-pink-300">Bhargavi</b>.
            Get instant feedback, live class notes and a detailed report after every session.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={user ? "/interview/setup" : "/auth/register"} className="btn-primary px-7 py-3.5 text-base">Start practising free</Link>
            <Link href={user ? "/mentor" : "/auth/login"} className="btn-ghost px-7 py-3.5 text-base">{user ? "Mentor classes" : "I have an account"}</Link>
          </div>
          <div className="mt-8 flex flex-wrap gap-2 text-xs text-slate-400">
            {["Voice + chat", "Panel of 2 mentors", "Coding tasks", "PDF reports"].map((chip) => <span key={chip} className="chip">{chip}</span>)}
          </div>
        </div>

        <div className="animate-fade-in-up" style={{ animationDelay: "150ms" }}>
          <div className="glow-card p-3">
            <MentorStage mode="panel" activeSpeaker={current?.speaker ?? 0} isSpeaking={Boolean(current)} isListening={false} isThinking={false} />
            <div className="mx-2 mb-2 mt-3 min-h-[88px] rounded-2xl border border-white/10 bg-[#0B1020]/70 p-4">
              {current ? (
                <>
                  <p className={`text-[11px] font-black uppercase tracking-[0.2em] ${current.speaker === 1 ? "text-pink-300" : "text-blue-300"}`}>{current.speaker === 1 ? "Bhargavi" : "Bharath"}</p>
                  <p key={line} className="mt-1 animate-fade-in-up text-[15px] font-medium leading-relaxed text-slate-100">{current.text}</p>
                </>
              ) : <p className="text-sm text-slate-500">Your mentors are joining…</p>}
            </div>
            <div className="flex justify-center pb-2">
              <button type="button" onClick={hearThem} className="btn-ghost px-4 py-2 text-sm">🔊 Hear them</button>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 pb-20 md:px-6">
        <h2 className="mb-8 text-center font-display text-3xl font-bold">Everything you need to <span className="text-gradient">level up</span></h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature, index) => (
            <div key={feature.title} className="glass-card animate-fade-in-up p-5 transition hover:-translate-y-1 hover:border-violet-400/30" style={{ animationDelay: `${index * 80}ms` }}>
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/15 text-xl">{feature.icon}</span>
              <h3 className="mt-4 text-lg font-bold">{feature.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{feature.text}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-white/[0.06] px-6 py-8 text-center text-sm text-slate-500">
        <div className="flex items-center justify-center gap-2"><Logo size={22} /> {APP_NAME} · by Bharath · © {new Date().getFullYear()}</div>
      </footer>
    </main>
  );
}
