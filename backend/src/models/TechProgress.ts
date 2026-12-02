/**
 * @file backend/src/models/TechProgress.ts
 * Per-user, per-technology progress tracker.
 * history[] is capped at 50 entries (oldest dropped when full).
 */

import mongoose, { Document, Model, Schema } from "mongoose";

export interface IHistoryEntry {
  score: number;
  at: Date;
}

export interface ITechProgress extends Document {
  userId: mongoose.Types.ObjectId;
  techName: string;
  avgScore: number;      // 0-100, weighted rolling average
  sessions: number;
  weakTopics: string[];  // top 5
  lastPracticedAt: Date;
  history: IHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const HistoryEntrySchema = new Schema<IHistoryEntry>(
  {
    score: { type: Number, required: true, min: 0, max: 100 },
    at: { type: Date, default: () => new Date() },
  },
  { _id: false }
);

const TechProgressSchema = new Schema<ITechProgress>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    techName: { type: String, required: true, trim: true },
    avgScore: { type: Number, default: 0, min: 0, max: 100 },
    sessions: { type: Number, default: 0, min: 0 },
    weakTopics: { type: [String], default: [] },
    lastPracticedAt: { type: Date, default: () => new Date() },
    history: { type: [HistoryEntrySchema], default: [] },
  },
  { timestamps: true }
);

// Unique per (user, technology)
TechProgressSchema.index({ userId: 1, techName: 1 }, { unique: true });

export const TechProgress: Model<ITechProgress> =
  mongoose.models.TechProgress ??
  mongoose.model<ITechProgress>("TechProgress", TechProgressSchema);
