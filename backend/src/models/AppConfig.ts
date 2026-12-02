/**
 * @file backend/src/models/AppConfig.ts
 * Key-value store for feature flags and global settings.
 * Examples: avatar photo URL, idle loop URL, feature flags.
 */

import mongoose, { Document, Model, Schema } from "mongoose";

export interface IAppConfig extends Document {
  key: string;
  value: unknown;
  updatedAt: Date;
}

const AppConfigSchema = new Schema<IAppConfig>(
  {
    key: { type: String, required: true, unique: true, trim: true },
    value: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: { createdAt: false, updatedAt: true } }
);

export const AppConfig: Model<IAppConfig> =
  mongoose.models.AppConfig ??
  mongoose.model<IAppConfig>("AppConfig", AppConfigSchema);

// ─── Typed helper: get a config value ────────────────────────────────────────

export async function getConfig<T>(key: string): Promise<T | null> {
  const doc = await AppConfig.findOne({ key }).lean();
  return doc ? (doc.value as T) : null;
}

export async function setConfig(key: string, value: unknown): Promise<void> {
  await AppConfig.findOneAndUpdate(
    { key },
    { value },
    { upsert: true, new: true }
  );
}
