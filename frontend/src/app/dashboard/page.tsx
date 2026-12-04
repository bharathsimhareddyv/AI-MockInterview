"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { RouteGuard } from "@/components/auth/RouteGuard";
import { MentorStage } from "@/components/avatar/MentorStage";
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
    <div className="min-h-screen text-[#EEF2FF]">
      <section className="mx-auto max-w-6xl px-6 pt-8">
        <div className="glow-card grid items-center gap-6 overflow-hidden p-6 md:grid-cols-[1fr_auto]">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-cyan-300">{new Date().getHours() < 12 ? "Good morning" : new Date().getHours() < 17 ? "Good afternoon" : "Good evening"}</p>
            <h1 className="mt-1 font-display text-3xl font-extrabold sm:text-4xl">Welcome back, {user?.name?.split(" ")[0] || "Student"} 👋</h1>
            <p className="mt-2 max-w-xl text-slate-400">Bharath and Bhargavi are ready. Pick up where you left off or start a fresh practice session.</p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link href="/interview/setup" className="btn-primary px-5 py-2.5 text-sm">▶ Start a session</Link>
              <Link href="/mentor" className="btn-ghost px-4 py-2.5 text-sm">Mentor classes</Link>
              <Link href="/profile" className="btn-ghost px-4 py-2.5 text-sm">Topics &amp; profile</Link>
              <button onClick={handleLogout} className="btn-ghost px-4 py-2.5 text-sm">Sign out</button>
            </div>
          </div>
          <div className="hidden w-[340px] md:block"><MentorStage mode="panel" activeSpeaker={0} isSpeaking={false} isListening={false} isThinking={false} compact /></div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-6 py-8">
        {!data ? (
          <div className="glass-card p-8 text-[#9AA6C8]">Loading your studio progress…</div>
        ) : (
          <>
            <section className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="glass-card p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#22D3EE]">Monthly Practice Time</p>
                <p className="mt-2 text-3xl font-bold text-[#EEF2FF]">
                  {used} <span className="text-base font-normal text-[#9AA6C8]">/ {quota} min</span>
                </p>
                <div className="mt-3 h-2 rounded-full bg-[#1B2440]">
                  <div
                    className="h-2 rounded-full bg-gradient-to-r from-[#8B5CF6] via-[#22D3EE] to-[#34D399]"
                    style={{ width: `${quotaPercent}%` }}
                  />
                </div>
              </div>

              <Link href="/profile" className="glass-card p-5 transition hover:border-[#22D3EE]">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#8B5CF6]">Configured Topics</p>
                <p className="mt-2 text-3xl font-bold text-[#EEF2FF]">{data.user.technologies.length}</p>
                <p className="mt-2 text-sm text-[#34D399]">Manage technologies &amp; skill levels →</p>
              </Link>

              <div className="glass-card p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#34D399]">Completed Sessions</p>
                <p className="mt-2 text-3xl font-bold text-[#EEF2FF]">
                  {data.recentInterviews.filter((item) => item.status === "completed").length}
                </p>
                <p className="mt-2 text-sm text-[#9AA6C8]">Interview, Mentor &amp; Communication history</p>
              </div>
            </section>

            <section className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
              <div className="glass-card p-6">
                <div className="mb-5 flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-[#EEF2FF]">Skill &amp; Topic Progress</h2>
                  <Link href="/interview/setup" className="text-sm font-medium text-[#34D399] hover:underline">
                    Practice now →
                  </Link>
                </div>
                {data.techProgress.length === 0 ? (
                  <p className="text-sm text-[#9AA6C8]">Complete your first session to see evaluation metrics here.</p>
                ) : (
                  <div className="space-y-5">
                    {data.techProgress.map((item) => (
                      <div key={item._id}>
                        <div className="mb-2 flex justify-between text-sm">
                          <span className="font-medium text-[#EEF2FF]">{item.techName}</span>
                          <span className="font-mono text-[#22D3EE]">{Math.round(item.avgScore)}/100</span>
                        </div>
                        <div className="h-2 rounded-full bg-[#1B2440]">
                          <div
                            className="h-2 rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#34D399]"
                            style={{ width: `${Math.min(100, item.avgScore)}%` }}
                          />
                        </div>
                        {item.weakTopics.length > 0 && (
                          <p className="mt-1.5 text-xs text-[#22D3EE]">Focus: {item.weakTopics.slice(0, 3).join(", ")}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="glass-card p-6">
                <h2 className="mb-5 text-lg font-semibold text-[#EEF2FF]">Recent Studio Sessions</h2>
                {data.recentInterviews.length === 0 ? (
                  <p className="text-sm text-[#9AA6C8]">No sessions yet. Start an Interview, Mentor Class, or Communication session.</p>
                ) : (
                  <div className="space-y-3">
                    {data.recentInterviews.slice(0, 5).map((item) => (
                      <Link
                        href={item.status === "completed" ? `/reports/${item._id}` : `/interview/${item._id}`}
                        key={item._id}
                        className="block rounded-xl border border-[#8B5CF6]/25 bg-[#0E1428] p-3.5 transition hover:border-[#34D399]"
                      >
                        <div className="flex justify-between text-sm">
                          <span className="font-medium capitalize text-[#EEF2FF]">{item.mode.replace("_", " ")}</span>
                          <span className={item.status === "completed" ? "text-[#22D3EE]" : "text-[#34D399]"}>
                            {item.status === "completed" ? "View report →" : "Join studio →"}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#9AA6C8]">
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
