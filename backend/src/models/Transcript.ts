/**
 * @file backend/src/models/Transcript.ts
 * One document per spoken turn. Kept separate to allow large sessions
 * without bloating the Interview document.
 */

import mongoose, { Document, Model, Schema } from "mongoose";

export type TranscriptSpeaker = "bharath" | "student";

export interface ITranscript extends Document {
  interviewId: mongoose.Types.ObjectId;
  seq: number;
  speaker: TranscriptSpeaker;
  text: string;
  at: Date;
  expiresAt?: Date;
}

const TranscriptSchema = new Schema<ITranscript>(
  {
    interviewId: {
      type: Schema.Types.ObjectId,
      ref: "Interview",
      required: true,
    },
    seq: { type: Number, required: true },
    speaker: { type: String, enum: ["bharath", "student"], required: true },
    text: { type: String, required: true },
    at: { type: Date, default: () => new Date() },
    expiresAt: { type: Date },
  },
  { timestamps: false }
);

// Compound index for ordered retrieval and flush deduplication
TranscriptSchema.index({ interviewId: 1, seq: 1 }, { unique: true });
TranscriptSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, sparse: true });

export const Transcript: Model<ITranscript> =
  mongoose.models.Transcript ??
  mongoose.model<ITranscript>("Transcript", TranscriptSchema);
