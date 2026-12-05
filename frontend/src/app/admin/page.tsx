"use client";

import { useCallback, useEffect, useState } from "react";
import { RouteGuard } from "@/components/auth/RouteGuard";
import { AiProviderPanel } from "@/components/admin/AiProviderPanel";
import { Logo } from "@/components/brand/Brand";
import { apiFetch, downloadAdminReports, getAdminReports } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

interface AdminTechnology { _id: string; name: string; category: string; status: string; }
interface StudentSession { _id: string; mode: string; difficulty: string; durationMin: number; status: string; createdAt: string; score: number | null; }
interface Student { _id: string; name: string; email: string; monthlyMinutesUsed: number; monthlyMinutesQuota: number; sessionCount: number; reportCount: number; averageScore: number | null; sessions: StudentSession[]; }
interface AdminReport { _id: string; studentName: string; studentEmail: string; mode: string; technology: string; overallScore: number; communicationScore: number | ""; problemSolvingScore: number | ""; createdAt: string; }

function AdminContent() {
  const { accessToken } = useAuth();
  const [technologies, setTechnologies] = useState<AdminTechnology[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [average, setAverage] = useState(0);
  const [technologyFilter, setTechnologyFilter] = useState("all");
  const [modeFilter, setModeFilter] = useState("all");
  const [activeProviderLabel, setActiveProviderLabel] = useState("—");
  const handlePrimaryChange = useCallback((label: string) => setActiveProviderLabel(label), []);
  const [busy, setBusy] = useState(false);
  const [studentAction, setStudentAction] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadBase = useCallback(async () => {
    if (!accessToken) return;
    try {
      const [techs, users, analytics] = await Promise.all([
        apiFetch<{ technologies: AdminTechnology[] }>("/api/admin/technologies", { token: accessToken }),
        apiFetch<{ students: Student[] }>("/api/admin/students", { token: accessToken }),
        apiFetch<{ averageScores: { average: number } }>("/api/admin/analytics", { token: accessToken }),
      ]);
      setTechnologies(techs.technologies); setStudents(users.students); setAverage(Math.round(analytics.averageScores.average));
    } catch (loadError) { setError(loadError instanceof Error ? loadError.message : "Could not load admin data"); }
  }, [accessToken]);

  const loadReports = useCallback(async () => {
    if (!accessToken) return;
    try { setReports((await getAdminReports(accessToken, { technology: technologyFilter, mode: modeFilter })).reports); }
    catch (loadError) { setError(loadError instanceof Error ? loadError.message : "Could not load reports"); }
  }, [accessToken, technologyFilter, modeFilter]);

  useEffect(() => { void loadBase(); }, [loadBase]);
  useEffect(() => { void loadReports(); }, [loadReports]);

  const approve = async (technology: AdminTechnology, status: "active" | "pending") => { if (!accessToken) return; await apiFetch(`/api/admin/technologies/${technology._id}`, { method: "PATCH", token: accessToken, body: { status } }); await loadBase(); };
  const updateQuota = async (student: Student) => { if (!accessToken) return; const value = window.prompt("Monthly minutes quota", String(student.monthlyMinutesQuota)); if (!value) return; await apiFetch(`/api/admin/students/${student._id}/quota`, { method: "PATCH", token: accessToken, body: { monthlyMinutesQuota: Number(value) } }); await loadBase(); };
  const sendPasswordReset = async (student: Student) => {
    if (!accessToken) return;
    setStudentAction(`${student._id}:password`); setError(""); setNotice("");
    try {
      const response = await apiFetch<{ message: string }>(`/api/admin/students/${student._id}/password-reset`, { method: "POST", token: accessToken });
      setNotice(response.message);
    } catch (actionError) { setError(actionError instanceof Error ? actionError.message : "Could not send password reset link"); }
    finally { setStudentAction(""); }
  };
  const removeSession = async (student: Student, session: StudentSession) => {
    if (!accessToken || session.status === "live") return;
    const mode = session.mode.replace("_", " ");
    if (!window.confirm(`Permanently remove this ${mode} session and its report/transcript for ${student.name}?`)) return;
    setStudentAction(`${student._id}:${session._id}`); setError(""); setNotice("");
    try {
      await apiFetch(`/api/admin/students/${student._id}/interviews/${session._id}`, { method: "DELETE", token: accessToken });
      await Promise.all([loadBase(), loadReports()]);
      setNotice(`${mode} session removed for ${student.name}.`);
    } catch (actionError) { setError(actionError instanceof Error ? actionError.message : "Could not remove session"); }
    finally { setStudentAction(""); }
  };
  const exportReports = async () => {
    if (!accessToken) return;
    setBusy(true); setError("");
    try { const blob = await downloadAdminReports(accessToken, { technology: technologyFilter, mode: modeFilter }); const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = "student-reports.xls"; link.click(); URL.revokeObjectURL(url); }
    catch (exportError) { setError(exportError instanceof Error ? exportError.message : "Could not export reports"); }
    finally { setBusy(false); }
  };

  return (
    <main className="min-h-screen overflow-x-clip px-4 py-5 text-slate-100 md:px-8">
      <div className="mx-auto flex max-w-[1500px] flex-col gap-6 lg:flex-row lg:items-start">
        <aside className="top-20 shrink-0 lg:sticky lg:w-64">
          <div className="rounded-3xl border border-white/10 bg-[#111827]/95 p-4 shadow-2xl shadow-cyan-950/20 backdrop-blur">
            <div className="flex items-center gap-3 border-b border-white/10 px-2 pb-5">
              <Logo size={44} />
              <div><p className="font-semibold">AI Mentor Studio</p><p className="text-xs text-slate-400">Admin workspace</p></div>
            </div>
            <nav className="mt-5 space-y-1" aria-label="Admin sections">
              <a href="#overview" className="flex items-center gap-3 rounded-xl bg-cyan-400/10 px-3 py-2.5 text-sm font-medium text-cyan-200">▦ <span>Overview</span></a>
              <a href="#reports" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-300 transition hover:bg-white/5 hover:text-white">▤ <span>Student reports</span></a>
              <a href="#provider" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-300 transition hover:bg-white/5 hover:text-white">◈ <span>AI provider</span></a>
              <a href="#technologies" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-300 transition hover:bg-white/5 hover:text-white">⌘ <span>Technologies</span></a>
              <a href="#students" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-300 transition hover:bg-white/5 hover:text-white">♙ <span>Students</span></a>
            </nav>
            <div className="mt-8 rounded-2xl border border-emerald-400/15 bg-emerald-400/5 p-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300"><span className="h-2 w-2 rounded-full bg-emerald-400" /> System online</div>
              <p className="mt-2 text-xs leading-relaxed text-slate-500">Manage reports, providers, students, and technology access from one place.</p>
            </div>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header id="overview" className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div><p className="text-xs uppercase tracking-[.22em] text-cyan-300">AI Mentor Studio · operations</p><h1 className="mt-2 text-3xl font-bold tracking-tight">Admin dashboard</h1><p className="mt-2 text-sm text-slate-400">Monitor performance and manage your AI interview platform.</p></div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-right"><p className="text-xs text-slate-500">Active provider</p><p className="mt-1 text-sm font-semibold text-cyan-200">{activeProviderLabel}</p></div>
          </header>
          {error ? <p className="mb-6 rounded-xl border border-rose-400/20 bg-rose-500/10 p-3 text-sm text-rose-200">{error}</p> : null}
          {notice ? <p role="status" className="mb-6 rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-3 text-sm text-emerald-200">{notice}</p> : null}

          <section className="grid gap-4 sm:grid-cols-3">
            <div className="glass-card rounded-2xl border border-white/10 p-5"><p className="text-sm text-slate-400">Technologies</p><p className="mt-2 text-3xl font-bold">{technologies.length}</p><p className="mt-1 text-xs text-slate-500">In catalogue</p></div>
            <div className="glass-card rounded-2xl border border-white/10 p-5"><p className="text-sm text-slate-400">Students</p><p className="mt-2 text-3xl font-bold">{students.length}</p><p className="mt-1 text-xs text-slate-500">Registered learners</p></div>
            <div className="glass-card rounded-2xl border border-white/10 p-5"><p className="text-sm text-slate-400">Average score</p><p className="mt-2 text-3xl font-bold text-cyan-200">{average}<span className="text-base font-normal text-slate-500"> / 100</span></p><p className="mt-1 text-xs text-slate-500">Across all reports</p></div>
          </section>

          <AiProviderPanel accessToken={accessToken} onPrimaryChange={handlePrimaryChange} />

          <section id="reports" className="glass-card mt-6 rounded-3xl border border-white/10 p-5 md:p-6"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-violet-300">Performance</p><h2 className="mt-1 text-xl font-semibold">Student reports</h2><p className="mt-1 text-sm text-slate-400">Review, filter, and export learner performance.</p></div><button onClick={() => void exportReports()} disabled={busy} className="btn-primary rounded-xl px-4 py-2.5 text-sm disabled:opacity-40">Download Excel</button></div><div className="mt-5 grid gap-3 sm:grid-cols-2"><select className="input-field" value={technologyFilter} onChange={(event) => setTechnologyFilter(event.target.value)}><option value="all">Everything</option><option value="communication">Communication</option>{technologies.map((technology) => <option key={technology._id} value={technology.name}>{technology.name}</option>)}</select><select className="input-field" value={modeFilter} onChange={(event) => setModeFilter(event.target.value)}><option value="all">All session types</option><option value="interview">Interview</option><option value="mentor_class">Mentor class</option><option value="mixed">Mixed</option><option value="communication">Communication</option></select></div><div className="mt-5 overflow-x-auto"><table className="w-full min-w-[800px] text-left text-sm"><thead className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400"><tr><th className="p-3">Student</th><th className="p-3">Technology</th><th className="p-3">Mode</th><th className="p-3">Score</th><th className="p-3">Communication</th><th className="p-3">Problem solving</th><th className="p-3">Date</th></tr></thead><tbody>{reports.map((report) => <tr key={report._id} className="border-b border-white/5"><td className="p-3"><p>{report.studentName}</p><p className="text-xs text-slate-500">{report.studentEmail}</p></td><td className="p-3">{report.technology}</td><td className="p-3 capitalize">{report.mode.replace("_", " ")}</td><td className="p-3 font-semibold">{report.overallScore}</td><td className="p-3">{report.communicationScore || "—"}</td><td className="p-3">{report.problemSolvingScore || "—"}</td><td className="p-3 text-slate-400">{new Date(report.createdAt).toLocaleDateString()}</td></tr>)}</tbody></table>{reports.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">No reports match these filters.</p> : null}</div></section>

          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            <section id="technologies" className="glass-card rounded-3xl border border-white/10 p-5 md:p-6"><p className="text-xs font-semibold uppercase tracking-wider text-violet-300">Catalogue</p><h2 className="mt-1 text-xl font-semibold">Technology approvals</h2><div className="mt-4 max-h-[430px] space-y-2 overflow-y-auto pr-1">{technologies.map((technology) => <div key={technology._id} className="flex items-center justify-between gap-3 rounded-2xl bg-white/[0.03] p-3"><div><p className="font-medium">{technology.name}</p><p className="text-xs capitalize text-slate-500">{technology.category} · {technology.status}</p></div>{technology.status === "pending" ? <button onClick={() => void approve(technology, "active")} className="btn-primary rounded-lg px-3 py-2 text-xs">Approve</button> : <button onClick={() => void approve(technology, "pending")} className="btn-ghost rounded-lg px-3 py-2 text-xs">Pause</button>}</div>)}</div></section>
            <section id="students" className="glass-card rounded-3xl border border-white/10 p-5 md:p-6"><p className="text-xs font-semibold uppercase tracking-wider text-violet-300">Learners</p><h2 className="mt-1 text-xl font-semibold">Student reports &amp; controls</h2><p className="mt-1 text-sm text-slate-400">Every registered student, including students with no completed reports.</p><div className="mt-4 max-h-[700px] space-y-3 overflow-y-auto pr-1">{students.map((student) => <article key={student._id} className="rounded-2xl bg-white/[0.03] p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="truncate font-medium">{student.name}</p><p className="truncate text-xs text-slate-500">{student.email}</p><p className="mt-1 text-xs text-slate-400">{student.monthlyMinutesUsed}/{student.monthlyMinutesQuota} min · {student.sessionCount} sessions · {student.reportCount} reports · avg {student.averageScore === null ? "—" : Math.round(student.averageScore)}</p></div><div className="flex shrink-0 flex-wrap gap-2"><button onClick={() => void updateQuota(student)} className="btn-ghost rounded-lg px-3 py-2 text-xs">Set quota</button><button onClick={() => void sendPasswordReset(student)} disabled={studentAction === `${student._id}:password`} className="btn-ghost rounded-lg px-3 py-2 text-xs disabled:opacity-40">{studentAction === `${student._id}:password` ? "Sending…" : "Reset password"}</button></div></div>{student.sessions.length ? <div className="mt-3 space-y-2 border-t border-white/10 pt-3">{student.sessions.map((session) => <div key={session._id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/10 px-3 py-2"><div><p className="text-sm capitalize">{session.mode.replace("_", " ")} · {session.status}</p><p className="text-xs text-slate-500">{new Date(session.createdAt).toLocaleDateString()} · {session.durationMin} min · {session.difficulty} · {session.score === null ? "No report" : `Score ${session.score}`}</p></div><button onClick={() => void removeSession(student, session)} disabled={session.status === "live" || studentAction === `${student._id}:${session._id}`} title={session.status === "live" ? "End the live session first" : "Remove this session and its report"} className="rounded-lg border border-rose-400/20 px-3 py-2 text-xs text-rose-200 hover:bg-rose-500/10 disabled:cursor-not-allowed disabled:opacity-40">{studentAction === `${student._id}:${session._id}` ? "Removing…" : "Remove"}</button></div>)}</div> : <p className="mt-3 border-t border-white/10 pt-3 text-xs text-slate-500">No sessions or reports yet.</p>}</article>)}{students.length === 0 ? <p className="py-6 text-center text-sm text-slate-500">No students registered.</p> : null}</div></section>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function AdminPage() { return <RouteGuard requiredRole="admin"><AdminContent /></RouteGuard>; }
