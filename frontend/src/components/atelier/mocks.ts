/**
 * Deterministic sample data for /preview only (never used by real pages).
 * Names and numbers are fictional.
 */
import type { AdminOverview, AdminReport, AdminStudent, AvatarFleet, DashboardData, InterviewReport, StudentAnalytics } from "@/lib/api";

function seeded(seed: number) {
  let value = seed * 7919 + 104729;
  return () => { value = (value * 16807) % 2147483647; return (value - 1) / 2147483646; };
}

function days(count: number) {
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(Date.now() - i * 86_400_000);
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
  }
  return out;
}

const iso = (daysAgo: number, hour = 10) => { const d = new Date(Date.now() - daysAgo * 86_400_000); d.setHours(hour, 12, 0, 0); return d.toISOString(); };

export const mockDashboard: DashboardData = {
  user: {
    name: "Priya Sharma", email: "priya@example.com", monthlyMinutesUsed: 142, monthlyMinutesQuota: 300,
    technologies: [], targetRole: "Backend Developer", experienceLevel: "fresher", preferredInterviewer: "panel",
  },
  recentInterviews: [
    { _id: "s1", mode: "interview", difficulty: "medium", durationMin: 20, status: "completed", createdAt: iso(0, 9), score: 78, timeSplit: [{ techName: "Java", minutes: 12 }, { techName: "SQL", minutes: 8 }] },
    { _id: "s2", mode: "communication", difficulty: "easy", durationMin: 10, status: "completed", createdAt: iso(1, 18), score: 71 },
    { _id: "s3", mode: "interview", difficulty: "medium", durationMin: 30, status: "completed", createdAt: iso(3, 11), score: 64, timeSplit: [{ techName: "Spring Boot", minutes: 30 }] },
    { _id: "s4", mode: "mentor_class", difficulty: "easy", durationMin: 15, status: "scheduled", createdAt: iso(4, 16), score: null, timeSplit: [{ techName: "DBMS", minutes: 15 }] },
    { _id: "s5", mode: "mixed", difficulty: "hard", durationMin: 25, status: "completed", createdAt: iso(6, 20), score: 49, timeSplit: [{ techName: "DSA", minutes: 25 }] },
  ],
  techProgress: [
    { _id: "t1", techName: "Java", avgScore: 76, sessions: 6, weakTopics: ["Collections"], lastPracticedAt: iso(0) },
    { _id: "t2", techName: "SQL", avgScore: 68, sessions: 4, weakTopics: ["Window functions", "Indexing"], lastPracticedAt: iso(0) },
    { _id: "t3", techName: "DSA", avgScore: 52, sessions: 3, weakTopics: ["Dynamic programming", "Graphs", "Heaps"], lastPracticedAt: iso(6) },
    { _id: "t4", techName: "Spring Boot", avgScore: 61, sessions: 2, weakTopics: ["Transactions"], lastPracticedAt: iso(3) },
  ],
  stats: { completedSessions: 14, scoredSessions: 12, readinessScore: 72, readinessDelta: 4 },
};

export const mockReport: InterviewReport = {
  _id: "r1", interviewId: "s1", overallScore: 78,
  report: {
    overall_score: 78, communication: 74, problem_solving: 81, recommendation: "Ready for service-company rounds; polish system-design depth before product companies.",
    summary: "Clear explanations of OOP and collections. Joins were correct but you hesitated on indexing trade-offs. Answers were well structured with good examples.",
    topic_scores: [{ topic: "Java OOP", score: 8.5, comments: "" }, { topic: "Collections", score: 7, comments: "" }, { topic: "SQL joins", score: 8, comments: "" }, { topic: "Indexing", score: 5.5, comments: "" }],
    strengths: ["Structured answers (situation → approach → result)", "Correct complexity analysis", "Good real-project examples"],
    weaknesses: ["Indexing trade-offs", "Long pauses before coding questions"],
    mistakes_to_fix: [], study_plan: [{ topic: "B-tree indexes & covering indexes", resources: [], days: 2 }, { topic: "HashMap internals", resources: [], days: 1 }],
  },
};

const NAMES = ["Priya Sharma", "Rahul Verma", "Ananya Iyer", "Karthik Reddy", "Sneha Patil", "Arjun Nair", "Divya Menon", "Vikram Singh", "Meera Joshi", "Rohit Gupta"];
const COLLEGES = ["JNTU Hyderabad", "VIT Vellore", "Anna University", "Osmania University", "PES University"];
const ROLES = ["Backend Developer", "Software Engineer", "Data Analyst", "Frontend Developer", "Java Developer"];

export const mockStudents: AdminStudent[] = NAMES.map((name, index) => {
  const rand = seeded(index + 7);
  const sessions = Math.floor(rand() * 18);
  return {
    _id: `stu${index}`, name, email: `${name.split(" ")[0].toLowerCase()}@example.com`, college: COLLEGES[index % COLLEGES.length], targetRole: ROLES[index % ROLES.length],
    monthlyMinutesUsed: Math.floor(rand() * 280), monthlyMinutesQuota: 300, sessionCount: sessions, reportCount: Math.max(0, sessions - 2),
    averageScore: sessions > 2 ? Math.round(45 + rand() * 45) : null, practiceMinutes: Math.round(sessions * (12 + rand() * 14)),
    lastSeenAt: new Date(Date.now() - rand() * 9 * 86_400_000).toISOString(), activeDays30: Math.floor(rand() * 22), totalLogins: Math.floor(rand() * 60), sessions: [],
  };
});

const overviewDays = days(14);
export const mockOverview: AdminOverview = {
  generatedAt: new Date().toISOString(),
  kpis: { students: 248, activeToday: 37, activeUsers7d: 121, liveSessions: 3, sessionsToday: 42, averageScore30d: 66, reports30d: 512, minutesUsedThisMonth: 18_420, minutesQuotaThisMonth: 74_400, mrr: null },
  series: overviewDays.map((day, index) => { const rand = seeded(index + 3); return { day, sessions: Math.round(18 + rand() * 30 + index * 1.2), activeUsers: Math.round(20 + rand() * 25 + index) }; }),
  liveSessions: [
    { _id: "l1", student: "Rahul Verma", mode: "interview", startedAt: iso(0), minutes: 12, durationMin: 20 },
    { _id: "l2", student: "Sneha Patil", mode: "communication", startedAt: iso(0), minutes: 4, durationMin: 10 },
    { _id: "l3", student: "Arjun Nair", mode: "mixed", startedAt: iso(0), minutes: 21, durationMin: 30 },
  ],
  health: { api: "operational", database: "connected", dbPingMs: 3.4, eventLoopLagMs: 1.2, uptimeSec: 273_840, memoryMb: 182, heapUsedMb: 96, node: "v22.11.0", aiProvider: "Google Gemini", timezone: "Asia/Kolkata" },
};

export const mockReports: AdminReport[] = mockStudents.slice(0, 8).map((student, index) => ({
  _id: `rep${index}`, studentName: student.name, studentEmail: student.email, mode: ["interview", "communication", "mixed"][index % 3], technology: ["Java", "SQL", "Communication", "DSA"][index % 4],
  difficulty: "medium", overallScore: 48 + ((index * 7) % 45), communicationScore: 60 + (index % 30), problemSolvingScore: 55 + ((index * 3) % 35), recommendation: "", createdAt: iso(index),
}));

export const mockTechnologies = [
  { _id: "tech1", name: "Java", category: "programming", status: "active" },
  { _id: "tech2", name: "SQL", category: "database", status: "active" },
  { _id: "tech3", name: "Rust", category: "programming", status: "pending" },
  { _id: "tech4", name: "Quantitative aptitude", category: "aptitude", status: "active" },
  { _id: "tech5", name: "Kafka", category: "other", status: "pending" },
];

export const mockFleet: AvatarFleet = { personas: { male: { enabled: true }, female: { enabled: true }, panel: { enabled: true } }, defaultPersona: "panel", speechRate: 1 };

export function mockAnalytics(range: number): StudentAnalytics {
  const rand = seeded(42);
  const list = days(range);
  const daily = list.map((day, index) => {
    const active = rand() > 0.38 || index === list.length - 1;
    const sessions = active ? Math.floor(rand() * 3) : 0;
    return { day, minutes: Math.round(sessions * (8 + rand() * 18) * 10) / 10, sessions, logins: active ? 1 + Math.floor(rand() * 2) : 0, visits: active ? Math.floor(rand() * 5) : 0 };
  });
  const sessions = daily.flatMap((d, index) => Array.from({ length: d.sessions }, (_, n) => ({
    _id: `ms${index}-${n}`, mode: ["interview", "communication", "mixed"][(index + n) % 3], difficulty: "medium", status: "completed", topics: [["Java", "SQL"], ["Communication"], ["DSA"]][(index + n) % 3],
    scheduledMin: 20, minutes: Math.round((d.minutes / d.sessions) * 10) / 10, day: d.day, startedAt: `${d.day}T${String(9 + n * 4).padStart(2, "0")}:15:00`, createdAt: `${d.day}T09:00:00`,
    score: Math.round(50 + index * (35 / range) + rand() * 12), communication: 70, problemSolving: 66, recommendation: "Keep practising system design",
  }))).reverse();
  return {
    student: { _id: "stu0", name: "Priya Sharma", email: "priya@example.com", phone: "+91 98xxxxxx21", college: "JNTU Hyderabad", createdAt: iso(70), monthlyMinutesUsed: 142, monthlyMinutesQuota: 300, technologies: [{ name: "Java", selfLevel: "intermediate" }, { name: "SQL", selfLevel: "beginner" }, { name: "DSA", selfLevel: "beginner" }], targetRole: "Backend Developer", experienceLevel: "fresher", preferredInterviewer: "panel", onboardedAt: iso(70) },
    range,
    totals: {
      sessions: sessions.length, completedSessions: sessions.length, totalMinutes: Math.round(daily.reduce((s, d) => s + d.minutes, 0) * 1.4), minutesInRange: Math.round(daily.reduce((s, d) => s + d.minutes, 0)),
      averageScore: 68, bestScore: 86, lastScore: sessions[0]?.score ?? null, reports: sessions.length, activeDays: 41, activeDaysInRange: daily.filter((d) => d.logins).length,
      totalLogins: daily.reduce((s, d) => s + d.logins, 0) + 14, loginDays: daily.filter((d) => d.logins).length, lastSeenAt: new Date(Date.now() - 40 * 60_000).toISOString(), lastLoginDay: list[list.length - 1], currentStreak: 4,
    },
    daily,
    scoreHistory: [...sessions].reverse().map((s) => ({ interviewId: s._id, score: s.score, at: s.startedAt })),
    topics: [{ topic: "Dynamic programming", average: 4, count: 3 }, { topic: "Indexing", average: 5, count: 4 }, { topic: "Collections", average: 7, count: 6 }, { topic: "OOP", average: 8, count: 7 }, { topic: "Joins", average: 8, count: 5 }],
    sessions,
    loginHistory: daily.filter((d) => d.logins).reverse().map((d) => ({ day: d.day, logins: d.logins, visits: d.visits, firstSeenAt: `${d.day}T08:4${d.logins}:00`, lastSeenAt: `${d.day}T2${d.visits % 3}:1${d.logins}:00` })),
  };
}
