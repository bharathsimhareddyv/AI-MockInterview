"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { RouteGuard } from "@/components/auth/RouteGuard";
import { evaluateInterview, getInterviewReport, type InterviewReport } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

function ReportContent() {
  const { accessToken } = useAuth();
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

  if (loading) return <div className="flex min-h-screen items-center justify-center text-slate-400">Preparing your report...</div>;
  if (error || !report) return <main className="mx-auto max-w-2xl px-6 py-20"><div className="glass-card p-8"><h1 className="text-2xl font-bold">Report unavailable</h1><p className="mt-3 text-slate-400">{error || "Finish a session with a transcript before evaluating it."}</p><Link href="/dashboard" className="btn-primary mt-6 inline-block">Back to dashboard</Link></div></main>;
  const details = report.report;
  return <main className="min-h-screen px-4 py-8 text-slate-100 md:px-8"><div className="mx-auto max-w-6xl"><Link href="/dashboard" className="text-sm text-slate-400 hover:text-white">← Dashboard</Link><div className="mt-5 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs uppercase tracking-[.22em] text-cyan-300">AI-powered mentor feedback</p><h1 className="mt-2 text-3xl font-bold">Interview report</h1></div><div className="rounded-2xl border border-cyan-400/20 bg-cyan-400/10 px-6 py-4 text-center"><p className="text-4xl font-bold text-cyan-200">{report.overallScore}</p><p className="text-xs uppercase tracking-widest text-cyan-300">out of 100</p></div></div>{details.session_stats ? <div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-300">{[`⏱ ${details.session_stats.minutes_used || "?"} / ${details.session_stats.minutes_scheduled} min`, `❓ ${details.session_stats.questions_asked} questions`, `💬 ${details.session_stats.student_responses} answers`, `✍ ~${details.session_stats.avg_answer_words} words per answer`].map((chip) => <span key={chip} className="rounded-full border border-white/10 bg-white/5 px-3 py-1">{chip}</span>)}</div> : null}{details.summary ? <section className="glass-card mt-5 p-5"><h2 className="text-lg font-semibold">Summary</h2><p className="mt-2 leading-relaxed text-slate-300">{details.summary}</p></section> : null}<div className="mt-6 grid gap-5 md:grid-cols-2"><section className="glass-card p-5"><h2 className="text-lg font-semibold">Recommendation</h2><p className="mt-3 text-xl text-violet-200">{details.recommendation}</p><div className="mt-5 grid grid-cols-2 gap-3 text-sm"><div className="rounded-xl bg-white/5 p-3">Communication <b className="float-right">{details.communication}/10</b></div><div className="rounded-xl bg-white/5 p-3">Problem solving <b className="float-right">{details.problem_solving}/10</b></div></div></section><section className="glass-card p-5"><h2 className="text-lg font-semibold">Topic scores</h2><div className="mt-3 space-y-3">{details.topic_scores.map((topic) => <div key={topic.topic}><div className="flex justify-between text-sm"><span>{topic.topic}</span><span className={topic.assessed === false ? "text-slate-500" : ""}>{topic.assessed === false ? "Not assessed" : `${topic.score}/10`}</span></div>{topic.assessed === false ? null : <div className="mt-1 h-2 rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400" style={{ width: `${topic.score * 10}%` }} /></div>}<p className="mt-1 text-xs text-slate-400">{topic.comments}</p></div>)}</div></section></div><div className="mt-5 grid gap-5 lg:grid-cols-2"><section className="glass-card p-5"><h2 className="text-lg font-semibold">Strengths</h2><ul className="mt-3 list-disc space-y-2 pl-5 text-slate-300">{details.strengths.map((item) => <li key={item}>{item}</li>)}</ul><h2 className="mt-6 text-lg font-semibold">Practice next</h2><ul className="mt-3 space-y-2">{details.study_plan.map((item) => <li key={item.topic} className="rounded-xl bg-white/5 p-3 text-sm"><b>{item.topic}</b><span className="ml-2 text-slate-400">{item.days} days · {item.resources.join(", ")}</span></li>)}</ul></section><section className="glass-card p-5"><h2 className="text-lg font-semibold">Mistakes to fix</h2>{details.mistakes_to_fix.length ? <div className="mt-3 space-y-3">{details.mistakes_to_fix.map((item, index) => <div key={index} className="rounded-xl bg-rose-500/10 p-3 text-sm"><p className="font-medium">{item.question}</p><p className="mt-2 text-rose-200">Your answer: {item.student_answer}</p><p className="mt-1 text-emerald-200">Better answer: {item.correct_answer}</p></div>)}</div> : <p className="mt-3 text-slate-400">No critical mistakes recorded.</p>}</section></div>{details.communication_feedback ? <section className="glass-card mt-5 p-5"><h2 className="text-lg font-semibold">How you communicated</h2><p className="mt-2 leading-relaxed text-slate-300">{details.communication_feedback}</p></section> : null}{details.question_breakdown?.length ? <section className="glass-card mt-5 p-5"><h2 className="text-lg font-semibold">Question-by-question analysis</h2><div className="mt-3 space-y-3">{details.question_breakdown.map((item, index) => { const tone = item.verdict === "correct" ? "border-emerald-400/50 text-emerald-300" : item.verdict === "partially_correct" ? "border-amber-400/50 text-amber-300" : item.verdict === "incorrect" ? "border-rose-400/50 text-rose-300" : "border-white/20 text-slate-400"; const label = item.verdict === "correct" ? "Correct" : item.verdict === "partially_correct" ? "Partly correct" : item.verdict === "incorrect" ? "Incorrect" : "Not answered"; return <div key={index} className={`rounded-xl border-l-4 bg-white/[0.03] p-4 text-sm ${tone.split(" ")[0]}`}><div className="flex flex-wrap items-center justify-between gap-2"><span className={`text-xs font-semibold uppercase tracking-wider ${tone.split(" ")[1]}`}>Q{index + 1} · {label}{item.topic ? ` · ${item.topic}` : ""}</span><b>{item.score}/10</b></div><p className="mt-2 font-medium text-slate-100">{item.question}</p><p className="mt-1 text-slate-400">You said: {item.answer_summary}</p><p className="mt-1 text-slate-300">💡 {item.feedback}</p></div>; })}</div></section> : null}<section className="glass-card mt-5 p-5"><h2 className="text-lg font-semibold">Transcript</h2><div className="mt-3 max-h-96 space-y-2 overflow-y-auto">{transcript.map((line, index) => <p key={index} className="text-sm"><span className="mr-2 font-semibold text-cyan-300">{line.speaker === "bharath" ? "Bharath" : "You"}:</span>{line.text}</p>)}</div></section></div></main>;
}

export default function ReportPage() { return <RouteGuard><ReportContent /></RouteGuard>; }
