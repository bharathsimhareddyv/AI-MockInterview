"use client";

/** Admin → one student's analytics (daily hours, logins, scores, sessions). */
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { RouteGuard } from "@/components/auth/RouteGuard";
import { StudentAnalyticsView } from "@/components/atelier/views/StudentAnalyticsView";
import type { AdminSection } from "@/components/atelier/Shells";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch, getStudentAnalytics, type StudentAnalytics } from "@/lib/api";

const hrefFor = (section: AdminSection) => (section === "overview" ? "/admin" : `/admin?tab=${section}`);

export default function StudentAnalyticsPage() {
  return <RouteGuard requiredRole="admin" nav={false}><Content /></RouteGuard>;
}

function Content() {
  const { id } = useParams<{ id: string }>();
  const { user, accessToken, logout } = useAuth();
  const [range, setRange] = useState(30);
  const [data, setData] = useState<StudentAnalytics | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!accessToken || !id) return;
    try { setData(await getStudentAnalytics(accessToken, id, range)); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not load student analytics"); }
  }, [accessToken, id, range]);
  useEffect(() => { void load(); }, [load]);

  const act = async (key: string, run: () => Promise<string | void>) => {
    setBusy(key); setError(""); setNotice("");
    try { const message = await run(); if (message) setNotice(message); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : "Action failed"); }
    finally { setBusy(""); }
  };

  const onSetQuota = () => {
    if (!accessToken || !data) return;
    const value = window.prompt("Monthly minutes quota", String(data.student.monthlyMinutesQuota));
    if (!value || Number.isNaN(Number(value))) return;
    void act("quota", async () => { await apiFetch(`/api/admin/students/${id}/quota`, { method: "PATCH", token: accessToken, body: { monthlyMinutesQuota: Number(value) } }); return `Quota set to ${value} minutes.`; });
  };
  const onSendResetLink = () => {
    if (!accessToken) return;
    void act("password", async () => (await apiFetch<{ message: string }>(`/api/admin/students/${id}/password-reset`, { method: "POST", token: accessToken })).message);
  };
  const onRemoveSession = (sessionId: string) => {
    if (!accessToken || !window.confirm("Permanently remove this session with its report and transcript?")) return;
    void act(sessionId, async () => { await apiFetch(`/api/admin/students/${id}/interviews/${sessionId}`, { method: "DELETE", token: accessToken }); return "Session removed."; });
  };

  return (
    <StudentAnalyticsView adminName={user?.name || "Admin"} hrefFor={hrefFor} data={data} range={range} onRangeChange={(days) => { setData(null); setRange(days); }}
      onSetQuota={onSetQuota} onSendResetLink={onSendResetLink} onRemoveSession={onRemoveSession} busy={busy}
      error={error} notice={notice} onDismiss={() => { setError(""); setNotice(""); }} onSignOut={() => void logout().then(() => window.location.assign("/auth/login"))} />
  );
}
