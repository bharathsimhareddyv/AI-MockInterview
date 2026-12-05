/**
 * @file backend/src/lib/activity.ts
 * Activity tracking helpers. Recording never blocks or fails a request.
 */
import mongoose from "mongoose";
import { UserActivity } from "../models";
import { env } from "./env";

const dayFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: env.APP_TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" });

/** Calendar day ("YYYY-MM-DD") of a date in APP_TIMEZONE. */
export function dayKey(date: Date = new Date()): string {
  return dayFormatter.format(date);
}

/** The last `count` calendar days ending today, oldest first. */
export function lastDays(count: number, end: Date = new Date()): string[] {
  const days: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) days.push(dayKey(new Date(end.getTime() - i * 86_400_000)));
  return [...new Set(days)];
}

export function recordActivity(userId: string | mongoose.Types.ObjectId, kind: "login" | "visit"): void {
  const now = new Date();
  UserActivity.updateOne(
    { userId, day: dayKey(now) },
    { $inc: { logins: kind === "login" ? 1 : 0, visits: kind === "visit" ? 1 : 0 }, $set: { lastSeenAt: now }, $setOnInsert: { firstSeenAt: now } },
    { upsert: true },
  ).catch((error: unknown) => console.warn("[activity] could not record", error instanceof Error ? error.message : error));
}
