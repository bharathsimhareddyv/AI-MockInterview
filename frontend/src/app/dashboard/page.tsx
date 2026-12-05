"use client";

import { useCallback, useEffect, useState } from "react";
import { RouteGuard } from "@/components/auth/RouteGuard";
import { DashboardView } from "@/components/atelier/views/DashboardView";
import { useAuth } from "@/contexts/AuthContext";
import { getDashboard, getInterviewReport, updateProfile, type DashboardData, type InterviewerPersona } from "@/lib/api";

export default function DashboardPage() {
  return <RouteGuard nav={false}><DashboardContent /></RouteGuard>;
}

function DashboardContent() {
  const { user, accessToken, logout, updateUser } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    getDashboard(accessToken).then(setData).catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load dashboard"));
  }, [accessToken]);

  const loadReport = useCallback(async (interviewId: string) => {
    if (!accessToken) throw new Error("Not signed in");
    return (await getInterviewReport(accessToken, interviewId)).report;
  }, [accessToken]);

  const onPersonaChange = useCallback((persona: InterviewerPersona) => {
    if (!accessToken) return;
    updateUser({ preferredInterviewer: persona });
    void updateProfile(accessToken, { preferredInterviewer: persona }).catch(() => undefined);
  }, [accessToken, updateUser]);

  const signOut = async () => { await logout(); window.location.assign("/auth/login"); };

  return <DashboardView userName={user?.name || "Student"} data={data} error={error} onSignOut={() => void signOut()} onPersonaChange={onPersonaChange} loadReport={loadReport} />;
}
