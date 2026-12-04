/**
 * @file frontend/src/app/mentor/page.tsx
 * Mentor class and Communication session launcher.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { RouteGuard } from "@/components/auth/RouteGuard";

export const metadata: Metadata = { title: "Mentor & Communication Sessions" };

export default function MentorPage() {
  return (
    <RouteGuard>
      <main className="min-h-screen px-6 py-14 text-[#EEF2FF]">
        <div className="mx-auto max-w-4xl">
          <Link href="/dashboard" className="text-sm text-[#8B5CF6] hover:text-[#22D3EE]">← Dashboard</Link>
          <p className="mt-6 text-xs font-semibold uppercase tracking-[.22em] text-[#34D399]">AI-powered mentor studio</p>
          <h1 className="mt-2 text-4xl font-bold text-[#EEF2FF]">Mentor Class &amp; Communication Studio</h1>
          <p className="mt-4 max-w-2xl text-[#9AA6C8]">
            Learn technical concepts step by step in Mentor Class, or practice spoken English, fluency,
            and structured storytelling in a Communication Session with Bharath &amp; Bhargavi.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <div className="glass-card p-5">
              <p className="text-2xl text-[#8B5CF6]">①</p>
              <h2 className="mt-3 font-semibold text-[#EEF2FF]">Explain &amp; Guide</h2>
              <p className="mt-2 text-sm text-[#9AA6C8]">Short, spoken explanations grounded in real-world examples.</p>
            </div>
            <div className="glass-card p-5">
              <p className="text-2xl text-[#22D3EE]">②</p>
              <h2 className="mt-3 font-semibold text-[#EEF2FF]">Speak &amp; Polish</h2>
              <p className="mt-2 text-sm text-[#9AA6C8]">Practice introductions, STAR answers, and crisp English phrasing.</p>
            </div>
            <div className="glass-card p-5">
              <p className="text-2xl text-[#34D399]">③</p>
              <h2 className="mt-3 font-semibold text-[#EEF2FF]">Practice Live</h2>
              <p className="mt-2 text-sm text-[#9AA6C8]">Try scenarios or coding tasks and save live coaching notes.</p>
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
