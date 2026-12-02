/**
 * @file backend/src/models/Report.ts
 * Post-interview evaluation report (one per interview).
 */

import mongoose, { Document, Model, Schema } from "mongoose";

export interface IReport extends Document {
  interviewId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  overallScore: number; // 0-100
  /** Full structured JSON from Gemini text evaluation */
  report: unknown;
  pdfUrl?: string;
  pdfPublicId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ReportSchema = new Schema<IReport>(
  {
    interviewId: {
      type: Schema.Types.ObjectId,
      ref: "Interview",
      required: true,
      unique: true,
    },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    overallScore: { type: Number, required: true, min: 0, max: 100 },
    report: { type: Schema.Types.Mixed, required: true },
    pdfUrl: { type: String },
    pdfPublicId: { type: String },
  },
  { timestamps: true }
);

ReportSchema.index({ userId: 1, createdAt: -1 });

export const Report: Model<IReport> =
  mongoose.models.Report ?? mongoose.model<IReport>("Report", ReportSchema);
