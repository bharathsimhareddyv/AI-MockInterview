/**
 * @file frontend/src/app/mentor/page.tsx
 * Mentor class page – stub for Module 7.
 */

import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Mentor Class" };

export default function MentorPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 py-20">
      <div className="glass-card w-full max-w-lg p-10 text-center animate-fade-in-up">
        <span className="mb-4 inline-block text-4xl">👨‍🏫</span>
        <h1 className="mb-2 text-2xl font-bold">Mentor Class</h1>
        <p className="mb-8 text-sm text-slate-400">
          Module 7 — coming soon. Scheduled live sessions with Bharath, your
          AI-powered mentor.
        </p>
        <Link href="/" className="btn-ghost text-sm">
          ← Back to Home
        </Link>
      </div>
    </main>
  );
}
