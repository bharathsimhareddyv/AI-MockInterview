/**
 * @file frontend/src/app/dashboard/page.tsx
 * Dashboard stub — protected route. Full dashboard in Module 14.
 */

"use client";

import { RouteGuard } from "@/components/auth/RouteGuard";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";

export default function DashboardPage() {
  return (
    <RouteGuard>
      <DashboardContent />
    </RouteGuard>
  );
}

function DashboardContent() {
  const { user, logout } = useAuth();
  const router = useRouter();

  async function handleLogout() {
    await logout();
    router.push("/auth/login");
  }

  return (
    <main className="min-h-screen p-8">
      <div className="mx-auto max-w-4xl">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold">Welcome, {user?.name} 👋</h1>
            <p className="text-sm text-slate-400 mt-1">
              AI-powered mentor • {user?.email}
            </p>
          </div>
          <button onClick={handleLogout} className="btn-ghost py-2 px-4 text-sm">
            Sign out
          </button>
        </div>

        <div className="glass-card p-8 text-center animate-fade-in-up">
          <div className="text-4xl mb-4">🚀</div>
          <h2 className="text-xl font-semibold mb-2">Dashboard</h2>
          <p className="text-slate-400 text-sm">
            Module 14 — full dashboard with tech progress, charts, and interview
            history is coming next.
          </p>
        </div>
      </div>
    </main>
  );
}
