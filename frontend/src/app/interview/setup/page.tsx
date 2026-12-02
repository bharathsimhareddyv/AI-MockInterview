/**
 * @file frontend/src/app/interview/setup/page.tsx
 * Interview setup page – stub for Module 2.
 * Shows a placeholder card so routing works from the landing page.
 */

import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Interview Setup" };

export default function InterviewSetupPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 py-20">
      <div className="glass-card w-full max-w-lg p-10 text-center animate-fade-in-up">
        <span className="mb-4 inline-block text-4xl">🎙️</span>
        <h1 className="mb-2 text-2xl font-bold">Interview Setup</h1>
        <p className="mb-8 text-sm text-slate-400">
          Module 2 — coming next. Configure topics, difficulty, and duration
          here.
        </p>
        <Link href="/" className="btn-ghost text-sm">
          ← Back to Home
        </Link>
      </div>
    </main>
  );
}
