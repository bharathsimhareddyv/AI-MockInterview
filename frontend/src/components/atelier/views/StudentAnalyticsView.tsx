"use client";

/**
 * Admin → Students → one student: daily practice hours, login history,
 * score trend, topic strengths and every session, in one place.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import type { StudentAnalytics } from "@/lib/api";
import { ActivityHeatmap, ChartFrame, DailyBars, DataTable, ScoreLine } from "../Charts";
import { CommandPalette, useCommandShortcut } from "../CommandPalette";
import { AdminShell, adminSections, Initials, type AdminSection } from "../Shells";
import { PERSONAS } from "../StageSlot";
import { Alert, Button, Card, CardHeader, Chip, EmptyState, Kpi, Meter, ScoreBadge, Segmented, Skeleton, cx, formatDate, formatMinutes, modeLabel, timeAgo } from "../ui";

export interface StudentAnalyticsViewProps {
  adminName: string;
  hrefFor: (section: AdminSection) => string;
  data: StudentAnalytics | null;
  range: number;
  onRangeChange: (days: number) => void;
  onSetQuota?: () => void;
  onSendResetLink?: () => void;
  onRemoveSession?: (sessionId: string) => void;
  busy?: string;
  error?: string;
  notice?: string;
  onDismiss?: () => void;
  onSignOut?: () => void;
}

const LEVEL_LABEL: Record<string, string> = { student: "Student", fresher: "Fresher", junior: "Junior", mid: "Mid-level", senior: "Senior" };
const time = (value?: string | null) => (value ? new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—");

export function StudentAnalyticsView({ adminName, hrefFor, data, range, onRangeChange, onSetQuota, onSendResetLink, onRemoveSession, busy, error, notice, onDismiss, onSignOut }: StudentAnalyticsViewProps) {
  const router = useRouter();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const openPalette = useCallback(() => setPaletteOpen(true), []);
  useCommandShortcut(openPalette);
  const commands = adminSections.map((item) => ({ id: item.id, group: "Sections", label: item.label, run: () => router.push(hrefFor(item.id)) }));

  const s = data?.student;
  const t = data?.totals;
  const dailyAvg = data ? data.daily.reduce((sum, d) => sum + d.minutes, 0) / Math.max(1, data.totals.activeDaysInRange) : 0;

  return (
    <AdminShell active="students" hrefFor={hrefFor} onOpenPalette={openPalette} adminName={adminName} onSignOut={onSignOut}>
      <main className="mx-auto max-w-[1240px] px-4 pb-12 pt-5 sm:px-6 lg:px-8 lg:pt-7">
        <Link href={hrefFor("students")} className="inline-flex items-center gap-1.5 text-sm text-taupe hover:text-ink">← All students</Link>
        {error ? <div className="mt-4"><Alert onClose={onDismiss}>{error}</Alert></div> : null}
        {notice ? <div className="mt-4"><Alert tone="success" onClose={onDismiss}>{notice}</Alert></div> : null}

        {/* Profile header */}
        {!s || !t ? <Skeleton className="mt-4 h-[132px]" /> : (
          <Card className="mt-4 p-4 sm:p-6">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex min-w-0 items-start gap-4">
                <Initials name={s.name} size={56} />
                <div className="min-w-0">
                  <h1 className="truncate text-[24px] font-bold leading-tight sm:text-[28px]">{s.name}</h1>
                  <p className="mt-0.5 truncate text-sm text-taupe">{s.email}{s.phone ? ` · ${s.phone}` : ""}</p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {s.targetRole ? <Chip tone="ink">{s.targetRole}</Chip> : null}
                    {s.experienceLevel ? <Chip>{LEVEL_LABEL[s.experienceLevel]}</Chip> : null}
                    {s.college ? <Chip>{s.college}</Chip> : null}
                    {s.preferredInterviewer ? <Chip tone="clay">Prefers {PERSONAS[s.preferredInterviewer].name}</Chip> : null}
                    <Chip tone={t.lastSeenAt && Date.now() - new Date(t.lastSeenAt).getTime() < 86_400_000 ? "moss" : "neutral"}>Seen {timeAgo(t.lastSeenAt)}</Chip>
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:flex-col lg:items-end">
                <div className="w-full sm:w-56">
                  <div className="mb-1.5 flex justify-between text-xs"><span className="text-taupe">Monthly quota</span><span className="font-mono">{s.monthlyMinutesUsed}<span className="text-taupe">/{s.monthlyMinutesQuota} min</span></span></div>
                  <Meter value={s.monthlyMinutesUsed} max={s.monthlyMinutesQuota} label="Monthly minutes used" />
                </div>
                <div className="flex gap-2">
                  {onSetQuota ? <Button size="sm" variant="secondary" onClick={onSetQuota}>Set quota</Button> : null}
                  {onSendResetLink ? <Button size="sm" variant="secondary" onClick={onSendResetLink} loading={busy === "password"}>Send reset link</Button> : null}
                </div>
              </div>
            </div>
            <p className="mt-4 border-t border-line pt-3 font-mono text-[11px] text-taupe">Joined {formatDate(s.createdAt)}{s.onboardedAt ? ` · onboarded ${formatDate(s.onboardedAt)}` : " · onboarding not finished"} · {s.technologies?.length ?? 0} topics: {s.technologies?.map((tech) => tech.name).join(", ") || "none"}</p>
          </Card>
        )}

        {/* Range */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Activity</h2>
          <Segmented size="sm" label="Date range" value={String(range)} onChange={(value) => onRangeChange(Number(value))} options={[{ value: "7", label: "7 days" }, { value: "30", label: "30 days" }, { value: "90", label: "90 days" }]} />
        </div>

        {!data || !t ? <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[120px]" />)}</div> : (
          <>
            <section className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Totals">
              <Kpi label={`Practice time · ${range}d`} value={formatMinutes(t.minutesInRange)} foot={<>All time <span className="font-mono text-ink">{formatMinutes(t.totalMinutes)}</span> · <span className="font-mono text-ink">{formatMinutes(Math.round(dailyAvg))}</span>/active day</>} />
              <Kpi label="Average score" value={t.averageScore ?? "—"} unit={t.averageScore !== null ? "/100" : undefined} tone="clay" foot={<>Best <span className="font-mono text-ink">{t.bestScore ?? "—"}</span> · last <span className="font-mono text-ink">{t.lastScore ?? "—"}</span> · {t.reports} reports</>} />
              <Kpi label={`Active days · ${range}d`} value={t.activeDaysInRange} unit={`/${range}`} tone={t.currentStreak ? "moss" : undefined} foot={<>Current streak <span className="font-mono text-ink">{t.currentStreak}d</span> · {t.activeDays} all time</>} />
              <Kpi label="Logins" value={t.totalLogins} foot={<>On <span className="font-mono text-ink">{t.loginDays}</span> days · last {t.lastLoginDay ? formatDate(t.lastLoginDay) : "—"}</>} />
            </section>

            <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
              <ChartFrame title="Practice time per day" description="Minutes inside interview sessions (start to end)"
                chart={<DailyBars data={data.daily.map((d) => ({ day: d.day, value: d.minutes, detail: `${d.sessions} session${d.sessions === 1 ? "" : "s"} · ${d.logins} login${d.logins === 1 ? "" : "s"}` }))} format={(v) => formatMinutes(v)} unitLabel="practised" ariaLabel={`Practice minutes per day over the last ${range} days`} height={200} />}
                table={<DataTable columns={["Day", "Practice", "Sessions", "Logins"]} rows={[...data.daily].reverse().map((d) => [d.day, formatMinutes(d.minutes), d.sessions, d.logins])} />} />
              <ChartFrame title="Login activity" description="Days the student signed in or returned"
                chart={<ActivityHeatmap data={data.daily.map((d) => ({ day: d.day, value: d.logins + d.visits + (d.sessions ? 2 : 0), detail: `${d.logins} login · ${d.visits} visit · ${formatMinutes(d.minutes)}` }))} ariaLabel="Daily sign-in activity heatmap" />}
                table={<DataTable columns={["Day", "Logins", "Visits"]} rows={[...data.daily].reverse().map((d) => [d.day, d.logins, d.visits])} />} />
            </div>

            <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
              <ChartFrame title="Score trend" description="Overall score of every evaluated session"
                chart={data.scoreHistory.length ? <ScoreLine data={data.scoreHistory.map((p) => ({ at: p.at, score: p.score }))} ariaLabel="Overall score over time" /> : <EmptyState title="No scored sessions yet" />}
                table={<DataTable columns={["Date", "Score"]} rows={[...data.scoreHistory].reverse().map((p) => [formatDate(p.at, true), p.score])} />} />
              <Card className="p-4 sm:p-5">
                <CardHeader title="Topics" description="Average topic score (0–10), weakest first" />
                <div className="mt-4 space-y-3">
                  {data.topics.length === 0 ? <p className="text-sm text-taupe">No topic scores yet.</p> : data.topics.slice(0, 8).map((topic) => (
                    <div key={topic.topic}>
                      <div className="mb-1 flex justify-between gap-3 text-sm"><span className="truncate">{topic.topic}</span><span className="font-mono text-xs tabular">{topic.average}<span className="text-taupe">/10 · {topic.count}×</span></span></div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-ink/[0.07]"><div className={cx("h-full rounded-full", topic.average >= 7.5 ? "bg-moss" : topic.average < 5 ? "bg-clay" : "bg-ink")} style={{ width: `${topic.average * 10}%` }} /></div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>

            {/* Daily log */}
            <Card className="mt-5 p-4 sm:p-5">
              <CardHeader title="Daily log" description="Every day the student was active: sign-ins, first and last seen, sessions and practice time." />
              {data.loginHistory.length === 0 && t.sessions === 0 ? <div className="mt-4"><EmptyState title="No activity recorded yet">Activity tracking starts from the student&apos;s next sign-in.</EmptyState></div> : (
                <div className="mt-4 max-h-[420px] overflow-auto rounded-xl border border-line">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead className="sticky top-0 bg-canvas text-xs text-taupe"><tr><th className="px-3 py-2 font-medium">Date</th><th className="px-3 text-right font-medium">Logins</th><th className="px-3 text-right font-medium">Visits</th><th className="px-3 font-medium">First seen</th><th className="px-3 font-medium">Last seen</th><th className="px-3 text-right font-medium">Sessions</th><th className="px-3 text-right font-medium">Practice</th></tr></thead>
                    <tbody>
                      {mergeDailyLog(data).map((row) => (
                        <tr key={row.day} className="border-t border-line">
                          <td className="px-3 py-2"><span className="font-mono text-xs">{row.day}</span> <span className="text-xs text-taupe">{new Date(`${row.day}T00:00:00`).toLocaleDateString(undefined, { weekday: "short" })}</span></td>
                          <td className="px-3 text-right font-mono text-xs">{row.logins}</td>
                          <td className="px-3 text-right font-mono text-xs">{row.visits}</td>
                          <td className="px-3 font-mono text-xs">{time(row.firstSeenAt)}</td>
                          <td className="px-3 font-mono text-xs">{time(row.lastSeenAt)}</td>
                          <td className="px-3 text-right font-mono text-xs">{row.sessions}</td>
                          <td className="px-3 text-right font-mono text-xs">{formatMinutes(row.minutes)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            {/* Sessions */}
            <Card className="mt-5 p-4 sm:p-5">
              <CardHeader title="Sessions" description={`${t.sessions} total · ${t.completedSessions} completed`} />
              {data.sessions.length === 0 ? <div className="mt-4"><EmptyState title="No sessions yet" /></div> : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[860px] text-left text-sm">
                    <thead className="border-b border-line text-xs text-taupe"><tr><th className="py-2 pr-3 font-medium">Date</th><th className="px-3 font-medium">Session</th><th className="px-3 text-right font-medium">Time used</th><th className="px-3 text-right font-medium">Comm.</th><th className="px-3 text-right font-medium">Problem solving</th><th className="px-3 font-medium">Recommendation</th><th className="px-3 text-right font-medium">Score</th><th className="pl-3" /></tr></thead>
                    <tbody>
                      {data.sessions.map((session) => (
                        <tr key={session._id} className="border-b border-line last:border-0">
                          <td className="py-2.5 pr-3 font-mono text-xs">{formatDate(session.startedAt ?? session.createdAt, true)}</td>
                          <td className="px-3"><p className="font-medium">{modeLabel(session.mode)} <span className="font-normal text-taupe">· {session.difficulty}</span></p><p className="max-w-[240px] truncate text-xs text-taupe">{session.topics.join(", ") || "—"} · {session.status}</p></td>
                          <td className="px-3 text-right font-mono text-xs">{formatMinutes(session.minutes)}<span className="text-taupe"> / {session.scheduledMin}m</span></td>
                          <td className="px-3 text-right font-mono text-xs">{session.communication ?? "—"}</td>
                          <td className="px-3 text-right font-mono text-xs">{session.problemSolving ?? "—"}</td>
                          <td className="max-w-[220px] truncate px-3 text-xs text-taupe" title={session.recommendation ?? undefined}>{session.recommendation ?? "—"}</td>
                          <td className="px-3 text-right"><ScoreBadge score={session.score} size="sm" /></td>
                          <td className="pl-3 text-right">
                            {onRemoveSession ? <Button size="sm" variant="danger" disabled={session.status === "live"} loading={busy === session._id} onClick={() => onRemoveSession(session._id)} title={session.status === "live" ? "End the live session first" : "Remove this session and its report"}>Remove</Button> : null}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </>
        )}
      </main>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} commands={commands} />
    </AdminShell>
  );
}

/** One row per active day: sign-in data joined with practice data. */
function mergeDailyLog(data: StudentAnalytics) {
  const rows = new Map<string, { day: string; logins: number; visits: number; firstSeenAt?: string; lastSeenAt?: string; sessions: number; minutes: number }>();
  for (const entry of data.loginHistory) rows.set(entry.day, { day: entry.day, logins: entry.logins, visits: entry.visits, firstSeenAt: entry.firstSeenAt, lastSeenAt: entry.lastSeenAt, sessions: 0, minutes: 0 });
  for (const session of data.sessions) {
    if (!session.startedAt) continue;
    const row = rows.get(session.day) ?? { day: session.day, logins: 0, visits: 0, sessions: 0, minutes: 0 };
    row.sessions += 1; row.minutes += session.minutes;
    rows.set(session.day, row);
  }
  return [...rows.values()].sort((a, b) => b.day.localeCompare(a.day)).slice(0, 120);
}
