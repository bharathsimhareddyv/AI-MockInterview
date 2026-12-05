"use client";

/**
 * @file frontend/src/app/admin/page.tsx
 * Admin command center. Sections live in `?tab=` so they are linkable:
 * overview · students · reports · fleet · providers · catalogue.
 * Overview polls /api/admin/overview every 10 s and measures API round trip.
 */
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RouteGuard } from "@/components/auth/RouteGuard";
import { AiProviderPanel } from "@/components/admin/AiProviderPanel";
import { AdminView, type AdminTechnology } from "@/components/atelier/views/AdminView";
import { adminSections, type AdminSection } from "@/components/atelier/Shells";
import { useAuth } from "@/contexts/AuthContext";
import {
  apiFetch, checkHealth, downloadAdminReports, getAdminAvatarFleet, getAdminOverview, getAdminReports, getAdminStudents, saveAdminAvatarFleet,
  type AdminOverview, type AdminReport, type AdminStudent, type AvatarFleet,
} from "@/lib/api";

const hrefFor = (section: AdminSection) => (section === "overview" ? "/admin" : `/admin?tab=${section}`);
const studentHref = (id: string) => `/admin/students/${id}`;

export default function AdminPage() {
  return <RouteGuard requiredRole="admin" nav={false}><Suspense fallback={null}><AdminContent /></Suspense></RouteGuard>;
}

function AdminContent() {
  const { user, accessToken, logout } = useAuth();
  const params = useSearchParams();
  const tab = params.get("tab") as AdminSection | null;
  const section: AdminSection = tab && adminSections.some((item) => item.id === tab) ? tab : "overview";

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [students, setStudents] = useState<AdminStudent[] | null>(null);
  const [technologies, setTechnologies] = useState<AdminTechnology[]>([]);
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [filters, setFilters] = useState({ technology: "all", mode: "all" });
  const [fleet, setFleet] = useState<AvatarFleet | null>(null);
  const [providerLabel, setProviderLabel] = useState<string>();
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const fail = (fallback: string) => (err: unknown) => setError(err instanceof Error ? err.message : fallback);

  const loadOverview = useCallback(async () => {
    if (!accessToken) return;
    const start = performance.now();
    try {
      await checkHealth();
      setLatencyMs(Math.round(performance.now() - start));
      setOverview(await getAdminOverview(accessToken));
    } catch (err) { fail("Could not load live metrics")(err); }
  }, [accessToken]);

  const loadBase = useCallback(async () => {
    if (!accessToken) return;
    try {
      const [techs, users, fleetResponse] = await Promise.all([
        apiFetch<{ technologies: AdminTechnology[] }>("/api/admin/technologies", { token: accessToken }),
        getAdminStudents(accessToken),
        getAdminAvatarFleet(accessToken),
      ]);
      setTechnologies(techs.technologies); setStudents(users.students); setFleet(fleetResponse.fleet);
    } catch (err) { fail("Could not load admin data")(err); }
  }, [accessToken]);

  useEffect(() => { void loadBase(); }, [loadBase]);
  useEffect(() => {
    void loadOverview();
    const timer = setInterval(() => { if (document.visibilityState === "visible") void loadOverview(); }, 10_000);
    return () => clearInterval(timer);
  }, [loadOverview]);
  useEffect(() => {
    if (!accessToken || section !== "reports") return;
    getAdminReports(accessToken, filters).then((response) => setReports(response.reports as AdminReport[])).catch(fail("Could not load reports"));
  }, [accessToken, filters, section]);

  const onTechnologyStatus = async (technology: AdminTechnology, status: "active" | "pending") => {
    if (!accessToken) return;
    try { await apiFetch(`/api/admin/technologies/${technology._id}`, { method: "PATCH", token: accessToken, body: { status } }); await loadBase(); }
    catch (err) { fail("Could not update technology")(err); }
  };

  const onExportReports = useCallback(async () => {
    if (!accessToken) return;
    setExporting(true); setError("");
    try {
      const blob = await downloadAdminReports(accessToken, filters);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a"); link.href = url; link.download = "student-reports.xls"; link.click();
      URL.revokeObjectURL(url);
    } catch (err) { fail("Could not export reports")(err); }
    finally { setExporting(false); }
  }, [accessToken, filters]);

  const onSaveFleet = async (next: AvatarFleet) => {
    if (!accessToken) throw new Error("Not signed in");
    setFleet((await saveAdminAvatarFleet(accessToken, next)).fleet);
  };

  const handlePrimaryChange = useCallback((label: string) => setProviderLabel(label), []);
  const signOut = async () => { await logout(); window.location.assign("/auth/login"); };

  return (
    <AdminView
      section={section} hrefFor={hrefFor} studentHref={studentHref} adminName={user?.name || "Admin"} onSignOut={() => void signOut()}
      overview={overview} latencyMs={latencyMs} students={students} reports={reports} technologies={technologies}
      reportFilters={filters} onReportFilters={setFilters} onExportReports={() => void onExportReports()} exporting={exporting}
      onTechnologyStatus={(technology, status) => void onTechnologyStatus(technology, status)}
      fleet={fleet} onSaveFleet={onSaveFleet}
      providerPanel={<AiProviderPanel accessToken={accessToken} onPrimaryChange={handlePrimaryChange} />}
      activeProviderLabel={providerLabel ?? overview?.health.aiProvider}
      error={error} notice={notice} onDismiss={() => { setError(""); setNotice(""); }}
    />
  );
}
