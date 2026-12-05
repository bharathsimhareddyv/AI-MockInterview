import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { authenticate, requireRole } from "../middleware/auth";
import { AppConfig, Asset, Interview, Report, Technology, Transcript, User } from "../models";
import { sanitize } from "../lib/sanitize";
import { extractMaterialChunks } from "../services/materials";
import { getProviderStatusList, getRuntimePrimaryProvider, isProviderConfigured, listProviderModels, loadRuntimeAiSettings, setPrimaryProvider, testProvider, updateProviderConfig } from "../services/aiProvider";
import { PROVIDERS, PROVIDER_IDS } from "../services/aiProviders";
import { VaultError, audit, changeVaultPassword, getAuditLog, getVaultStatus, requireVault, resetVaultPassword, setupVault, unlockVault } from "../services/keyVault";
import { generateSecureToken, hashToken } from "../lib/jwt";
import { resetPasswordTemplate, sendMail } from "../lib/mailer";
import { deleteInterviewCloudinaryAssets } from "../services/cloudinary";
import { env } from "../lib/env";
import { adminInsightsRouter, sessionMinutes } from "./adminInsights";
import { lastDays } from "../lib/activity";
import { UserActivity } from "../models";

export const adminRouter = Router();
adminRouter.use(authenticate, requireRole("admin"));
adminRouter.use(adminInsightsRouter);

adminRouter.get("/technologies", async (_req, res) => {
  res.json({ technologies: await Technology.find().sort({ status: 1, name: 1 }).lean() });
});

adminRouter.patch("/technologies/:id", async (req, res) => {
  const parsed = z.object({ status: z.enum(["active", "pending"]), category: z.enum(["programming", "aptitude", "database", "soft-skill", "other"]).optional() }).safeParse(sanitize(req.body as unknown));
  if (!parsed.success) { res.status(400).json({ errors: parsed.error.flatten().fieldErrors }); return; }
  const tech = await Technology.findByIdAndUpdate(req.params.id, parsed.data, { new: true }).lean();
  if (!tech) { res.status(404).json({ error: "Technology not found" }); return; }
  res.json({ technology: tech });
});

adminRouter.post("/technologies", async (req, res) => {
  const parsed = z.object({ name: z.string().min(1).max(80), category: z.enum(["programming", "aptitude", "database", "soft-skill", "other"]) }).safeParse(sanitize(req.body as unknown));
  if (!parsed.success) { res.status(400).json({ errors: parsed.error.flatten().fieldErrors }); return; }
  try { res.status(201).json({ technology: await Technology.create({ ...parsed.data, status: "active", createdBy: req.user!.sub }) }); }
  catch { res.status(409).json({ error: "Technology already exists" }); }
});

adminRouter.get("/students", async (_req, res) => {
  const users = await User.find({ role: "student" }).select("name email college targetRole experienceLevel monthlyMinutesUsed monthlyMinutesQuota technologies createdAt").sort({ createdAt: -1 }).lean();
  if (!users.length) { res.json({ students: [] }); return; }

  const userIds = users.map((user) => user._id);
  const interviews = await Interview.find({ userId: { $in: userIds } })
    .select("userId mode difficulty durationMin status startedAt endedAt createdAt")
    .sort({ createdAt: -1 })
    .lean();
  const interviewIds = interviews.map((interview) => interview._id);
  const reports = interviewIds.length
    ? await Report.find({ interviewId: { $in: interviewIds } }).select("interviewId overallScore").lean()
    : [];
  const scoreByInterview = new Map(reports.map((report) => [String(report.interviewId), report.overallScore]));
  const days30 = lastDays(30);
  const activity = await UserActivity.aggregate<{ _id: mongoose.Types.ObjectId; lastSeenAt: Date; activeDays30: number; logins: number }>([
    { $match: { userId: { $in: userIds } } },
    { $group: { _id: "$userId", lastSeenAt: { $max: "$lastSeenAt" }, logins: { $sum: "$logins" }, activeDays30: { $sum: { $cond: [{ $in: ["$day", days30] }, 1, 0] } } } },
  ]);
  const activityByStudent = new Map(activity.map((entry) => [String(entry._id), entry]));
  const sessionsByStudent = new Map<string, Array<{
    _id: string;
    mode: string;
    difficulty: string;
    durationMin: number;
    status: string;
    createdAt: Date;
    score: number | null;
    minutes: number;
  }>>();

  for (const interview of interviews) {
    const userId = String(interview.userId);
    const sessions = sessionsByStudent.get(userId) ?? [];
    sessions.push({
      _id: String(interview._id),
      mode: interview.mode,
      difficulty: interview.difficulty,
      durationMin: interview.durationMin,
      status: interview.status,
      createdAt: interview.createdAt,
      score: scoreByInterview.get(String(interview._id)) ?? null,
      minutes: Math.round(sessionMinutes(interview)),
    });
    sessionsByStudent.set(userId, sessions);
  }

  res.json({
    students: users.map((user) => {
      const sessions = sessionsByStudent.get(String(user._id)) ?? [];
      const scores = sessions.flatMap((session) => session.score === null ? [] : [session.score]);
      return {
        ...user,
        sessions,
        sessionCount: sessions.length,
        reportCount: scores.length,
        averageScore: scores.length ? scores.reduce((sum, score) => sum + score, 0) / scores.length : null,
        practiceMinutes: sessions.reduce((sum, session) => sum + session.minutes, 0),
        lastSeenAt: activityByStudent.get(String(user._id))?.lastSeenAt ?? null,
        activeDays30: activityByStudent.get(String(user._id))?.activeDays30 ?? 0,
        totalLogins: activityByStudent.get(String(user._id))?.logins ?? 0,
      };
    }),
  });
});

adminRouter.post("/students/:id/password-reset", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) { res.status(404).json({ error: "Student not found" }); return; }
  const student = await User.findOne({ _id: req.params.id, role: "student" }).select("name email").lean();
  if (!student) { res.status(404).json({ error: "Student not found" }); return; }

  const resetToken = generateSecureToken();
  await mongoose.connection.collection("users").updateOne(
    { _id: student._id },
    { $set: { passwordResetToken: hashToken(resetToken), passwordResetExpires: new Date(Date.now() + 3_600_000) } }
  );
  const resetLink = `${env.WEB_ORIGIN}/auth/reset?token=${resetToken}&email=${encodeURIComponent(student.email)}`;
  await sendMail({ to: student.email, subject: "Reset your AI Interview password", html: resetPasswordTemplate(student.name, resetLink) });
  res.json({ message: `Password reset link sent to ${student.email}` });
});

adminRouter.delete("/students/:studentId/interviews/:interviewId", async (req, res) => {
  const { studentId, interviewId } = req.params;
  if (!mongoose.isValidObjectId(studentId) || !mongoose.isValidObjectId(interviewId)) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  const interview = await Interview.findOne({ _id: interviewId, userId: studentId }).select("_id status").lean();
  if (!interview) { res.status(404).json({ error: "Session not found" }); return; }
  if (interview.status === "live") {
    res.status(409).json({ error: "End the live session before removing it" });
    return;
  }

  await deleteInterviewCloudinaryAssets(studentId, interviewId);
  await Promise.all([
    Transcript.deleteMany({ interviewId }),
    Report.deleteMany({ interviewId }),
    Interview.deleteOne({ _id: interviewId, userId: studentId }),
  ]);
  res.json({ message: "Session removed" });
});

type AdminReportRow = {
  _id: string;
  studentName: string;
  studentEmail: string;
  mode: string;
  technology: string;
  difficulty: string;
  overallScore: number;
  communicationScore: number | "";
  problemSolvingScore: number | "";
  recommendation: string;
  createdAt: string;
  pdfUrl?: string;
};

async function findAdminReports(filter: { technology?: string; mode?: string }): Promise<AdminReportRow[]> {
  const reports = await Report.find()
    .populate("userId", "name email")
    .populate("interviewId", "mode difficulty timeSplit createdAt")
    .sort({ createdAt: -1 })
    .lean();

  return reports.flatMap((report) => {
    const student = report.userId as unknown as { name?: string; email?: string };
    const interview = report.interviewId as unknown as { mode?: string; difficulty?: string; timeSplit?: Array<{ techName: string }> };
    const details = (report.report ?? {}) as { communication?: number; problem_solving?: number; recommendation?: string; topic_scores?: Array<{ topic?: string }> };
    const topics = interview.timeSplit?.map((item) => item.techName).filter(Boolean) ?? details.topic_scores?.map((item) => item.topic ?? "").filter(Boolean) ?? [];
    const technology = topics.join(", ") || (interview.mode === "communication" ? "Communication" : "General");
    const matchesTechnology = !filter.technology || filter.technology === "all"
      || (filter.technology === "communication" && interview.mode === "communication")
      || topics.some((topic) => topic.toLowerCase() === filter.technology?.toLowerCase());
    const matchesMode = !filter.mode || filter.mode === "all" || interview.mode === filter.mode;
    if (!matchesTechnology || !matchesMode) return [];
    return [{
      _id: String(report._id),
      studentName: student.name ?? "Unknown",
      studentEmail: student.email ?? "",
      mode: interview.mode ?? "unknown",
      technology,
      difficulty: interview.difficulty ?? "",
      overallScore: report.overallScore,
      communicationScore: details.communication ?? "",
      problemSolvingScore: details.problem_solving ?? "",
      recommendation: details.recommendation ?? "",
      createdAt: new Date(report.createdAt).toISOString(),
      pdfUrl: report.pdfPublicId ? `/api/reports/${report._id}/pdf` : undefined,
    }];
  });
}

adminRouter.get("/reports", async (req, res) => {
  const parsed = z.object({ technology: z.string().max(100).optional(), mode: z.string().max(40).optional() }).safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ error: "Invalid report filters" }); return; }
  res.json({ reports: await findAdminReports(parsed.data) });
});

function excelEscape(value: unknown): string {
  return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

adminRouter.get("/reports/export", async (req, res) => {
  const parsed = z.object({ technology: z.string().max(100).optional(), mode: z.string().max(40).optional() }).safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ error: "Invalid report filters" }); return; }
  const reports = await findAdminReports(parsed.data);
  const headers = ["Student", "Email", "Mode", "Technology", "Difficulty", "Overall Score", "Communication", "Problem Solving", "Recommendation", "Created At"];
  const fields: Array<keyof AdminReportRow> = ["studentName", "studentEmail", "mode", "technology", "difficulty", "overallScore", "communicationScore", "problemSolvingScore", "recommendation", "createdAt"];
  const rows = reports.map((report) => `<tr>${fields.map((field) => `<td>${excelEscape(report[field])}</td>`).join("")}</tr>`).join("");
  const html = `<html><head><meta charset="UTF-8"></head><body><table><thead><tr>${headers.map((header) => `<th>${excelEscape(header)}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></body></html>`;
  res.setHeader("Content-Type", "application/vnd.ms-excel; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="student-reports-${new Date().toISOString().slice(0, 10)}.xls"`);
  res.send(html);
});

// ───────────────────────── AI providers + key vault ─────────────────────────
const providerIdSchema = z.enum(PROVIDER_IDS);
const vaultPasswordSchema = z.string().min(1).max(128);
const adminEmail = (req: { user?: { email?: string } }) => req.user?.email ?? "admin";

function vaultErrorResponse(res: { status: (code: number) => { json: (body: unknown) => void } }, error: unknown) {
  if (error instanceof VaultError) { res.status(error.status).json({ error: error.message }); return; }
  console.error("[AI vault]", error);
  res.status(500).json({ error: "Could not complete the key password request" });
}

/** Status only — no secrets. Visible without the key password. */
adminRouter.get("/ai/providers", async (_req, res) => {
  await loadRuntimeAiSettings();
  res.json({
    primary: getRuntimePrimaryProvider(),
    providers: getProviderStatusList(),
    vault: await getVaultStatus(),
    audit: (await getAuditLog()).slice(0, 15),
  });
});

adminRouter.post("/ai/vault/setup", async (req, res) => {
  const parsed = z.object({ password: vaultPasswordSchema }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Enter a key password" }); return; }
  try { res.json(await setupVault(req.user!.sub, adminEmail(req), parsed.data.password)); }
  catch (error) { vaultErrorResponse(res, error); }
});

adminRouter.post("/ai/vault/unlock", async (req, res) => {
  const parsed = z.object({ password: vaultPasswordSchema }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Enter your key password" }); return; }
  try { res.json(await unlockVault(req.user!.sub, adminEmail(req), parsed.data.password)); }
  catch (error) { vaultErrorResponse(res, error); }
});

adminRouter.post("/ai/vault/change", async (req, res) => {
  const parsed = z.object({ currentPassword: vaultPasswordSchema, newPassword: vaultPasswordSchema }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Enter the current and new key passwords" }); return; }
  try { res.json(await changeVaultPassword(req.user!.sub, adminEmail(req), parsed.data.currentPassword, parsed.data.newPassword)); }
  catch (error) { vaultErrorResponse(res, error); }
});

adminRouter.post("/ai/vault/reset", async (req, res) => {
  const parsed = z.object({ accountPassword: vaultPasswordSchema, newPassword: vaultPasswordSchema }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Enter your login password and a new key password" }); return; }
  try { res.json(await resetVaultPassword(req.user!.sub, adminEmail(req), parsed.data.accountPassword, parsed.data.newPassword)); }
  catch (error) { vaultErrorResponse(res, error); }
});

const providerSettingsSchema = z.object({
  apiKey: z.string().max(500).optional(),
  model: z.string().max(200).optional(),
  liveModel: z.string().max(200).optional(),
  baseUrl: z.string().max(300).optional().refine((value) => !value || /^https:\/\/[^\s]+$/i.test(value), "Base URL must start with https://"),
  accountId: z.string().max(100).optional().refine((value) => !value || /^[a-f0-9]{16,64}$/i.test(value.trim()), "Cloudflare account ID looks invalid"),
});

/** Test settings (typed-in or saved) without storing anything. */
adminRouter.post("/ai/providers/:id/test", requireVault, async (req, res) => {
  const id = providerIdSchema.safeParse(req.params.id);
  const body = providerSettingsSchema.safeParse(req.body ?? {});
  if (!id.success || !body.success) { res.status(400).json({ error: body.success ? "Unknown provider" : body.error.issues[0]?.message }); return; }
  res.json({ result: await testProvider(id.data, body.data) });
});

adminRouter.post("/ai/providers/:id/models", requireVault, async (req, res) => {
  const id = providerIdSchema.safeParse(req.params.id);
  const body = providerSettingsSchema.safeParse(req.body ?? {});
  if (!id.success || !body.success) { res.status(400).json({ error: body.success ? "Unknown provider" : body.error.issues[0]?.message }); return; }
  try { res.json(await listProviderModels(id.data, body.data)); }
  catch (error) { res.status(502).json({ error: error instanceof Error ? error.message.slice(0, 300) : "Could not load models" }); }
});

/** Save settings. Verifies the key with a live call first unless `force` is set. */
adminRouter.put("/ai/providers/:id", requireVault, async (req, res) => {
  const id = providerIdSchema.safeParse(req.params.id);
  const body = providerSettingsSchema.extend({ force: z.boolean().optional() }).safeParse(req.body ?? {});
  if (!id.success || !body.success) { res.status(400).json({ error: body.success ? "Unknown provider" : body.error.issues[0]?.message }); return; }
  const { force, ...settings } = body.data;
  if (!force) {
    const result = await testProvider(id.data, settings);
    if (!result.ok) { res.status(422).json({ error: `Verification failed: ${result.error}`, result }); return; }
  }
  await updateProviderConfig(id.data, settings);
  const changed = [settings.apiKey?.trim() ? "API key" : "", settings.model ? `model ${settings.model}` : "", settings.liveModel ? `live model ${settings.liveModel}` : "", settings.accountId ? "account ID" : "", settings.baseUrl ? "base URL" : ""].filter(Boolean).join(", ");
  await audit(adminEmail(req), `Updated ${PROVIDERS[id.data].label}: ${changed || "settings"}${force ? " (saved without verification)" : ""}`);
  res.json({ providers: getProviderStatusList(), primary: getRuntimePrimaryProvider() });
});

/** Save the provider's custom model list (quick picks). No key verification needed. */
adminRouter.put("/ai/providers/:id/models", requireVault, async (req, res) => {
  const id = providerIdSchema.safeParse(req.params.id);
  const body = z.object({ models: z.array(z.string().trim().min(1).max(200)).max(50) }).safeParse(req.body ?? {});
  if (!id.success || !body.success) { res.status(400).json({ error: "Send up to 50 model ids" }); return; }
  const before = getProviderStatusList().find((item) => item.id === id.data)?.savedModels ?? [];
  await updateProviderConfig(id.data, { models: body.data.models });
  const added = body.data.models.filter((model) => !before.includes(model));
  const removed = before.filter((model) => !body.data.models.includes(model));
  await audit(adminEmail(req), `${PROVIDERS[id.data].label} models: ${[added.length ? `added ${added.join(", ")}` : "", removed.length ? `removed ${removed.join(", ")}` : ""].filter(Boolean).join("; ") || "unchanged"}`);
  res.json({ providers: getProviderStatusList(), primary: getRuntimePrimaryProvider() });
});

adminRouter.delete("/ai/providers/:id/key", requireVault, async (req, res) => {
  const id = providerIdSchema.safeParse(req.params.id);
  if (!id.success) { res.status(400).json({ error: "Unknown provider" }); return; }
  if (getRuntimePrimaryProvider() === id.data) { res.status(409).json({ error: "Switch the active provider before removing its key" }); return; }
  await updateProviderConfig(id.data, { apiKey: null });
  await audit(adminEmail(req), `Removed the ${PROVIDERS[id.data].label} API key`);
  res.json({ providers: getProviderStatusList(), primary: getRuntimePrimaryProvider() });
});

adminRouter.put("/ai/primary", requireVault, async (req, res) => {
  const parsed = z.object({ provider: providerIdSchema }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Unknown provider" }); return; }
  if (!isProviderConfigured(parsed.data.provider)) { res.status(400).json({ error: `${PROVIDERS[parsed.data.provider].label} has no API key yet` }); return; }
  await setPrimaryProvider(parsed.data.provider);
  await audit(adminEmail(req), `Set active provider to ${PROVIDERS[parsed.data.provider].label}`);
  res.json({ primary: parsed.data.provider, providers: getProviderStatusList() });
});

adminRouter.patch("/students/:id/quota", async (req, res) => {
  const parsed = z.object({ monthlyMinutesQuota: z.number().int().min(0).max(10000) }).safeParse(sanitize(req.body as unknown));
  if (!parsed.success) { res.status(400).json({ errors: parsed.error.flatten().fieldErrors }); return; }
  const student = await User.findOneAndUpdate({ _id: req.params.id, role: "student" }, { monthlyMinutesQuota: parsed.data.monthlyMinutesQuota }, { new: true }).select("name email monthlyMinutesUsed monthlyMinutesQuota").lean();
  if (!student) { res.status(404).json({ error: "Student not found" }); return; }
  res.json({ student });
});

adminRouter.get("/assets", async (_req, res) => {
  res.json({ assets: await Asset.find({ kind: "avatar" }).sort({ createdAt: -1 }).lean() });
});

adminRouter.get("/materials", async (_req, res) => {
  res.json({ materials: await Asset.find({ kind: "material" }).sort({ createdAt: -1 }).lean() });
});

adminRouter.post("/materials/:assetId/extract", async (req, res) => {
  const parsed = z.object({ technology: z.string().min(1).max(100) }).safeParse(sanitize(req.body as unknown));
  if (!parsed.success) { res.status(400).json({ errors: parsed.error.flatten().fieldErrors }); return; }
  try { res.json({ chunks: await extractMaterialChunks(req.params.assetId, parsed.data.technology) }); }
  catch (error) { res.status(422).json({ error: error instanceof Error ? error.message : "Could not extract material" }); }
});

adminRouter.put("/config/:key", async (req, res) => {
  const parsed = z.object({ value: z.unknown() }).safeParse(req.body);
  if (!parsed.success || !/^[a-zA-Z0-9_.-]{1,100}$/.test(req.params.key)) { res.status(400).json({ error: "Invalid config" }); return; }
  // AI keys, the active provider and the key password are only writable through
  // the vault-protected /ai/* routes; block this generic path from touching them.
  if (/^ai/i.test(req.params.key)) { res.status(403).json({ error: "AI settings are managed under AI providers and need the key password" }); return; }
  const config = await AppConfig.findOneAndUpdate({ key: req.params.key }, { value: parsed.data.value }, { upsert: true, new: true }).lean();
  res.json({ config });
});

adminRouter.get("/analytics", async (_req, res) => {
  const [interviewsPerDay, averageScores, usage] = await Promise.all([
    Interview.aggregate([{ $match: { status: "completed" } }, { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, count: { $sum: 1 } } }, { $sort: { _id: 1 } }, { $limit: 90 }]),
    Report.aggregate([{ $group: { _id: null, average: { $avg: "$overallScore" }, count: { $sum: 1 } } }]),
    User.aggregate([{ $match: { role: "student" } }, { $group: { _id: null, minutesUsed: { $sum: "$monthlyMinutesUsed" }, quota: { $sum: "$monthlyMinutesQuota" } } }]),
  ]);
  res.json({ interviewsPerDay, averageScores: averageScores[0] ?? { average: 0, count: 0 }, usage: usage[0] ?? { minutesUsed: 0, quota: 0 } });
});
