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
      <main className="min-h-screen bg-[#141210] px-6 py-14 text-[#f5efea]">
        <div className="mx-auto max-w-4xl">
          <Link href="/dashboard" className="text-sm text-[#AB8A73] hover:text-[#ABA673]">← Dashboard</Link>
          <p className="mt-6 text-xs font-semibold uppercase tracking-[.22em] text-[#94AB73]">AI-powered mentor studio</p>
          <h1 className="mt-2 text-4xl font-bold text-[#f5efea]">Mentor Class &amp; Communication Studio</h1>
          <p className="mt-4 max-w-2xl text-[#bdb2a6]">
            Learn technical concepts step by step in Mentor Class, or practice spoken English, fluency,
            and structured storytelling in a Communication Session with Bharath &amp; Bhargavi.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <div className="glass-card p-5">
              <p className="text-2xl text-[#AB8A73]">①</p>
              <h2 className="mt-3 font-semibold text-[#f5efea]">Explain &amp; Guide</h2>
              <p className="mt-2 text-sm text-[#bdb2a6]">Short, spoken explanations grounded in real-world examples.</p>
            </div>
            <div className="glass-card p-5">
              <p className="text-2xl text-[#ABA673]">②</p>
              <h2 className="mt-3 font-semibold text-[#f5efea]">Speak &amp; Polish</h2>
              <p className="mt-2 text-sm text-[#bdb2a6]">Practice introductions, STAR answers, and crisp English phrasing.</p>
            </div>
            <div className="glass-card p-5">
              <p className="text-2xl text-[#94AB73]">③</p>
              <h2 className="mt-3 font-semibold text-[#f5efea]">Practice Live</h2>
              <p className="mt-2 text-sm text-[#bdb2a6]">Try scenarios or coding tasks and save live coaching notes.</p>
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
