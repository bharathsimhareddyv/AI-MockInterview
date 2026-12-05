"use client";

/** Candidate dashboard (pure view — data comes from the page or the preview mocks). */
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { DashboardData, InterviewReport, InterviewerPersona } from "@/lib/api";
import { StudentShell } from "../Shells";
import { PERSONAS, StageSlot } from "../StageSlot";
import { Alert, ButtonLink, Card, CardHeader, Chip, EmptyState, Kpi, Meter, ScoreBadge, Segmented, Sheet, Skeleton, Spinner, cx, formatDate, modeLabel } from "../ui";

export interface DashboardViewProps {
  userName: string;
  data: DashboardData | null;
  error?: string | null;
  onSignOut?: () => void;
  onPersonaChange?: (persona: InterviewerPersona) => void;
  loadReport: (interviewId: string) => Promise<InterviewReport>;
  /** Mount the real-time 3D engine in the hero stage. */
  live?: boolean;
}

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

type Session = DashboardData["recentInterviews"][number];

export function DashboardView({ userName, data, error, onSignOut, onPersonaChange, loadReport, live = true }: DashboardViewProps) {
  const [persona, setPersona] = useState<InterviewerPersona>("panel");
  const [debrief, setDebrief] = useState<Session | null>(null);
  useEffect(() => { if (data?.user.preferredInterviewer) setPersona(data.user.preferredInterviewer); }, [data?.user.preferredInterviewer]);

  const choosePersona = (value: InterviewerPersona) => { setPersona(value); onPersonaChange?.(value); };
  const firstName = userName.split(" ")[0] || "there";

  const weakest = data?.techProgress.length ? [...data.techProgress].sort((a, b) => a.avgScore - b.avgScore)[0] : null;
  const focusTopic = weakest?.weakTopics[0] ?? weakest?.techName ?? null;
  const used = data?.user.monthlyMinutesUsed ?? 0;
  const quota = data?.user.monthlyMinutesQuota ?? 0;

  return (
    <StudentShell active="/dashboard" userName={userName} onSignOut={onSignOut}>
      <main className="mx-auto max-w-6xl px-4 pb-12 pt-5 sm:px-6 sm:pt-8">
        {error ? <div className="mb-5"><Alert>{error}</Alert></div> : null}

        {/* Hero: launch + live stage */}
        <section className="grid overflow-hidden rounded-3xl border border-line bg-white lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div className="order-2 flex flex-col justify-between gap-6 p-5 sm:p-8 lg:order-1">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-taupe">{greeting()} · {new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" })}</p>
              <h1 className="mt-2 text-[28px] font-bold leading-tight sm:text-[34px]">Ready for your next round, {firstName}?</h1>
              <p className="mt-2 max-w-md text-[15px] text-taupe">
                {data?.user.targetRole ? <>Practising for <span className="font-medium text-ink">{data.user.targetRole}</span>. </> : null}
                {PERSONAS[persona].name === "Panel" ? "Bharath and Bhargavi will interview you together." : `${PERSONAS[persona].name} will lead this session.`}
              </p>
            </div>
            <div className="space-y-4">
              <div>
                <p className="mb-2 text-xs font-medium text-taupe">Interviewer</p>
                <Segmented label="Interviewer" value={persona} onChange={choosePersona} options={[{ value: "male", label: "Bharath" }, { value: "female", label: "Bhargavi" }, { value: "panel", label: "Panel" }]} />
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <ButtonLink href="/interview/setup" size="lg" className="sm:flex-none">Start new interview<span aria-hidden>→</span></ButtonLink>
                <ButtonLink href="/mentor" variant="secondary" size="lg" className="sm:flex-none">Mentor class</ButtonLink>
              </div>
              {quota ? (
                <div className="max-w-sm">
                  <div className="mb-1.5 flex justify-between text-xs"><span className="text-taupe">Practice time this month</span><span className="font-mono tabular">{used}<span className="text-taupe">/{quota} min</span></span></div>
                  <Meter value={used} max={quota} label="Monthly practice minutes used" />
                </div>
              ) : null}
            </div>
          </div>
          <div className="order-1 p-2 lg:order-2 lg:p-3">
            <StageSlot persona={persona} live={live} greet className="h-[240px] sm:h-[320px] lg:h-full lg:min-h-[400px]" label={persona === "panel" ? "Panel preview" : `${PERSONAS[persona].name} · live preview`} />
          </div>
        </section>

        {/* Metrics */}
        <section className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-3" aria-label="Your progress">
          {!data ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-[112px]" />) : (
            <>
              <Kpi label="Readiness score" value={data.stats.readinessScore ?? "—"} unit={data.stats.readinessScore !== null ? "/100" : undefined} delta={data.stats.readinessDelta} tone="clay"
                foot={data.stats.scoredSessions ? `Weighted over your last ${Math.min(5, data.stats.scoredSessions)} scored sessions` : "Finish a session to get your score"} />
              <Kpi label="Sessions completed" value={data.stats.completedSessions} foot={`${data.recentInterviews.filter((item) => item.status === "live" || item.status === "scheduled").length} in progress`} />
              <div className="col-span-2 rounded-2xl border border-line bg-white p-4 sm:p-5 lg:col-span-1">
                <p className="text-xs font-medium text-taupe">Focus area</p>
                {focusTopic ? (
                  <>
                    <p className="mt-2 font-jakarta text-xl font-semibold">{focusTopic}</p>
                    <p className="mt-1 text-xs text-taupe">{weakest?.techName} average <span className="font-mono text-ink">{Math.round(weakest?.avgScore ?? 0)}</span> · {weakest?.weakTopics.slice(1, 3).join(", ") || "keep practising"}</p>
                  </>
                ) : <p className="mt-2 text-sm text-taupe">We&apos;ll pick a focus after your first scored session.</p>}
              </div>
            </>
          )}
        </section>

        {/* Sessions + skills */}
        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <Card className="p-4 sm:p-5">
            <CardHeader title="Past sessions" description="Open any session for its debrief." />
            <div className="mt-4">
              {!data ? <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16" />)}</div>
                : data.recentInterviews.length === 0 ? <EmptyState title="No sessions yet" action={<ButtonLink href="/interview/setup" size="sm">Start your first interview</ButtonLink>}>Your debriefs and scores will appear here.</EmptyState>
                : (
                  <ul className="divide-y divide-line">
                    {data.recentInterviews.map((session) => {
                      const topics = session.timeSplit?.map((split) => split.techName).join(", ");
                      const active = session.status === "live" || session.status === "scheduled";
                      return (
                        <li key={session._id}>
                          {active ? (
                            <Link href={`/interview/${session._id}`} className="flex items-center gap-3 py-3 hover:bg-canvas/60 sm:px-2">
                              <SessionLine session={session} topics={topics} />
                              <Chip tone="clay">Resume</Chip>
                            </Link>
                          ) : (
                            <button type="button" onClick={() => setDebrief(session)} className="flex w-full items-center gap-3 py-3 text-left hover:bg-canvas/60 sm:px-2">
                              <SessionLine session={session} topics={topics} />
                              <ScoreBadge score={session.score} />
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
            </div>
          </Card>

          <Card className="p-4 sm:p-5">
            <CardHeader title="Skill progress" action={<Link href="/profile" className="text-xs font-medium text-taupe hover:text-ink">Edit topics</Link>} />
            <div className="mt-4 space-y-4">
              {!data ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-10" />)
                : data.techProgress.length === 0 ? <p className="text-sm text-taupe">Topic averages appear after your first evaluated session.</p>
                : data.techProgress.slice(0, 6).map((item) => (
                  <div key={item._id}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate font-medium">{item.techName}</span>
                      <span className="font-mono text-xs tabular">{Math.round(item.avgScore)}<span className="text-taupe">/100 · {item.sessions}×</span></span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-ink/[0.07]"><div className={cx("h-full rounded-full", item.avgScore >= 75 ? "bg-moss" : "bg-ink")} style={{ width: `${Math.min(100, item.avgScore)}%` }} /></div>
                    {item.weakTopics.length ? <p className="mt-1 truncate text-xs text-taupe">Work on: {item.weakTopics.slice(0, 3).join(", ")}</p> : null}
                  </div>
                ))}
            </div>
          </Card>
        </div>
      </main>

      <Debrief session={debrief} onClose={() => setDebrief(null)} loadReport={loadReport} />
    </StudentShell>
  );
}

function SessionLine({ session, topics }: { session: Session; topics?: string }) {
  return (
    <div className="min-w-0 flex-1">
      <p className="flex items-center gap-2 text-sm font-medium"><span className="truncate">{modeLabel(session.mode)}{topics ? ` · ${topics}` : ""}</span></p>
      <p className="mt-0.5 font-mono text-[11px] text-taupe">{formatDate(session.createdAt, true)} · {session.durationMin} min · {session.difficulty}{session.status !== "completed" ? ` · ${session.status}` : ""}</p>
    </div>
  );
}

function Debrief({ session, onClose, loadReport }: { session: Session | null; onClose: () => void; loadReport: (id: string) => Promise<InterviewReport> }) {
  const [report, setReport] = useState<InterviewReport | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async (id: string) => {
    setReport(null); setError("");
    try { setReport(await loadReport(id)); } catch (loadError) { setError(loadError instanceof Error ? loadError.message : "No debrief yet for this session"); }
  }, [loadReport]);
  useEffect(() => { if (session) void load(session._id); }, [session, load]);

  const r = report?.report;
  return (
    <Sheet open={Boolean(session)} onClose={onClose} width="lg" title="Session debrief" subtitle={session ? <span className="font-mono text-xs">{modeLabel(session.mode)} · {formatDate(session.createdAt, true)}</span> : null}>
      {error ? <EmptyState title="Debrief not available">{error}</EmptyState> : !r ? <div className="flex justify-center py-16 text-taupe"><Spinner className="h-6 w-6" /></div> : (
        <div className="space-y-6">
          <div className="grid grid-cols-3 gap-2.5">
            <Metric label="Overall" value={report.overallScore} />
            <Metric label="Communication" value={r.communication} />
            <Metric label="Problem solving" value={r.problem_solving} />
          </div>
          {r.recommendation ? <div className="rounded-xl bg-stage/60 p-4"><p className="text-xs font-medium uppercase tracking-wider text-taupe">Recommendation</p><p className="mt-1 text-sm">{r.recommendation}</p></div> : null}
          {r.summary ? <p className="text-sm leading-relaxed">{r.summary}</p> : null}
          {r.topic_scores?.length ? (
            <div>
              <h3 className="mb-3 text-sm font-semibold">Topic scores</h3>
              <div className="space-y-2.5">
                {r.topic_scores.filter((topic) => topic.assessed !== false).map((topic) => (
                  <div key={topic.topic} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
                    <span className="truncate text-sm">{topic.topic}</span><span className="font-mono text-xs tabular">{topic.score}/10</span>
                    <div className="col-span-2 h-1.5 overflow-hidden rounded-full bg-ink/[0.07]"><div className={cx("h-full rounded-full", topic.score >= 7.5 ? "bg-moss" : "bg-ink")} style={{ width: `${topic.score * 10}%` }} /></div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <List title="Strengths" items={r.strengths} tone="moss" />
            <List title="To improve" items={r.weaknesses} tone="clay" />
          </div>
          {r.study_plan?.length ? (
            <div>
              <h3 className="mb-2 text-sm font-semibold">Study plan</h3>
              <ul className="divide-y divide-line rounded-xl border border-line bg-white">
                {r.study_plan.map((item) => <li key={item.topic} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"><span>{item.topic}</span><span className="font-mono text-xs text-taupe">{item.days}d</span></li>)}
              </ul>
            </div>
          ) : null}
          {session ? <ButtonLink href={`/reports/${session._id}`} variant="secondary" className="w-full">Open full report & transcript</ButtonLink> : null}
        </div>
      )}
    </Sheet>
  );
}

function Metric({ label, value }: { label: string; value: number | undefined }) {
  return (
    <div className="rounded-xl border border-line bg-white p-3">
      <p className="text-[11px] text-taupe">{label}</p>
      <p className="mt-1 font-mono text-2xl font-medium tabular">{value ?? "—"}</p>
    </div>
  );
}

function List({ title, items, tone }: { title: string; items?: string[]; tone: "moss" | "clay" }) {
  if (!items?.length) return null;
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      <ul className="space-y-1.5">
        {items.map((item) => <li key={item} className="flex gap-2 text-sm"><span className={cx("mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full", tone === "moss" ? "bg-moss" : "bg-clay")} />{item}</li>)}
      </ul>
    </div>
  );
}
