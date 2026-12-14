/**
 * @file frontend/src/app/mentor/page.tsx
 * Mentor class — placeholder until Module 7.
 */

import Link from "next/link";
import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { LaptopDesk } from "@/components/illustrations/LaptopDesk";

export const metadata: Metadata = { title: "Mentor Class" };

export default function MentorPage() {
  return (
    <AppShell>
      <div className="animate-fade-in-up">
        <Link href="/dashboard" className="text-ink-500 hover:text-ink">← Overview</Link>
        <section className="card mt-6 grid items-center gap-10 overflow-hidden p-6 sm:p-10 lg:grid-cols-2">
          <div>
            <span className="pill-moss">Coming soon · Module 7</span>
            <h1 className="mt-4 text-4xl font-semibold">Mentor class</h1>
            <p className="mt-3 max-w-md leading-relaxed text-ink-500">
              Scheduled live sessions with Bharath, your AI-powered mentor, covering coding,
              system design and behavioural rounds.
            </p>
            <div className="mt-8 flex gap-2">
              <Link href="/dashboard" className="btn-ghost">Back to overview</Link>
              <Link href="/interview/setup" className="btn-primary">Start interview</Link>
            </div>
          </div>
          <div className="rounded-2xl bg-paper-100 p-4">
            <LaptopDesk id="mentor" screen="code" />
          </div>
        </section>
      </div>
    </AppShell>
  );
}
