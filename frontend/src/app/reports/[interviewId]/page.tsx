"use client";

/**
 * @file frontend/src/app/reports/[interviewId]/page.tsx
 * Interview report — score ring + KPIs, recommendation, topic meters,
 * strengths / weaknesses, mistakes, question-by-question analysis, transcript.
 */

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { RouteGuard } from "@/components/auth/RouteGuard";
import { StudentShell } from "@/components/atelier/Shells";
import { Tile3D } from "@/components/atelier/Tile3D";
import { ButtonLink, Card, CardHeader, Chip, EmptyState, Eyebrow, Kpi, Skeleton, cx } from "@/components/atelier/ui";
import { evaluateInterview, getInterviewReport, type InterviewReport } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

const VERDICT = {
  correct: { label: "Correct", bar: "border-l-moss", text: "text-moss" },
  partially_correct: { label: "Partly correct", bar: "border-l-[#A66A12]", text: "text-[#A66A12]" },
  incorrect: { label: "Incorrect", bar: "border-l-[#B3412E]", text: "text-[#9C3524]" },
  not_answered: { label: "Not answered", bar: "border-l-ink/20", text: "text-taupe" },
} as const;

function ReportContent() {
  const { accessToken, user, logout } = useAuth();
  const params = useParams<{ interviewId: string }>();
  const [report, setReport] = useState<InterviewReport | null>(null);
  const [transcript, setTranscript] = useState<Array<{ speaker: string; text: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!accessToken || !params.interviewId) return;
    void (async () => {
      try {
        const existing = await getInterviewReport(accessToken, params.interviewId);
        setReport(existing.report); setTranscript(existing.transcript);
      } catch {
        try {
          await evaluateInterview(accessToken, params.interviewId);
          const fresh = await getInterviewReport(accessToken, params.interviewId);
          setReport(fresh.report); setTranscript(fresh.transcript);
        } catch (evaluationError) { setError(evaluationError instanceof Error ? evaluationError.message : "Could not load report"); }
      } finally { setLoading(false); }
    })();
  }, [accessToken, params.interviewId]);

  const signOut = async () => { await logout(); window.location.assign("/auth/login"); };

  return (
    <StudentShell active="/dashboard" userName={user?.name || "Student"} onSignOut={() => void signOut()}>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <Link href="/dashboard" className="text-sm text-taupe hover:text-ink">← Home</Link>
        {loading ? <LoadingReport /> : error || !report ? (
          <Card className="mt-6 p-8">
            <EmptyState title="Report unavailable" action={<ButtonLink href="/dashboard">Back to home</ButtonLink>}>
              {error || "Finish a session with a transcript before evaluating it."}
            </EmptyState>
          </Card>
        ) : <ReportBody report={report} transcript={transcript} />}
      </main>
    </StudentShell>
  );
}

function LoadingReport() {
  return (
    <div className="mt-6 space-y-4" aria-label="Preparing your report">
      <p className="text-sm text-taupe">Preparing your report…</p>
      <Skeleton className="h-40" />
      <div className="grid gap-4 sm:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}</div>
      <Skeleton className="h-64" />
    </div>
  );
}

function ScoreRing({ score }: { score: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, score)) / 100;
  const tone = score >= 75 ? "#2E6F40" : score >= 50 ? "#323232" : "#C86D51";
  return (
    <div className="relative h-36 w-36 shrink-0">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(50,50,50,0.08)" strokeWidth="10" />
        <circle cx="60" cy="60" r={r} fill="none" stroke={tone} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${c * pct} ${c}`} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div><p className="font-mono text-4xl leading-none">{Math.round(score)}</p><p className="mt-1 font-mono text-[11px] text-taupe">/100</p></div>
      </div>
    </div>
  );
}

function ReportBody({ report, transcript }: { report: InterviewReport; transcript: Array<{ speaker: string; text: string }> }) {
  const details = report.report;
  const stats = details.session_stats;

  return (
    <div className="mt-4 space-y-6">
      {/* Header */}
      <Card className="p-6 sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
          <ScoreRing score={report.overallScore} />
          <div className="min-w-0 flex-1">
            <Eyebrow tone="clay">Interview report</Eyebrow>
            <h1 className="text-3xl font-bold tracking-tight">{details.recommendation || "Your results"}</h1>
            {details.summary ? <p className="mt-3 max-w-2xl leading-relaxed text-taupe">{details.summary}</p> : null}
            <div className="mt-4 flex flex-wrap gap-2">
              <Chip tone="ink">Communication {details.communication}/10</Chip>
              <Chip tone="ink">Problem solving {details.problem_solving}/10</Chip>
              {report.pdfUrl ? <a href={report.pdfUrl} target="_blank" rel="noreferrer"><Chip tone="clay">Download PDF ↓</Chip></a> : null}
            </div>
          </div>
        </div>
      </Card>

      {/* Session stats */}
      {stats ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi label="Time used" value={stats.minutes_used || "—"} unit={`/${stats.minutes_scheduled} min`} />
          <Kpi label="Questions asked" value={stats.questions_asked} tone="clay" />
          <Kpi label="Your answers" value={stats.student_responses} tone="moss" />
          <Kpi label="Words per answer" value={`~${stats.avg_answer_words}`} />
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        {/* Topic scores */}
        <Card className="p-5 sm:p-6">
          <CardHeader title="Topic scores" description="How you did on each topic in this session." />
          <div className="mt-5 space-y-5">
            {details.topic_scores.map((topic) => (
              <div key={topic.topic}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-medium">{topic.topic}</span>
                  <span className={cx("font-mono text-sm", topic.assessed === false ? "text-taupe" : "text-ink")}>{topic.assessed === false ? "Not assessed" : `${topic.score}/10`}</span>
                </div>
                {topic.assessed === false ? null : (
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/[0.07]">
                    <div className={cx("h-full rounded-full", topic.score >= 7 ? "bg-moss" : topic.score >= 5 ? "bg-ink" : "bg-clay")} style={{ width: `${topic.score * 10}%` }} />
                  </div>
                )}
                {topic.comments ? <p className="mt-1.5 text-sm text-taupe">{topic.comments}</p> : null}
              </div>
            ))}
          </div>
        </Card>

        {/* Strengths & weaknesses */}
        <Card className="p-5 sm:p-6">
          <CardHeader title="Strengths & gaps" />
          <ListBlock icon="✓" tone="moss" title="Strengths" items={details.strengths} />
          {details.weaknesses?.length ? <ListBlock icon="!" tone="clay" title="To improve" items={details.weaknesses} /> : null}
        </Card>
      </div>

      {details.communication_feedback ? (
        <Card className="flex flex-col gap-5 p-5 sm:flex-row sm:p-6">
          <Tile3D icon="users" tone="moss" size={44} />
          <div><h2 className="text-[17px] font-semibold">How you communicated</h2><p className="mt-1.5 leading-relaxed text-taupe">{details.communication_feedback}</p></div>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Mistakes */}
        <Card className="p-5 sm:p-6">
          <CardHeader title="Mistakes to fix" description="Your answer, and a stronger one." />
          {details.mistakes_to_fix.length ? (
            <div className="mt-5 space-y-3">
              {details.mistakes_to_fix.map((item, index) => (
                <div key={index} className="rounded-xl border border-line p-4 text-sm">
                  <p className="font-medium">{item.question}</p>
                  <p className="mt-2 rounded-lg bg-[#FBEFEA] px-3 py-2 text-[#8A2F20]"><span className="font-medium">You said: </span>{item.student_answer}</p>
                  <p className="mt-1.5 rounded-lg bg-moss-soft px-3 py-2 text-moss"><span className="font-medium">Better: </span>{item.correct_answer}</p>
                </div>
              ))}
            </div>
          ) : <div className="mt-5"><EmptyState title="No critical mistakes">Nothing major to correct from this session.</EmptyState></div>}
        </Card>

        {/* Study plan */}
        <Card className="p-5 sm:p-6">
          <CardHeader title="Practise next" description="A short plan based on this session." action={<ButtonLink href="/interview/setup" size="sm">New session</ButtonLink>} />
          <ol className="mt-5 space-y-3">
            {details.study_plan.map((item, index) => (
              <li key={item.topic} className="flex gap-4 rounded-xl border border-line p-4">
                <span className="font-mono text-sm text-clay">{String(index + 1).padStart(2, "0")}</span>
                <div className="min-w-0">
                  <p className="font-medium">{item.topic} <span className="ml-1 font-mono text-xs text-taupe">{item.days} days</span></p>
                  {item.resources.length ? <p className="mt-1 text-sm text-taupe">{item.resources.join(" · ")}</p> : null}
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      {/* Question breakdown */}
      {details.question_breakdown?.length ? (
        <Card className="p-5 sm:p-6">
          <CardHeader title="Question by question" description={`${details.question_breakdown.length} questions analysed`} />
          <div className="mt-5 space-y-3">
            {details.question_breakdown.map((item, index) => {
              const verdict = VERDICT[item.verdict] ?? VERDICT.not_answered;
              return (
                <div key={index} className={cx("rounded-xl border border-l-4 border-line bg-white p-4 text-sm", verdict.bar)}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={cx("font-mono text-[11px] uppercase tracking-wider", verdict.text)}>Q{index + 1} · {verdict.label}{item.topic ? ` · ${item.topic}` : ""}</span>
                    <span className="font-mono text-sm">{item.score}/10</span>
                  </div>
                  <p className="mt-2 font-medium text-ink">{item.question}</p>
                  <p className="mt-1 text-taupe">You said: {item.answer_summary}</p>
                  <p className="mt-2 rounded-lg bg-canvas px-3 py-2 text-ink">{item.feedback}</p>
                </div>
              );
            })}
          </div>
        </Card>
      ) : null}

      {/* Transcript */}
      <Card className="p-5 sm:p-6">
        <CardHeader title="Transcript" description={`${transcript.length} lines`} />
        <div className="mt-5 max-h-[28rem] space-y-3 overflow-y-auto pr-1">
          {transcript.map((line, index) => {
            const mentor = line.speaker === "bharath";
            return (
              <div key={index} className={cx("flex", mentor ? "justify-start" : "justify-end")}>
                <div className={cx("max-w-[85%] rounded-2xl px-4 py-2.5 text-sm", mentor ? "rounded-tl-md border border-line bg-white" : "rounded-tr-md bg-ink text-canvas")}>
                  <p className={cx("mb-0.5 font-mono text-[10px] uppercase tracking-wider", mentor ? "text-clay" : "text-canvas/60")}>{mentor ? "Avik" : "You"}</p>
                  {line.text}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

function ListBlock({ icon, tone, title, items }: { icon: string; tone: "moss" | "clay"; title: string; items: string[] }): ReactNode {
  if (!items.length) return null;
  return (
    <div className="mt-5">
      <p className="text-xs font-medium text-taupe">{title}</p>
      <ul className="mt-2 space-y-2">
        {items.map((item) => (
          <li key={item} className="flex gap-3 text-sm leading-relaxed">
            <span className={cx("mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-semibold", tone === "moss" ? "bg-moss-soft text-moss" : "bg-clay-soft text-[#9C4B33]")}>{icon}</span>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function ReportPage() { return <RouteGuard nav={false}><ReportContent /></RouteGuard>; }
