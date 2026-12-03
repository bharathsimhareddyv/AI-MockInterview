"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { RouteGuard } from "@/components/auth/RouteGuard";
import { useAuth } from "@/contexts/AuthContext";
import { DashboardData, getDashboard } from "@/lib/api";

export default function DashboardPage() {
  return <RouteGuard><DashboardContent /></RouteGuard>;
}

function DashboardContent() {
  const { user, accessToken, logout } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    getDashboard(accessToken).then(setData).catch((err: unknown) => {
      setError(err instanceof Error ? err.message : "Could not load dashboard");
    });
  }, [accessToken]);

  async function handleLogout() {
    await logout();
    window.location.assign("/auth/login");
  }

  if (error) {
    return (
      <main className="min-h-screen p-8">
        <div className="mx-auto max-w-4xl glass-card p-8 text-rose-300">{error}</div>
      </main>
    );
  }

  const quota = data?.user.monthlyMinutesQuota ?? 0;
  const used = data?.user.monthlyMinutesUsed ?? 0;
  const quotaPercent = quota > 0 ? Math.min(100, Math.round((used / quota) * 100)) : 0;

  return (
    <div className="min-h-screen bg-[#141210] text-[#f5efea]">
      <header className="sticky top-0 z-20 border-b border-[#AB8A73]/20 bg-[#181512]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#AB8A73] to-[#ABA673] font-bold text-[#161310]">
              AI
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#ABA673]">
                AI-Powered Mentor Studio
              </p>
              <h1 className="text-lg font-bold text-[#f5efea]">Welcome, {user?.name || "Student"}</h1>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/profile" className="btn-ghost px-4 py-2 text-sm">Topics &amp; Profile</Link>
            <Link href="/mentor" className="btn-ghost px-4 py-2 text-sm">Mentor &amp; Communication</Link>
            <Link href="/interview/setup" className="btn-primary px-5 py-2 text-sm">Start Studio Session</Link>
            <button onClick={handleLogout} className="btn-ghost px-4 py-2 text-sm">Sign out</button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        {!data ? (
          <div className="glass-card p-8 text-[#bdb2a6]">Loading your studio progress…</div>
        ) : (
          <>
            <section className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="glass-card p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#ABA673]">Monthly Practice Time</p>
                <p className="mt-2 text-3xl font-bold text-[#f5efea]">
                  {used} <span className="text-base font-normal text-[#bdb2a6]">/ {quota} min</span>
                </p>
                <div className="mt-3 h-2 rounded-full bg-[#2a241d]">
                  <div
                    className="h-2 rounded-full bg-gradient-to-r from-[#AB8A73] via-[#ABA673] to-[#94AB73]"
                    style={{ width: `${quotaPercent}%` }}
                  />
                </div>
              </div>

              <Link href="/profile" className="glass-card p-5 transition hover:border-[#ABA673]">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#AB8A73]">Configured Topics</p>
                <p className="mt-2 text-3xl font-bold text-[#f5efea]">{data.user.technologies.length}</p>
                <p className="mt-2 text-sm text-[#94AB73]">Manage technologies &amp; skill levels →</p>
              </Link>

              <div className="glass-card p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#94AB73]">Completed Sessions</p>
                <p className="mt-2 text-3xl font-bold text-[#f5efea]">
                  {data.recentInterviews.filter((item) => item.status === "completed").length}
                </p>
                <p className="mt-2 text-sm text-[#bdb2a6]">Interview, Mentor &amp; Communication history</p>
              </div>
            </section>

            <section className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
              <div className="glass-card p-6">
                <div className="mb-5 flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-[#f5efea]">Skill &amp; Topic Progress</h2>
                  <Link href="/interview/setup" className="text-sm font-medium text-[#94AB73] hover:underline">
                    Practice now →
                  </Link>
                </div>
                {data.techProgress.length === 0 ? (
                  <p className="text-sm text-[#bdb2a6]">Complete your first session to see evaluation metrics here.</p>
                ) : (
                  <div className="space-y-5">
                    {data.techProgress.map((item) => (
                      <div key={item._id}>
                        <div className="mb-2 flex justify-between text-sm">
                          <span className="font-medium text-[#f5efea]">{item.techName}</span>
                          <span className="font-mono text-[#ABA673]">{Math.round(item.avgScore)}/100</span>
                        </div>
                        <div className="h-2 rounded-full bg-[#2a241d]">
                          <div
                            className="h-2 rounded-full bg-gradient-to-r from-[#AB8A73] to-[#94AB73]"
                            style={{ width: `${Math.min(100, item.avgScore)}%` }}
                          />
                        </div>
                        {item.weakTopics.length > 0 && (
                          <p className="mt-1.5 text-xs text-[#ABA673]">Focus: {item.weakTopics.slice(0, 3).join(", ")}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="glass-card p-6">
                <h2 className="mb-5 text-lg font-semibold text-[#f5efea]">Recent Studio Sessions</h2>
                {data.recentInterviews.length === 0 ? (
                  <p className="text-sm text-[#bdb2a6]">No sessions yet. Start an Interview, Mentor Class, or Communication session.</p>
                ) : (
                  <div className="space-y-3">
                    {data.recentInterviews.slice(0, 5).map((item) => (
                      <Link
                        href={item.status === "completed" ? `/reports/${item._id}` : `/interview/${item._id}`}
                        key={item._id}
                        className="block rounded-xl border border-[#AB8A73]/25 bg-[#191612] p-3.5 transition hover:border-[#94AB73]"
                      >
                        <div className="flex justify-between text-sm">
                          <span className="font-medium capitalize text-[#f5efea]">{item.mode.replace("_", " ")}</span>
                          <span className={item.status === "completed" ? "text-[#ABA673]" : "text-[#94AB73]"}>
                            {item.status === "completed" ? "View report →" : "Join studio →"}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#bdb2a6]">
                          {item.durationMin} minutes · {item.difficulty}
                        </p>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
