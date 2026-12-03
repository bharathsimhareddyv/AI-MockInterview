/**
 * @file backend/src/models/Asset.ts
 * Tracks every Cloudinary asset associated with a user.
 */

import mongoose, { Document, Model, Schema } from "mongoose";

export type AssetKind =
  | "profile"
  | "material"
  | "recording"
  | "report"
  | "snapshot"
  | "avatar";

export type AssetResourceType = "image" | "video" | "raw";

export interface IAsset extends Document {
  ownerId: mongoose.Types.ObjectId;
  kind: AssetKind;
  publicId: string;
  url: string;
  resourceType: AssetResourceType;
  bytes: number;
  technology?: string;
  interviewId?: mongoose.Types.ObjectId;
  createdAt: Date;
  expiresAt?: Date;
}

const AssetSchema = new Schema<IAsset>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    kind: {
      type: String,
      enum: ["profile", "material", "recording", "report", "snapshot", "avatar"],
      required: true,
    },
    publicId: { type: String, required: true, unique: true },
    url: { type: String, required: true },
    resourceType: {
      type: String,
      enum: ["image", "video", "raw"],
      required: true,
    },
    bytes: { type: Number, default: 0 },
    technology: { type: String },
    interviewId: { type: Schema.Types.ObjectId, ref: "Interview" },
    expiresAt: { type: Date },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

AssetSchema.index({ ownerId: 1, kind: 1 });
AssetSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, sparse: true });

export const Asset: Model<IAsset> =
  mongoose.models.Asset ?? mongoose.model<IAsset>("Asset", AssetSchema);
