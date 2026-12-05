/**
 * @file backend/src/models/UserActivity.ts
 * One document per user per calendar day (APP_TIMEZONE). Powers the admin
 * student analytics: login days, login counts, visits and last-seen time.
 */
import mongoose, { Document, Model, Schema } from "mongoose";

export interface IUserActivity extends Document {
  userId: mongoose.Types.ObjectId;
  /** Calendar day in APP_TIMEZONE, "YYYY-MM-DD". */
  day: string;
  /** Explicit sign-ins (password, Google, registration). */
  logins: number;
  /** Returning visits restored from the refresh cookie. */
  visits: number;
  firstSeenAt: Date;
  lastSeenAt: Date;
}

const UserActivitySchema = new Schema<IUserActivity>({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  day: { type: String, required: true },
  logins: { type: Number, default: 0 },
  visits: { type: Number, default: 0 },
  firstSeenAt: { type: Date, required: true },
  lastSeenAt: { type: Date, required: true },
});
UserActivitySchema.index({ userId: 1, day: 1 }, { unique: true });
UserActivitySchema.index({ day: 1 });

export const UserActivity: Model<IUserActivity> =
  mongoose.models.UserActivity ?? mongoose.model<IUserActivity>("UserActivity", UserActivitySchema);
