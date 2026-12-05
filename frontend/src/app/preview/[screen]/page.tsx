"use client";

/** Renders one Atelier screen with sample data (dev / preview builds only). */
import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { PREVIEW_ENABLED } from "@/components/atelier/AuthFrame";
import { adminSections, type AdminSection } from "@/components/atelier/Shells";
import { AdminView } from "@/components/atelier/views/AdminView";
import { DashboardView } from "@/components/atelier/views/DashboardView";
import { StudentAnalyticsView } from "@/components/atelier/views/StudentAnalyticsView";
import { mockAnalytics, mockDashboard, mockFleet, mockOverview, mockReport, mockReports, mockStudents, mockTechnologies } from "@/components/atelier/mocks";
import { AtelierRoot, EmptyState } from "@/components/atelier/ui";

const adminHref = (section: AdminSection) => (section === "overview" ? "/preview/admin" : `/preview/admin?tab=${section}`);

export default function PreviewScreen() {
  return <Suspense fallback={null}><Screen /></Suspense>;
}

function Screen() {
  const { screen } = useParams<{ screen: string }>();
  const params = useSearchParams();
  const [range, setRange] = useState(30);
  const [filters, setFilters] = useState({ technology: "all", mode: "all" });
  // Sample data is time-based; render on the client only to avoid hydration mismatches.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  if (!PREVIEW_ENABLED) return <AtelierRoot className="grid place-items-center"><EmptyState title="Preview is disabled">Set NEXT_PUBLIC_ENABLE_PREVIEW=true to enable it.</EmptyState></AtelierRoot>;

  if (screen === "dashboard") {
    return <DashboardView userName="Priya Sharma" data={mockDashboard} live={params.get("live") !== "0"} loadReport={async () => { await new Promise((r) => setTimeout(r, 400)); return mockReport; }} />;
  }
  if (screen === "admin") {
    const tab = params.get("tab") as AdminSection | null;
    const section = tab && adminSections.some((item) => item.id === tab) ? tab : "overview";
    return (
      <AdminView section={section} hrefFor={adminHref} studentHref={() => "/preview/student"} adminName="Bharath Admin"
        overview={mockOverview} latencyMs={84} students={mockStudents} reports={mockReports} technologies={mockTechnologies}
        reportFilters={filters} onReportFilters={setFilters} onExportReports={() => window.alert("Preview: export downloads an Excel file.")}
        onTechnologyStatus={() => undefined} fleet={mockFleet} onSaveFleet={async () => { await new Promise((r) => setTimeout(r, 500)); }}
        providerPanel={<div className="p-6 text-sm text-slate-300">The AI provider vault (keys, models, primary provider) renders here in the live app.</div>}
        activeProviderLabel="Google Gemini" />
    );
  }
  if (screen === "student") {
    return <StudentAnalyticsView adminName="Bharath Admin" hrefFor={adminHref} data={mockAnalytics(range)} range={range} onRangeChange={setRange} onSetQuota={() => undefined} onSendResetLink={() => undefined} onRemoveSession={() => undefined} />;
  }
  return <AtelierRoot className="grid place-items-center"><EmptyState title="Unknown screen">Try dashboard, admin or student.</EmptyState></AtelierRoot>;
}
