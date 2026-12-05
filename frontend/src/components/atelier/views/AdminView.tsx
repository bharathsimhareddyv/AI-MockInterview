"use client";

/** Admin command center (pure view). The page supplies data and callbacks. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import type { AdminOverview, AdminReport, AdminStudent, AvatarFleet, InterviewerPersona } from "@/lib/api";
import { PersonaCard } from "../AuthFrame";
import { ChartFrame, DailyBars, DataTable, Sparkline } from "../Charts";
import { CommandPalette, useCommandShortcut, type Command } from "../CommandPalette";
import { AdminShell, adminSections, Initials, type AdminSection } from "../Shells";
import { Alert, Button, Card, CardHeader, Chip, EmptyState, Kpi, Meter, ScoreBadge, SearchInput, Segmented, SelectField, Skeleton, StatusDot, cx, formatDate, formatMinutes, modeLabel, timeAgo } from "../ui";

export interface AdminTechnology { _id: string; name: string; category: string; status: string }

export interface AdminViewProps {
  section: AdminSection;
  hrefFor: (section: AdminSection) => string;
  studentHref: (id: string) => string;
  adminName: string;
  onSignOut?: () => void;
  overview: AdminOverview | null;
  /** Browser → API round trip in ms (measured by the page). */
  latencyMs: number | null;
  students: AdminStudent[] | null;
  reports: AdminReport[];
  technologies: AdminTechnology[];
  reportFilters: { technology: string; mode: string };
  onReportFilters: (filters: { technology: string; mode: string }) => void;
  onExportReports: () => void;
  exporting?: boolean;
  onTechnologyStatus: (technology: AdminTechnology, status: "active" | "pending") => void;
  fleet: AvatarFleet | null;
  onSaveFleet: (fleet: AvatarFleet) => Promise<void>;
  providerPanel: ReactNode;
  activeProviderLabel?: string;
  error?: string;
  notice?: string;
  onDismiss?: () => void;
}

const fmtUptime = (sec: number) => { const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60); return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`; };

export function AdminView(props: AdminViewProps) {
  const { section, hrefFor, studentHref, overview, latencyMs, students, error, notice, onDismiss } = props;
  const router = useRouter();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const openPalette = useCallback(() => setPaletteOpen(true), []);
  useCommandShortcut(openPalette);

  const commands = useMemo<Command[]>(() => [
    ...adminSections.map((item) => ({ id: `s-${item.id}`, group: "Sections", label: item.label, hint: "Go to", run: () => router.push(hrefFor(item.id)) })),
    ...(students ?? []).map((student) => ({ id: `u-${student._id}`, group: "Students", label: student.name, hint: student.email, keywords: `${student.college ?? ""} ${student.targetRole ?? ""}`, run: () => router.push(studentHref(student._id)) })),
    { id: "a-export", group: "Actions", label: "Export reports to Excel", run: props.onExportReports },
    { id: "a-fleet", group: "Actions", label: "Manage interviewer avatars", run: () => router.push(hrefFor("fleet")) },
  ], [students, router, hrefFor, studentHref, props.onExportReports]);

  const healthy = overview ? overview.health.database === "connected" && overview.health.eventLoopLagMs < 100 : null;
  const health = overview ? { ok: Boolean(healthy), label: `API ${latencyMs ?? "—"}ms · DB ${overview.health.dbPingMs ?? "—"}ms` } : null;
  const title = adminSections.find((item) => item.id === section)?.label ?? "Overview";

  return (
    <AdminShell active={section} hrefFor={hrefFor} onOpenPalette={openPalette} health={health} adminName={props.adminName} onSignOut={props.onSignOut}>
      <main className="mx-auto max-w-[1240px] px-4 pb-12 pt-5 sm:px-6 lg:px-8 lg:pt-7">
        <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-taupe">Command center{overview ? ` · updated ${new Date(overview.generatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}` : ""}</p>
            <h1 className="mt-1 text-[26px] font-bold leading-tight sm:text-[30px]">{title}</h1>
          </div>
          {section === "overview" && props.activeProviderLabel ? <Chip><StatusDot tone="moss" />AI: {props.activeProviderLabel}</Chip> : null}
        </header>
        {error ? <div className="mb-4"><Alert onClose={onDismiss}>{error}</Alert></div> : null}
        {notice ? <div className="mb-4"><Alert tone="success" onClose={onDismiss}>{notice}</Alert></div> : null}

        {section === "overview" ? <OverviewSection overview={overview} latencyMs={latencyMs} students={students} studentHref={studentHref} hrefFor={hrefFor} /> : null}
        {section === "students" ? <StudentsSection students={students} studentHref={studentHref} /> : null}
        {section === "reports" ? <ReportsSection {...props} /> : null}
        {section === "fleet" ? <FleetSection fleet={props.fleet} onSave={props.onSaveFleet} /> : null}
        {section === "providers" ? (
          <section className="overflow-hidden rounded-3xl bg-ink p-1.5 sm:p-2" aria-label="AI providers">
            <div className="flex items-center justify-between px-3 pb-1 pt-2 text-canvas sm:px-4"><p className="font-jakarta text-sm font-semibold">Secure provider vault</p><span className="font-mono text-[10px] uppercase tracking-wider text-canvas/60">Encrypted at rest</span></div>
            <div className="rounded-[20px] bg-[#0B1020] text-slate-100 [&>*:first-child]:mt-0">{props.providerPanel}</div>
          </section>
        ) : null}
        {section === "catalogue" ? <CatalogueSection technologies={props.technologies} onStatus={props.onTechnologyStatus} /> : null}
      </main>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} commands={commands} />
    </AdminShell>
  );
}

// ─── Overview ───────────────────────────────────────────────────────────────

function OverviewSection({ overview, latencyMs, students, studentHref, hrefFor }: { overview: AdminOverview | null; latencyMs: number | null; students: AdminStudent[] | null; studentHref: (id: string) => string; hrefFor: (section: AdminSection) => string }) {
  if (!overview) return <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[120px]" />)}<Skeleton className="col-span-2 h-[260px] lg:col-span-4" /></div>;
  const { kpis, health, series } = overview;
  const recent = [...(students ?? [])].filter((s) => s.lastSeenAt).sort((a, b) => new Date(b.lastSeenAt!).getTime() - new Date(a.lastSeenAt!).getTime()).slice(0, 6);
  return (
    <div className="space-y-5">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Key metrics">
        <Kpi label="Active users" value={kpis.activeToday} unit="today" foot={<span className="flex items-center justify-between gap-2"><span><span className="font-mono text-ink">{kpis.activeUsers7d}</span> in 7 days · <span className="font-mono text-ink">{kpis.students}</span> total</span><Sparkline values={series.map((d) => d.activeUsers)} width={64} height={22} ariaLabel="Active users, last 14 days" /></span>} />
        <Kpi label="Live sessions" value={kpis.liveSessions} tone={kpis.liveSessions ? "moss" : undefined} foot={<><span className="font-mono text-ink">{kpis.sessionsToday}</span> started today</>} />
        <Kpi label="Latency" value={latencyMs ?? "—"} unit="ms" tone={latencyMs !== null && latencyMs > 800 ? "clay" : undefined} foot={<>DB ping <span className="font-mono text-ink">{health.dbPingMs ?? "—"}ms</span> · loop <span className="font-mono text-ink">{health.eventLoopLagMs}ms</span></>} />
        <Kpi label="MRR" value={kpis.mrr === null ? "—" : `₹${kpis.mrr.toLocaleString("en-IN")}`} foot={kpis.mrr === null ? "Billing not connected" : "Monthly recurring revenue"} />
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <ChartFrame title="Sessions per day" description="Interviews started, last 14 days"
          summary={<p className="font-mono text-xs text-taupe"><span className="text-ink">{series.reduce((sum, d) => sum + d.sessions, 0)}</span> sessions · avg score 30d <span className="text-ink">{kpis.averageScore30d ?? "—"}</span> over <span className="text-ink">{kpis.reports30d}</span> reports</p>}
          chart={<DailyBars data={series.map((d) => ({ day: d.day, value: d.sessions, detail: `${d.activeUsers} active users` }))} format={(v) => String(Math.round(v))} unitLabel="sessions" ariaLabel="Sessions started per day over the last 14 days" height={236} />}
          table={<DataTable columns={["Day", "Sessions", "Active users"]} rows={[...series].reverse().map((d) => [d.day, d.sessions, d.activeUsers])} />} />

        <Card className="p-4 sm:p-5">
          <CardHeader title="System health" action={<Chip tone={health.database === "connected" ? "moss" : "clay"}><StatusDot tone={health.database === "connected" ? "moss" : "clay"} pulse />{health.database === "connected" ? "Operational" : "Degraded"}</Chip>} />
          <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line">
            {[
              ["API", health.api], ["Database", health.database], ["Round trip", latencyMs !== null ? `${latencyMs} ms` : "—"], ["DB ping", health.dbPingMs !== null ? `${health.dbPingMs} ms` : "—"],
              ["Event loop", `${health.eventLoopLagMs} ms`], ["Memory", `${health.memoryMb} MB`], ["Uptime", fmtUptime(health.uptimeSec)], ["AI provider", health.aiProvider],
            ].map(([label, value]) => (
              <div key={label} className="bg-white px-3 py-2.5"><dt className="text-[11px] text-taupe">{label}</dt><dd className="mt-0.5 truncate font-mono text-[13px]">{value}</dd></div>
            ))}
          </dl>
          <div className="mt-4">
            <div className="mb-1.5 flex justify-between text-xs"><span className="text-taupe">Minutes used this month</span><span className="font-mono">{kpis.minutesUsedThisMonth.toLocaleString()}<span className="text-taupe">/{kpis.minutesQuotaThisMonth.toLocaleString()}</span></span></div>
            <Meter value={kpis.minutesUsedThisMonth} max={kpis.minutesQuotaThisMonth} label="Platform minutes used" />
          </div>
          <p className="mt-3 font-mono text-[10px] text-taupe">{health.node} · {health.timezone}</p>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-4 sm:p-5">
          <CardHeader title="Live now" description="Sessions in progress" />
          <div className="mt-3">
            {overview.liveSessions.length === 0 ? <p className="py-6 text-center text-sm text-taupe">No live sessions right now.</p> : (
              <ul className="divide-y divide-line">
                {overview.liveSessions.map((session) => (
                  <li key={session._id} className="flex items-center gap-3 py-2.5">
                    <StatusDot tone="moss" pulse /><span className="min-w-0 flex-1 truncate text-sm">{session.student} <span className="text-taupe">· {modeLabel(session.mode)}</span></span>
                    <span className="font-mono text-xs tabular">{session.minutes}<span className="text-taupe">/{session.durationMin}m</span></span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
        <Card className="p-4 sm:p-5">
          <CardHeader title="Recently active" action={<Link href={hrefFor("students")} className="text-xs font-medium text-taupe hover:text-ink">All students →</Link>} />
          <ul className="mt-3 divide-y divide-line">
            {recent.length === 0 ? <li className="py-6 text-center text-sm text-taupe">No student activity recorded yet.</li> : recent.map((student) => (
              <li key={student._id}>
                <Link href={studentHref(student._id)} className="flex items-center gap-3 py-2.5 hover:bg-canvas/60">
                  <Initials name={student.name} size={28} />
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{student.name}</span><span className="block font-mono text-[11px] text-taupe">{timeAgo(student.lastSeenAt)}</span></span>
                  <ScoreBadge score={student.averageScore} size="sm" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

// ─── Students ───────────────────────────────────────────────────────────────

type SortKey = "lastSeen" | "name" | "score" | "minutes" | "sessions";

function StudentsSection({ students, studentHref }: { students: AdminStudent[] | null; studentHref: (id: string) => string }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("lastSeen");
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = (students ?? []).filter((s) => !q || `${s.name} ${s.email} ${s.college ?? ""} ${s.targetRole ?? ""}`.toLowerCase().includes(q));
    const by: Record<SortKey, (a: AdminStudent, b: AdminStudent) => number> = {
      lastSeen: (a, b) => new Date(b.lastSeenAt ?? 0).getTime() - new Date(a.lastSeenAt ?? 0).getTime(),
      name: (a, b) => a.name.localeCompare(b.name),
      score: (a, b) => (b.averageScore ?? -1) - (a.averageScore ?? -1),
      minutes: (a, b) => (b.practiceMinutes ?? 0) - (a.practiceMinutes ?? 0),
      sessions: (a, b) => b.sessionCount - a.sessionCount,
    };
    return [...list].sort(by[sort]);
  }, [students, query, sort]);

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchInput value={query} onChange={setQuery} placeholder="Search name, email, college, role" className="sm:w-80" />
        <div className="flex items-center gap-2 text-xs text-taupe">
          <span className="hidden sm:inline">Sort</span>
          <SelectField aria-label="Sort students" value={sort} onChange={(event) => setSort(event.target.value as SortKey)} className="w-44">
            <option value="lastSeen">Last active</option><option value="name">Name</option><option value="score">Average score</option><option value="minutes">Practice time</option><option value="sessions">Sessions</option>
          </SelectField>
        </div>
      </div>
      <p className="mt-3 font-mono text-[11px] text-taupe">{rows.length} of {students?.length ?? 0} students</p>
      {!students ? <div className="mt-3 space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14" />)}</div> : rows.length === 0 ? <div className="mt-3"><EmptyState title="No students match">Try a different name or email.</EmptyState></div> : (
        <>
          {/* Desktop table */}
          <div className="mt-3 hidden overflow-x-auto md:block">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-line text-xs text-taupe">
                <tr><th className="py-2 pr-3 font-medium">Student</th><th className="px-3 font-medium">Last active</th><th className="px-3 text-right font-medium">Active days (30d)</th><th className="px-3 text-right font-medium">Practice</th><th className="px-3 text-right font-medium">Sessions</th><th className="px-3 font-medium">Quota</th><th className="pl-3 text-right font-medium">Avg score</th></tr>
              </thead>
              <tbody>
                {rows.map((student) => (
                  <tr key={student._id} className="group cursor-pointer border-b border-line last:border-0 hover:bg-canvas/70" onClick={() => router.push(studentHref(student._id))}>
                    <td className="py-2.5 pr-3">
                      <Link href={studentHref(student._id)} className="flex items-center gap-3" onClick={(event) => event.stopPropagation()}>
                        <Initials name={student.name} size={30} />
                        <span className="min-w-0"><span className="block truncate font-medium group-hover:underline">{student.name}</span><span className="block truncate text-xs text-taupe">{student.email}{student.targetRole ? ` · ${student.targetRole}` : ""}</span></span>
                      </Link>
                    </td>
                    <td className="px-3 font-mono text-xs">{timeAgo(student.lastSeenAt)}</td>
                    <td className="px-3 text-right font-mono text-xs tabular">{student.activeDays30 ?? 0}</td>
                    <td className="px-3 text-right font-mono text-xs tabular">{formatMinutes(student.practiceMinutes ?? 0)}</td>
                    <td className="px-3 text-right font-mono text-xs tabular">{student.sessionCount}<span className="text-taupe"> / {student.reportCount} rep</span></td>
                    <td className="w-36 px-3"><Meter value={student.monthlyMinutesUsed} max={student.monthlyMinutesQuota} label={`${student.name} minutes used`} /><p className="mt-1 font-mono text-[10px] text-taupe">{student.monthlyMinutesUsed}/{student.monthlyMinutesQuota} min</p></td>
                    <td className="pl-3 text-right"><ScoreBadge score={student.averageScore} size="sm" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Mobile cards */}
          <ul className="mt-3 space-y-2 md:hidden">
            {rows.map((student) => (
              <li key={student._id}>
                <Link href={studentHref(student._id)} className="block rounded-xl border border-line bg-white p-3 active:bg-canvas">
                  <div className="flex items-center gap-3"><Initials name={student.name} size={34} /><div className="min-w-0 flex-1"><p className="truncate font-medium">{student.name}</p><p className="truncate text-xs text-taupe">{student.email}</p></div><ScoreBadge score={student.averageScore} size="sm" /></div>
                  <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-[11px]">
                    <span><span className="block text-taupe">Active</span>{timeAgo(student.lastSeenAt)}</span>
                    <span><span className="block text-taupe">Practice</span>{formatMinutes(student.practiceMinutes ?? 0)}</span>
                    <span><span className="block text-taupe">Sessions</span>{student.sessionCount}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

// ─── Reports ────────────────────────────────────────────────────────────────

function ReportsSection({ reports, technologies, reportFilters, onReportFilters, onExportReports, exporting }: AdminViewProps) {
  return (
    <Card className="p-4 sm:p-5">
      <CardHeader title="Student reports" description="Filter, review and export evaluated sessions." action={<Button size="sm" onClick={onExportReports} loading={exporting}>Download Excel</Button>} />
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:w-2/3">
        <SelectField aria-label="Technology" value={reportFilters.technology} onChange={(event) => onReportFilters({ ...reportFilters, technology: event.target.value })}>
          <option value="all">All technologies</option><option value="communication">Communication</option>{technologies.map((t) => <option key={t._id} value={t.name}>{t.name}</option>)}
        </SelectField>
        <SelectField aria-label="Session type" value={reportFilters.mode} onChange={(event) => onReportFilters({ ...reportFilters, mode: event.target.value })}>
          <option value="all">All session types</option><option value="interview">Interview</option><option value="mentor_class">Mentor class</option><option value="mixed">Mixed</option><option value="communication">Communication</option>
        </SelectField>
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-line text-xs text-taupe"><tr><th className="py-2 pr-3 font-medium">Student</th><th className="px-3 font-medium">Technology</th><th className="px-3 font-medium">Mode</th><th className="px-3 text-right font-medium">Comm.</th><th className="px-3 text-right font-medium">Problem solving</th><th className="px-3 font-medium">Date</th><th className="pl-3 text-right font-medium">Score</th></tr></thead>
          <tbody>
            {reports.map((report) => (
              <tr key={report._id} className="border-b border-line last:border-0">
                <td className="py-2.5 pr-3"><p className="font-medium">{report.studentName}</p><p className="text-xs text-taupe">{report.studentEmail}</p></td>
                <td className="px-3">{report.technology}</td>
                <td className="px-3">{modeLabel(report.mode)}</td>
                <td className="px-3 text-right font-mono text-xs">{report.communicationScore || "—"}</td>
                <td className="px-3 text-right font-mono text-xs">{report.problemSolvingScore || "—"}</td>
                <td className="px-3 font-mono text-xs text-taupe">{formatDate(report.createdAt)}</td>
                <td className="pl-3 text-right"><ScoreBadge score={report.overallScore} size="sm" /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {reports.length === 0 ? <p className="py-10 text-center text-sm text-taupe">No reports match these filters.</p> : null}
      </div>
    </Card>
  );
}

// ─── Avatar fleet ───────────────────────────────────────────────────────────

function FleetSection({ fleet, onSave }: { fleet: AvatarFleet | null; onSave: (fleet: AvatarFleet) => Promise<void> }) {
  const [draft, setDraft] = useState<AvatarFleet | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const current = draft ?? fleet;
  if (!current) return <div className="grid gap-3 sm:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-72" />)}</div>;
  const dirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(fleet);
  const toggle = (persona: InterviewerPersona) => setDraft({ ...current, personas: { ...current.personas, [persona]: { enabled: !current.personas[persona].enabled } } });

  const save = async () => {
    setSaving(true); setMessage(null);
    try { await onSave(current); setDraft(null); setMessage({ tone: "success", text: "Fleet settings saved. Students see the change on their next session." }); }
    catch (error) { setMessage({ tone: "error", text: error instanceof Error ? error.message : "Could not save" }); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        {(["male", "female", "panel"] as const).map((persona) => {
          const enabled = current.personas[persona].enabled;
          return (
            <PersonaCard key={persona} persona={persona} selected={current.defaultPersona === persona}
              footer={
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                    <span className={cx("relative inline-flex h-5 w-9 items-center rounded-full transition-colors", enabled ? "bg-moss" : "bg-ink/20")}>
                      <input type="checkbox" className="peer sr-only" checked={enabled} onChange={() => toggle(persona)} />
                      <span className={cx("h-4 w-4 rounded-full bg-white transition-transform", enabled ? "translate-x-[18px]" : "translate-x-0.5")} />
                    </span>
                    {enabled ? "Online" : "Offline"}
                  </label>
                  <button type="button" disabled={!enabled || current.defaultPersona === persona} onClick={() => setDraft({ ...current, defaultPersona: persona })} className="text-xs font-medium text-taupe hover:text-ink disabled:opacity-40">
                    {current.defaultPersona === persona ? "Default" : "Make default"}
                  </button>
                </div>
              } />
          );
        })}
      </div>
      <Card className="p-4 sm:p-5">
        <CardHeader title="Voice & pacing" description="Applies to every interviewer." />
        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
          <label className="flex-1">
            <span className="mb-2 flex justify-between text-sm"><span>Speech rate</span><span className="font-mono text-xs">{current.speechRate.toFixed(2)}×</span></span>
            <input type="range" min={0.8} max={1.25} step={0.05} value={current.speechRate} onChange={(event) => setDraft({ ...current, speechRate: Number(event.target.value) })} className="w-full accent-[#323232]" />
          </label>
          <div className="flex gap-2">
            <Button variant="secondary" disabled={!dirty || saving} onClick={() => setDraft(null)}>Discard</Button>
            <Button onClick={() => void save()} disabled={!dirty} loading={saving}>Save fleet</Button>
          </div>
        </div>
        {message ? <div className="mt-4"><Alert tone={message.tone} onClose={() => setMessage(null)}>{message.text}</Alert></div> : null}
      </Card>
    </div>
  );
}

// ─── Catalogue ──────────────────────────────────────────────────────────────

function CatalogueSection({ technologies, onStatus }: { technologies: AdminTechnology[]; onStatus: (technology: AdminTechnology, status: "active" | "pending") => void }) {
  const [filter, setFilter] = useState<"pending" | "active" | "all">("pending");
  const list = technologies.filter((t) => filter === "all" || t.status === filter);
  const pending = technologies.filter((t) => t.status === "pending").length;
  return (
    <Card className="p-4 sm:p-5">
      <CardHeader title="Technology catalogue" description={`${technologies.length} technologies · ${pending} waiting for approval`} action={<Segmented size="sm" label="Filter technologies" value={filter} onChange={setFilter} options={[{ value: "pending", label: `Pending ${pending}` }, { value: "active", label: "Active" }, { value: "all", label: "All" }]} />} />
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {list.map((technology) => (
          <li key={technology._id} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-3 py-2.5">
            <div className="min-w-0"><p className="truncate text-sm font-medium">{technology.name}</p><p className="text-xs capitalize text-taupe">{technology.category}</p></div>
            {technology.status === "pending" ? <Button size="sm" onClick={() => onStatus(technology, "active")}>Approve</Button> : <Button size="sm" variant="secondary" onClick={() => onStatus(technology, "pending")}>Pause</Button>}
          </li>
        ))}
      </ul>
      {list.length === 0 ? <p className="py-8 text-center text-sm text-taupe">Nothing here.</p> : null}
    </Card>
  );
}
