/**
 * @file backend/src/services/interviewService.ts
 * Business-logic layer for Interview sessions and related data.
 * Never call Mongoose directly from routes — go through here.
 */

import mongoose from "mongoose";
import {
  Interview,
  Transcript,
  Report,
  TechProgress,
  Asset,
  User,
  RefreshToken,
  MaterialChunk,
  IInterview,
  ITranscript,
  IHistoryEntry,
} from "../models";
import { sanitize } from "../lib/sanitize";
import { env } from "../lib/env";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface CreateInterviewInput {
  userId: string;
  mode: IInterview["mode"];
  difficulty: IInterview["difficulty"];
  durationMin: number;
  timeSplit: IInterview["timeSplit"];
  recordingConsent?: boolean;
}

export interface TranscriptTurn {
  seq: number;
  speaker: ITranscript["speaker"];
  text: string;
  at?: Date;
}

export interface TopicScore {
  topic: string;
  score: number; // 0-10
  comments: string;
}

export interface SaveReportInput {
  interviewId: string;
  userId: string;
  overallScore: number;
  report: unknown;
  topicScores: TopicScore[];
}

// ─── createInterview ─────────────────────────────────────────────────────────

/**
 * Creates a new Interview document (status = "scheduled").
 * Verifies the user exists and has remaining quota.
 */
export async function createInterview(
  input: CreateInterviewInput
): Promise<IInterview> {
  const safeInput = sanitize({ ...input });

  const user = await User.findById(safeInput.userId);
  if (!user) throw new Error("User not found");

  const remaining =
    user.monthlyMinutesQuota - user.monthlyMinutesUsed;
  if (remaining < safeInput.durationMin) {
    throw new Error(
      `Monthly quota exceeded. Remaining: ${remaining} min, Requested: ${safeInput.durationMin} min`
    );
  }

  const interview = await Interview.create({
    userId: safeInput.userId,
    mode: safeInput.mode,
    difficulty: safeInput.difficulty,
    durationMin: safeInput.durationMin,
    timeSplit: safeInput.timeSplit,
    recordingConsent: safeInput.recordingConsent ?? false,
    status: "scheduled",
  });

  return interview;
}

// ─── appendTranscript ────────────────────────────────────────────────────────

/**
 * Bulk-inserts transcript turns. Ignores duplicate seq numbers (idempotent flush).
 */
export async function appendTranscript(
  interviewId: string,
  turns: TranscriptTurn[]
): Promise<void> {
  if (!turns.length) return;

  const docs = turns.map((t) => ({
    interviewId: new mongoose.Types.ObjectId(interviewId),
    seq: t.seq,
    speaker: t.speaker,
    text: t.text,
    at: t.at ?? new Date(),
    expiresAt: new Date(Date.now() + env.TRANSCRIPT_RETENTION_DAYS * 86_400_000),
  }));

  // ordered: false → continue on duplicate key errors (safe re-flush)
  await Transcript.insertMany(docs, { ordered: false }).catch((err) => {
    // 11000 = duplicate key — expected during re-flush, ignore
    if (err?.code !== 11000 && err?.writeErrors?.[0]?.code !== 11000) {
      throw err;
    }
  });
}

// ─── saveReport ──────────────────────────────────────────────────────────────

/**
 * Saves the evaluation report and marks the interview as completed.
 */
export async function saveReport(input: SaveReportInput): Promise<void> {
  const { interviewId, userId, overallScore, report } = input;

  await Promise.all([
    Report.findOneAndUpdate(
      { interviewId },
      { interviewId, userId, overallScore, report },
      { upsert: true, new: true }
    ),
    // Keep the real end time if one was recorded, so re-evaluating a report
    // does not change "minutes used".
    Interview.updateOne({ _id: interviewId }, [
      { $set: { status: "completed", endedAt: { $ifNull: ["$endedAt", "$$NOW"] } } },
    ]),
  ]);
}

// ─── updateTechProgress ──────────────────────────────────────────────────────

/**
 * Weighted rolling average: 70% history + 30% new score.
 * Caps history at 50. Merges weak topics (keep top 5 unique).
 */
export async function updateTechProgress(
  userId: string,
  techName: string,
  newScore: number, // 0-100
  newWeakTopics: string[] = []
): Promise<void> {
  const existing = await TechProgress.findOne({ userId, techName });

  const histEntry: IHistoryEntry = { score: newScore, at: new Date() };

  if (!existing) {
    await TechProgress.create({
      userId,
      techName,
      avgScore: newScore,
      sessions: 1,
      weakTopics: newWeakTopics.slice(0, 5),
      lastPracticedAt: new Date(),
      history: [histEntry],
    });
    return;
  }

  const weightedAvg =
    existing.sessions > 0
      ? existing.avgScore * 0.7 + newScore * 0.3
      : newScore;

  // Merge and deduplicate weak topics (keep top 5)
  const mergedWeakTopics = Array.from(
    new Set([...newWeakTopics, ...existing.weakTopics])
  ).slice(0, 5);

  // Cap history at 50 entries
  const updatedHistory = [...existing.history, histEntry].slice(-50);

  await TechProgress.findByIdAndUpdate(existing._id, {
    avgScore: Math.round(weightedAvg * 10) / 10,
    sessions: existing.sessions + 1,
    weakTopics: mergedWeakTopics,
    lastPracticedAt: new Date(),
    history: updatedHistory,
  });
}

// ─── getDashboardData ────────────────────────────────────────────────────────

export interface DashboardData {
  user: {
    name: string;
    email: string;
    monthlyMinutesUsed: number;
    monthlyMinutesQuota: number;
    technologies: unknown[];
  };
  recentInterviews: unknown[];
  techProgress: unknown[];
}

export async function getDashboardData(
  userId: string
): Promise<DashboardData> {
  const [user, recentInterviews, techProgress] = await Promise.all([
    User.findById(userId).select(
      "name email monthlyMinutesUsed monthlyMinutesQuota technologies"
    ),
    Interview.find({ userId })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
    TechProgress.find({ userId }).sort({ lastPracticedAt: -1 }).lean(),
  ]);

  if (!user) throw new Error("User not found");

  return {
    user: {
      name: user.name,
      email: user.email,
      monthlyMinutesUsed: user.monthlyMinutesUsed,
      monthlyMinutesQuota: user.monthlyMinutesQuota,
      technologies: user.technologies,
    },
    recentInterviews,
    techProgress,
  };
}

// ─── deleteAccount ───────────────────────────────────────────────────────────

/**
 * Cascade-deletes all user data from MongoDB.
 * Cloudinary cleanup is handled separately by the upload service.
 */
export async function deleteAccount(userId: string): Promise<void> {
  const oid = new mongoose.Types.ObjectId(userId);

  // Collect all interview IDs for the user
  const interviews = await Interview.find({ userId: oid }).select("_id").lean();
  const interviewIds = interviews.map((i) => i._id);

  await Promise.all([
    // Delete all cascaded docs
    Transcript.deleteMany({ interviewId: { $in: interviewIds } }),
    Report.deleteMany({ interviewId: { $in: interviewIds } }),
    Interview.deleteMany({ userId: oid }),
    TechProgress.deleteMany({ userId: oid }),
    Asset.deleteMany({ ownerId: oid }),
    RefreshToken.deleteMany({ userId: oid }),
    // Delete the user document last
    User.findByIdAndDelete(oid),
  ]);
}

// ─── buildTechProgressSummary ────────────────────────────────────────────────

/**
 * Builds the human-readable progress string injected into Bharath's prompt.
 * Example: "Java: 72/100 improving, SQL: 55/100 weak: joins, indexing"
 */
export async function buildTechProgressSummary(
  userId: string,
  techNames: string[]
): Promise<string> {
  const progresses = await TechProgress.find({
    userId,
    techName: { $in: techNames },
  }).lean();

  if (!progresses.length) return "No prior sessions for these topics.";

  return progresses
    .map((p) => {
      const trend =
        p.history.length >= 2
          ? p.history[p.history.length - 1].score >
            p.history[p.history.length - 2].score
            ? "improving"
            : "declining"
          : "new";
      const weak =
        p.weakTopics.length > 0
          ? ` weak: ${p.weakTopics.slice(0, 3).join(", ")}`
          : "";
      return `${p.techName}: ${Math.round(p.avgScore)}/100 ${trend}${weak}`;
    })
    .join("; ");
}
