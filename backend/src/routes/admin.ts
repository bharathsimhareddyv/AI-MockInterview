import { Router } from "express";
import { z } from "zod";
import { authenticate, requireRole } from "../middleware/auth";
import { AppConfig, Asset, Interview, Report, Technology, User } from "../models";
import { sanitize } from "../lib/sanitize";
import { extractMaterialChunks } from "../services/materials";
import { getRuntimeAiSettings, getRuntimePrimaryProvider, loadRuntimeAiSettings, setRuntimePrimaryProvider, updateRuntimeAiSettings, type AiProviderName } from "../services/aiProvider";

export const adminRouter = Router();
adminRouter.use(authenticate, requireRole("admin"));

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
  const students = await User.find({ role: "student" }).select("name email monthlyMinutesUsed monthlyMinutesQuota technologies createdAt").sort({ createdAt: -1 }).lean();
  res.json({ students });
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

adminRouter.get("/provider", async (_req, res) => {
  await loadRuntimeAiSettings();
  const saved = await AppConfig.findOne({ key: "aiPrimaryProvider" }).lean();
  const provider = saved?.value === "gemini" || saved?.value === "nvidia" ? saved.value : getRuntimePrimaryProvider();
  const settings = getRuntimeAiSettings();
  const mask = (key: string) => key ? `••••${key.slice(-4)}` : "";
  res.json({
    provider,
    geminiConfigured: Boolean(settings.geminiApiKey),
    nvidiaConfigured: Boolean(settings.nvidiaApiKey),
    geminiKeyHint: mask(settings.geminiApiKey),
    nvidiaKeyHint: mask(settings.nvidiaApiKey),
    geminiTextModel: settings.geminiTextModel,
    geminiLiveModel: settings.geminiLiveModel,
    nvidiaTextModel: settings.nvidiaTextModel,
  });
});

adminRouter.put("/provider", async (req, res) => {
  const parsed = z.object({
    provider: z.enum(["gemini", "nvidia"]).optional(),
    geminiApiKey: z.string().max(500).optional(),
    nvidiaApiKey: z.string().max(500).optional(),
    geminiTextModel: z.string().min(1).max(200).optional(),
    geminiLiveModel: z.string().min(1).max(200).optional(),
    nvidiaTextModel: z.string().min(1).max(200).optional(),
  }).safeParse(sanitize(req.body as unknown));
  if (!parsed.success) { res.status(400).json({ error: "Invalid provider settings" }); return; }
  const current = await loadRuntimeAiSettings();
  const provider = (parsed.data.provider ?? getRuntimePrimaryProvider()) as AiProviderName;
  const nextSettings = await updateRuntimeAiSettings({
    geminiApiKey: parsed.data.geminiApiKey?.trim() || current.geminiApiKey,
    nvidiaApiKey: parsed.data.nvidiaApiKey?.trim() || current.nvidiaApiKey,
    geminiTextModel: parsed.data.geminiTextModel?.trim() || current.geminiTextModel,
    geminiLiveModel: parsed.data.geminiLiveModel?.trim() || current.geminiLiveModel,
    nvidiaTextModel: parsed.data.nvidiaTextModel?.trim() || current.nvidiaTextModel,
  });
  if (provider === "gemini" && !nextSettings.geminiApiKey) { res.status(400).json({ error: "Gemini API key is not configured" }); return; }
  if (provider === "nvidia" && !nextSettings.nvidiaApiKey) { res.status(400).json({ error: "NVIDIA API key is not configured" }); return; }
  await AppConfig.findOneAndUpdate({ key: "aiPrimaryProvider" }, { value: provider }, { upsert: true, new: true });
  setRuntimePrimaryProvider(provider);
  res.json({ provider, geminiConfigured: Boolean(nextSettings.geminiApiKey), nvidiaConfigured: Boolean(nextSettings.nvidiaApiKey) });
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
