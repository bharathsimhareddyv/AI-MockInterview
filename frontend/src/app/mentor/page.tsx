/**
 * @file frontend/src/app/mentor/page.tsx
 * Mentor class and Communication session launcher.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { RouteGuard } from "@/components/auth/RouteGuard";
import { StageSlot } from "@/components/atelier/StageSlot";

export const metadata: Metadata = { title: "Mentor & Communication Sessions" };

export default function MentorPage() {
  return (
    <RouteGuard>
      <main className="min-h-screen px-6 py-14 text-ink">
        <div className="mx-auto max-w-4xl">
          <Link href="/dashboard" className="text-sm text-taupe hover:text-ink">← Dashboard</Link>
          <p className="mt-6 text-xs font-semibold uppercase tracking-[.22em] text-moss">AI-powered mentor studio</p>
          <h1 className="mt-2 text-4xl font-bold text-ink">Mentor Class &amp; Communication Studio</h1>
          <p className="mt-4 max-w-2xl text-taupe">
            Learn technical concepts step by step in Mentor Class, or practice spoken English, fluency,
            and structured storytelling in a Communication Session with Avik &amp; Arvi.
          </p>

          <StageSlot persona="panel" label="Avik & Arvi · mentor desk" className="mt-8 aspect-[16/9] w-full" />

          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <div className="glass-card p-5">
              <p className="text-2xl text-clay">①</p>
              <h2 className="mt-3 font-semibold text-ink">Explain &amp; Guide</h2>
              <p className="mt-2 text-sm text-taupe">Short, spoken explanations grounded in real-world examples.</p>
            </div>
            <div className="glass-card p-5">
              <p className="text-2xl text-[#9C4B33]">②</p>
              <h2 className="mt-3 font-semibold text-ink">Speak &amp; Polish</h2>
              <p className="mt-2 text-sm text-taupe">Practice introductions, STAR answers, and crisp English phrasing.</p>
            </div>
            <div className="glass-card p-5">
              <p className="text-2xl text-moss">③</p>
              <h2 className="mt-3 font-semibold text-ink">Practice Live</h2>
              <p className="mt-2 text-sm text-taupe">Try scenarios or coding tasks and save live coaching notes.</p>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/interview/setup?mode=mentor_class" className="btn-primary">
              Start Mentor Class
            </Link>
            <Link href="/interview/setup?mode=communication" className="btn-primary">
              Start Communication Session
            </Link>
            <Link href="/dashboard" className="btn-ghost">
              Back to Dashboard
            </Link>
          </div>
        </div>
      </main>
    </RouteGuard>
  );
}
