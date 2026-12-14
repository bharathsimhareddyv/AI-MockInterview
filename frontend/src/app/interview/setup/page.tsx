/**
 * @file frontend/src/app/interview/setup/page.tsx
 * Interview setup — placeholder until Module 2.
 */

import Link from "next/link";
import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { LaptopDesk } from "@/components/illustrations/LaptopDesk";

export const metadata: Metadata = { title: "Interview Setup" };

export default function InterviewSetupPage() {
  return (
    <AppShell>
      <div className="animate-fade-in-up">
        <Link href="/dashboard" className="text-ink-500 hover:text-ink">← Overview</Link>
        <section className="card mt-6 grid items-center gap-10 overflow-hidden p-6 sm:p-10 lg:grid-cols-2">
          <div>
            <span className="pill-clay">Coming next · Module 2</span>
            <h1 className="mt-4 text-4xl font-semibold">Interview setup</h1>
            <p className="mt-3 max-w-md leading-relaxed text-ink-500">
              Configure topics, difficulty and duration here, then start a live voice session
              with Bharath.
            </p>
            <div className="mt-8 flex gap-2">
              <Link href="/dashboard" className="btn-ghost">Back to overview</Link>
              <Link href="/mentor" className="btn-primary">Mentor class</Link>
            </div>
          </div>
          <div className="rounded-2xl bg-paper-100 p-4">
            <LaptopDesk id="setup" screen="interview" />
          </div>
        </section>
      </div>
    </AppShell>
  );
}
