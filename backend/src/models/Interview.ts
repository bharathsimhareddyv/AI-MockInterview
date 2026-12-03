/**
 * @file backend/src/models/Interview.ts
 * Interview session document.
 */

import mongoose, { Document, Model, Schema } from "mongoose";

export type InterviewMode = "interview" | "mentor_class" | "mixed" | "communication";
export type InterviewDifficulty = "beginner" | "intermediate" | "advanced";
export type InterviewStatus =
  | "scheduled"
  | "live"
  | "completed"
  | "abandoned";

export interface ITimeSplit {
  techName: string;
  minutes: number;
}

export interface IInterview extends Document {
  userId: mongoose.Types.ObjectId;
  mode: InterviewMode;
  difficulty: InterviewDifficulty;
  durationMin: number;
  timeSplit: ITimeSplit[];
  /** Gemini planner JSON output stored as Mixed */
  plan?: unknown;
  status: InterviewStatus;
  /** Gemini Live resumption handle for session recovery */
  geminiResumptionHandle?: string;
  /** Rolling summary kept on server as context-window fallback */
  rollingSummary?: string;
  recordingConsent: boolean;
  recordingPublicId?: string;
  startedAt?: Date;
  endedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const TimeSplitSchema = new Schema<ITimeSplit>(
  {
    techName: { type: String, required: true },
    minutes: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const InterviewSchema = new Schema<IInterview>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    mode: {
      type: String,
      enum: ["interview", "mentor_class", "mixed", "communication"],
      required: true,
    },
    difficulty: {
      type: String,
      enum: ["beginner", "intermediate", "advanced"],
      required: true,
    },
    durationMin: { type: Number, required: true, min: 10, max: 120 },
    timeSplit: { type: [TimeSplitSchema], default: [] },
    plan: { type: Schema.Types.Mixed },
    status: {
      type: String,
      enum: ["scheduled", "live", "completed", "abandoned"],
      default: "scheduled",
    },
    geminiResumptionHandle: { type: String },
    rollingSummary: { type: String },
    recordingConsent: { type: Boolean, default: false },
    recordingPublicId: { type: String },
    startedAt: { type: Date },
    endedAt: { type: Date },
  },
  { timestamps: true }
);

// (userId, createdAt desc) for dashboard listing
InterviewSchema.index({ userId: 1, createdAt: -1 });

export const Interview: Model<IInterview> =
  mongoose.models.Interview ??
  mongoose.model<IInterview>("Interview", InterviewSchema);
