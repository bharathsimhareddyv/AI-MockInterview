/**
 * @file frontend/src/app/page.tsx
 * Landing page – hero section showcasing the AI-powered mentor.
 */

import Link from "next/link";
import { AvatarPlaceholder } from "@/components/avatar/AvatarPlaceholder";
import { FeatureGrid } from "@/components/landing/FeatureGrid";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col">
      {/* ── Nav ─────────────────────────────────────────────────────── */}
      <nav className="sticky top-0 z-50 border-b border-white/5 bg-navy-950/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <span className="text-lg font-bold text-gradient">
            AI Interview · Bharath
          </span>
          <div className="flex items-center gap-3">
            <Link href="/auth/login" className="btn-ghost py-2 px-4 text-sm">
              Sign in
            </Link>
            <Link href="/auth/register" className="btn-primary py-2 px-4 text-sm">
              Get started
            </Link>
          </div>
        </div>
      </nav>

      {/* ── Hero ────────────────────────────────────────────────────── */}
      <section className="relative flex flex-1 flex-col items-center justify-center overflow-hidden px-6 py-24 text-center">
        {/* Decorative grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0)",
            backgroundSize: "40px 40px",
          }}
        />

        {/* AI-powered mentor badge */}
        <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-4 py-1.5 text-sm font-medium text-violet-300">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-violet-400" />
          AI-powered mentor
        </span>

        <h1 className="mb-6 max-w-4xl text-5xl font-extrabold leading-tight sm:text-6xl lg:text-7xl">
          Ace your next interview with{" "}
          <span className="text-gradient">Bharath</span>
        </h1>

        <p className="mb-10 max-w-2xl text-lg text-slate-400">
          Practice live voice interviews with an AI-powered mentor. Get
          real-time feedback, transcripts, code walkthroughs, and a full
          performance report — all in one session.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link href="/interview/setup" className="btn-primary text-base px-8 py-3.5">
            Start Interview
          </Link>
          <Link href="/mentor" className="btn-ghost text-base px-8 py-3.5">
            Mentor Class →
          </Link>
        </div>

        {/* Avatar preview */}
        <div className="mt-20">
          <AvatarPlaceholder size="lg" label="Bharath – AI-powered mentor" />
        </div>
      </section>

      {/* ── Features ────────────────────────────────────────────────── */}
      <section className="bg-navy-900/60 px-6 py-24">
        <div className="mx-auto max-w-7xl">
          <h2 className="mb-16 text-center text-3xl font-bold">
            Everything you need to <span className="text-gradient">level up</span>
          </h2>
          <FeatureGrid />
        </div>
      </section>

      {/* ── Footer ──────────────────────────────────────────────────── */}
      <footer className="border-t border-white/5 px-6 py-8 text-center text-sm text-slate-500">
        © {new Date().getFullYear()} AI Interview with Bharath. Built with
        Next.js, Gemini &amp; ♥.
      </footer>
    </main>
  );
}
