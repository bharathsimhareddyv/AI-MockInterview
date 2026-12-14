/**
 * @file frontend/src/app/dashboard/page.tsx
 * Student overview — protected route.
 * Stats are empty until the progress API lands (Module 14).
 */

"use client";

import Link from "next/link";
import { RouteGuard } from "@/components/auth/RouteGuard";
import { AppShell, initials } from "@/components/layout/AppShell";
import { LaptopDesk } from "@/components/illustrations/LaptopDesk";
import { Keycap } from "@/components/illustrations/Keycap";
import { Icon } from "@/components/ui/Icon";
import { useAuth } from "@/contexts/AuthContext";

export default function DashboardPage() {
  return (
    <RouteGuard>
      <AppShell>
        <DashboardContent />
      </AppShell>
    </RouteGuard>
  );
}

function DashboardContent() {
  const { user } = useAuth();

  return (
    <div className="animate-fade-in-up space-y-8">
      {/* Profile header */}
      <section className="card p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="flex items-center gap-5">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-sand-200 text-lg font-semibold text-ink-700">
              {initials(user?.name)}
            </span>
            <div>
              <h1 className="text-3xl font-semibold">{user?.name}</h1>
              <p className="mt-0.5 text-ink-500">{user?.email}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="pill-clay capitalize">{user?.role ?? "student"}</span>
                <span className="pill-moss">Online now</span>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <Link href="/mentor" className="btn-ghost">Mentor class</Link>
            <Link href="/interview/setup" className="btn-primary">
              <Icon name="mic" className="h-4 w-4" /> Start interview
            </Link>
          </div>
        </div>
      </section>

      {/* Activity */}
      <section>
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-semibold">Activity</h2>
          <div className="segmented">
            <button type="button">7 days</button>
            <button type="button" data-active="true">30 days</button>
            <button type="button">90 days</button>
          </div>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Tile label="Practice time · 30d" value="0m" note="No sessions yet" />
          <Tile label="Average score" value="—" unit="/100" note="Finish a session to get scored" dot="bg-clay-500" />
          <Tile label="Active days · 30d" value="0" unit="/30" note="Current streak 0d" dot="bg-moss-500" />
          <Tile label="Reports" value="0" note="Generated after each interview" />
        </div>
      </section>

      {/* Empty state with scene */}
      <section className="card grid items-center gap-8 overflow-hidden p-6 sm:p-10 lg:grid-cols-[1fr_1fr]">
        <div>
          <Keycap icon="sparkles" tone="clay" size={48} />
          <h3 className="mt-6 text-2xl font-semibold">Run your first interview</h3>
          <p className="mt-2 max-w-md leading-relaxed text-ink-500">
            Pick a track and difficulty, talk through your answers, and your score and practice
            time will show up here.
          </p>
          <Link href="/interview/setup" className="btn-primary btn-lg mt-6">
            Start interview <Icon name="arrow" className="h-4 w-4" />
          </Link>
        </div>
        <div className="rounded-2xl bg-paper-100 p-4">
          <LaptopDesk id="dash" screen="report" floating={false} />
        </div>
      </section>
    </div>
  );
}

function Tile({ label, value, unit, note, dot }: { label: string; value: string; unit?: string; note: string; dot?: string }) {
  return (
    <div className="card p-6">
      <p className="stat-label">
        {dot && <span className={`h-2 w-2 rounded-full ${dot}`} />}
        {label}
      </p>
      <p className="mt-3">
        <span className="stat-value">{value}</span>
        {unit && <span className="stat-unit ml-1">{unit}</span>}
      </p>
      <p className="mt-2 text-sm text-ink-500">{note}</p>
    </div>
  );
}
