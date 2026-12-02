/**
 * @file backend/src/models/Technology.ts
 * Global technology catalogue (managed by admins, requested by students).
 */

import mongoose, { Document, Model, Schema } from "mongoose";

export type TechCategory =
  | "programming"
  | "aptitude"
  | "database"
  | "soft-skill"
  | "other";

export type TechStatus = "active" | "pending";

export interface ITechnology extends Document {
  name: string;
  category: TechCategory;
  status: TechStatus;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const TechnologySchema = new Schema<ITechnology>(
  {
    name: { type: String, required: true, unique: true, trim: true },
    category: {
      type: String,
      enum: ["programming", "aptitude", "database", "soft-skill", "other"],
      default: "other",
    },
    status: { type: String, enum: ["active", "pending"], default: "active" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export const Technology: Model<ITechnology> =
  mongoose.models.Technology ??
  mongoose.model<ITechnology>("Technology", TechnologySchema);
