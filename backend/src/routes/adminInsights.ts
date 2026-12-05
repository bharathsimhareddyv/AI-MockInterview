/**
 * @file backend/src/routes/adminInsights.ts
 * Admin command-center data: live platform telemetry, per-student analytics
 * and the interviewer avatar fleet. Mounted inside adminRouter, so every
 * route here already requires an authenticated admin.
 */
import { Router } from "express";
import mongoose from "mongoose";
import { Interview, Report, User, UserActivity, getConfig } from "../models";
import { dayKey, lastDays } from "../lib/activity";
import { env } from "../lib/env";
import { getRuntimePrimaryProvider } from "../services/aiProvider";
import { PROVIDERS } from "../services/aiProviders";
import { avatarFleetSchema, getAvatarFleet, saveAvatarFleet } from "../services/avatarFleet";

export const adminInsightsRouter = Router();

type SessionTiming = { startedAt?: Date | null; endedAt?: Date | null; status: string };

/** Real minutes spent in a session (0 when it never started). Capped at 3 h. */
export function sessionMinutes(session: SessionTiming, now = Date.now()): number {
  if (!session.startedAt) return 0;
  const start = new Date(session.startedAt).getTime();
  const end = session.endedAt ? new Date(session.endedAt).getTime() : session.status === "live" ? now : start;
  return Math.min(180, Math.max(0, (end - start) / 60_000));
}

function eventLoopLag(): Promise<number> {
  const start = process.hrtime.bigint();
  return new Promise((resolve) => setImmediate(() => resolve(Number(process.hrtime.bigint() - start) / 1e6)));
}

async function dbPing(): Promise<number | null> {
  const db = mongoose.connection.db;
  if (!db || mongoose.connection.readyState !== 1) return null;
  const start = process.hrtime.bigint();
  try { await db.admin().command({ ping: 1 }); } catch { return null; }
  return Number(process.hrtime.bigint() - start) / 1e6;
}

// ─── GET /api/admin/overview — KPIs + system health (poll every ~10 s) ────────
adminInsightsRouter.get("/overview", async (_req, res) => {
  const today = dayKey();
  const days14 = lastDays(14);
  const days7 = days14.slice(-7);
  const since14 = new Date(Date.now() - 15 * 86_400_000);
  const since30 = new Date(Date.now() - 30 * 86_400_000);

  const [students, activeToday, active7, live, sessions14, activity14, score30, minutes, mrr, pingMs, lagMs] = await Promise.all([
    User.countDocuments({ role: "student" }),
    UserActivity.distinct("userId", { day: today }),
    UserActivity.distinct("userId", { day: { $in: days7 } }),
    Interview.find({ status: "live" }).select("userId mode startedAt durationMin").populate("userId", "name").sort({ startedAt: -1 }).limit(8).lean(),
    Interview.aggregate<{ _id: string; count: number }>([
      { $match: { createdAt: { $gte: since14 } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: env.APP_TIMEZONE } }, count: { $sum: 1 } } },
    ]),
    UserActivity.aggregate<{ _id: string; users: number }>([
      { $match: { day: { $in: days14 } } },
      { $group: { _id: "$day", users: { $sum: 1 } } },
    ]),
    Report.aggregate<{ average: number; count: number }>([
      { $match: { createdAt: { $gte: since30 } } },
      { $group: { _id: null, average: { $avg: "$overallScore" }, count: { $sum: 1 } } },
    ]),
    User.aggregate<{ used: number; quota: number }>([
      { $match: { role: "student" } },
      { $group: { _id: null, used: { $sum: "$monthlyMinutesUsed" }, quota: { $sum: "$monthlyMinutesQuota" } } },
    ]),
    getConfig<number>("billing_mrr"),
    dbPing(),
    eventLoopLag(),
  ]);

  const sessionsByDay = new Map(sessions14.map((row) => [row._id, row.count]));
  const usersByDay = new Map(activity14.map((row) => [row._id, row.users]));
  const memory = process.memoryUsage();
  const primary = getRuntimePrimaryProvider();

  res.json({
    generatedAt: new Date().toISOString(),
    kpis: {
      students,
      activeToday: activeToday.length,
      activeUsers7d: active7.length,
      liveSessions: live.length,
      sessionsToday: sessionsByDay.get(today) ?? 0,
      averageScore30d: score30[0] ? Math.round(score30[0].average) : null,
      reports30d: score30[0]?.count ?? 0,
      minutesUsedThisMonth: minutes[0]?.used ?? 0,
      minutesQuotaThisMonth: minutes[0]?.quota ?? 0,
      /** Monthly recurring revenue — null until billing is connected (AppConfig "billing_mrr"). */
      mrr: typeof mrr === "number" ? mrr : null,
    },
    series: days14.map((day) => ({ day, sessions: sessionsByDay.get(day) ?? 0, activeUsers: usersByDay.get(day) ?? 0 })),
    liveSessions: live.map((session) => ({
      _id: String(session._id),
      student: (session.userId as unknown as { name?: string } | null)?.name ?? "Student",
      mode: session.mode,
      startedAt: session.startedAt,
      minutes: Math.round(sessionMinutes(session)),
      durationMin: session.durationMin,
    })),
    health: {
      api: "operational",
      database: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
      dbPingMs: pingMs === null ? null : Math.round(pingMs * 10) / 10,
      eventLoopLagMs: Math.round(lagMs * 10) / 10,
      uptimeSec: Math.round(process.uptime()),
      memoryMb: Math.round(memory.rss / 1048576),
      heapUsedMb: Math.round(memory.heapUsed / 1048576),
      node: process.version,
      aiProvider: PROVIDERS[primary]?.label ?? primary,
      timezone: env.APP_TIMEZONE,
    },
  });
});

// ─── GET /api/admin/students/:id/analytics?days=30 ────────────────────────────
adminInsightsRouter.get("/students/:id/analytics", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) { res.status(404).json({ error: "Student not found" }); return; }
  const range = Math.min(180, Math.max(7, Number(req.query.days) || 30));
  const student = await User.findOne({ _id: req.params.id, role: "student" })
    .select("name email phone college avatarUrl createdAt monthlyMinutesUsed monthlyMinutesQuota technologies targetRole experienceLevel preferredInterviewer onboardedAt")
    .lean();
  if (!student) { res.status(404).json({ error: "Student not found" }); return; }

  const [interviews, reports, activity] = await Promise.all([
    Interview.find({ userId: student._id }).select("mode difficulty durationMin timeSplit status startedAt endedAt createdAt").sort({ createdAt: -1 }).lean(),
    Report.find({ userId: student._id }).select("interviewId overallScore report createdAt").sort({ createdAt: 1 }).lean(),
    UserActivity.find({ userId: student._id }).select("day logins visits firstSeenAt lastSeenAt").sort({ day: 1 }).lean(),
  ]);

  const reportByInterview = new Map(reports.map((report) => [String(report.interviewId), report]));
  const sessions = interviews.map((interview) => {
    const report = reportByInterview.get(String(interview._id));
    const details = (report?.report ?? {}) as { communication?: number; problem_solving?: number; recommendation?: string };
    return {
      _id: String(interview._id),
      mode: interview.mode,
      difficulty: interview.difficulty,
      status: interview.status,
      topics: interview.timeSplit.map((split) => split.techName),
      scheduledMin: interview.durationMin,
      minutes: Math.round(sessionMinutes(interview) * 10) / 10,
      day: dayKey(interview.startedAt ?? interview.createdAt),
      startedAt: interview.startedAt ?? null,
      createdAt: interview.createdAt,
      score: report?.overallScore ?? null,
      communication: details.communication ?? null,
      problemSolving: details.problem_solving ?? null,
      recommendation: details.recommendation ?? null,
    };
  });

  // Daily series: minutes practised, sessions, logins/visits.
  const days = lastDays(range);
  const daily = new Map(days.map((day) => [day, { day, minutes: 0, sessions: 0, logins: 0, visits: 0 }]));
  for (const session of sessions) {
    const bucket = daily.get(session.day);
    if (bucket) { bucket.minutes += session.minutes; if (session.startedAt) bucket.sessions += 1; }
  }
  for (const entry of activity) {
    const bucket = daily.get(entry.day);
    if (bucket) { bucket.logins += entry.logins; bucket.visits += entry.visits; }
  }

  // Topic averages from report topic scores.
  const topicTotals = new Map<string, { total: number; count: number }>();
  for (const report of reports) {
    const topics = ((report.report ?? {}) as { topic_scores?: Array<{ topic?: string; score?: number; assessed?: boolean }> }).topic_scores ?? [];
    for (const topic of topics) {
      if (!topic.topic || typeof topic.score !== "number" || topic.assessed === false) continue;
      const entry = topicTotals.get(topic.topic) ?? { total: 0, count: 0 };
      entry.total += topic.score; entry.count += 1;
      topicTotals.set(topic.topic, entry);
    }
  }

  // Streak: consecutive active days ending today (or yesterday).
  const activeDays = new Set<string>([...activity.map((entry) => entry.day), ...sessions.filter((s) => s.startedAt).map((s) => s.day)]);
  let streak = 0;
  for (let i = 0; i < 365; i += 1) {
    const day = dayKey(new Date(Date.now() - i * 86_400_000));
    if (activeDays.has(day)) streak += 1;
    else if (i > 0) break;
  }

  const scores = reports.map((report) => report.overallScore);
  const totalMinutes = sessions.reduce((sum, session) => sum + session.minutes, 0);
  const lastActivity = activity.length ? activity[activity.length - 1] : null;
  const loginDays = activity.filter((entry) => entry.logins > 0);

  res.json({
    student: { ...student, _id: String(student._id) },
    range,
    totals: {
      sessions: sessions.length,
      completedSessions: sessions.filter((session) => session.status === "completed").length,
      totalMinutes: Math.round(totalMinutes),
      minutesInRange: Math.round([...daily.values()].reduce((sum, day) => sum + day.minutes, 0)),
      averageScore: scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : null,
      bestScore: scores.length ? Math.max(...scores) : null,
      lastScore: scores.length ? scores[scores.length - 1] : null,
      reports: scores.length,
      activeDays: activeDays.size,
      activeDaysInRange: days.filter((day) => activeDays.has(day)).length,
      totalLogins: activity.reduce((sum, entry) => sum + entry.logins, 0),
      loginDays: loginDays.length,
      lastSeenAt: lastActivity?.lastSeenAt ?? null,
      lastLoginDay: loginDays.length ? loginDays[loginDays.length - 1].day : null,
      currentStreak: streak,
    },
    daily: [...daily.values()].map((day) => ({ ...day, minutes: Math.round(day.minutes * 10) / 10 })),
    scoreHistory: reports.map((report) => ({ interviewId: String(report.interviewId), score: report.overallScore, at: report.createdAt })),
    topics: [...topicTotals.entries()]
      .map(([topic, entry]) => ({ topic, average: Math.round(entry.total / entry.count), count: entry.count }))
      .sort((a, b) => a.average - b.average),
    sessions,
    loginHistory: [...activity].reverse().slice(0, 60).map((entry) => ({ day: entry.day, logins: entry.logins, visits: entry.visits, firstSeenAt: entry.firstSeenAt, lastSeenAt: entry.lastSeenAt })),
  });
});

// ─── Interviewer avatar fleet ────────────────────────────────────────────────
adminInsightsRouter.get("/avatars", async (_req, res) => {
  res.json({ fleet: await getAvatarFleet() });
});

adminInsightsRouter.put("/avatars", async (req, res) => {
  const parsed = avatarFleetSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid fleet settings" }); return; }
  try { res.json({ fleet: await saveAvatarFleet(parsed.data) }); }
  catch (error) { res.status(400).json({ error: error instanceof Error ? error.message : "Could not save" }); }
});
