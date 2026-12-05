/**
 * @file backend/src/routes/recovery.ts
 * Admin self-service password recovery (UI: /admin/api/resetpassword).
 *
 * The admin proves identity with their admin email + the answer to a security
 * question. The answer is never stored in code: only a bcrypt hash of the
 * normalised answer lives in ADMIN_RECOVERY_ANSWER_HASH. Normalisation
 * (trim, collapse spaces, lower-case) makes the check case-insensitive, so
 * "Saraswati", "SARASWATI" and "saraswati" are all accepted.
 *
 * Hardening: disabled unless the hash is configured; admin accounts only;
 * one generic error for every failure; per-IP rate limit; per-account lockout
 * after repeated failures; constant-work comparison; all sessions revoked on
 * success; every attempt logged without secrets.
 */
import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";
import { z } from "zod";
import { RefreshToken, User } from "../models";
import { env } from "../lib/env";
import { sanitize } from "../lib/sanitize";
import { audit } from "../services/keyVault";

export const recoveryRouter = Router();

const MAX_FAILURES = 5;
const LOCK_MS = 30 * 60 * 1000;
const GENERIC_ERROR = "Those details don't match an admin account. Check them and try again.";
// Used when the email is unknown so the response time doesn't reveal it.
const DUMMY_HASH = bcrypt.hashSync("not-the-answer", 12);

const failures = new Map<string, { count: number; lockedUntil: number }>();

const recoveryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many attempts. Wait 15 minutes and try again." },
});

export function normaliseAnswer(answer: string): string {
  return answer.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

const ResetSchema = z.object({
  email: z.string().email().toLowerCase().trim(),
  answer: z.string().min(1).max(120),
  newPassword: z.string()
    .min(10, "Use at least 10 characters")
    .max(128)
    .regex(/[A-Za-z]/, "Include at least one letter")
    .regex(/[0-9]/, "Include at least one number"),
  confirmPassword: z.string(),
}).refine((data) => data.newPassword === data.confirmPassword, { message: "Passwords do not match", path: ["confirmPassword"] });

recoveryRouter.get("/admin-question", (_req, res) => {
  res.json({ enabled: Boolean(env.ADMIN_RECOVERY_ANSWER_HASH), question: env.ADMIN_RECOVERY_QUESTION });
});

recoveryRouter.post("/admin-password", recoveryLimiter, async (req: Request, res: Response) => {
  if (!env.ADMIN_RECOVERY_ANSWER_HASH) { res.status(503).json({ error: "Admin recovery is not enabled on this server." }); return; }

  const parsed = ResetSchema.safeParse(sanitize(req.body as unknown));
  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;
    const first = fieldErrors.newPassword?.[0] ?? fieldErrors.confirmPassword?.[0] ?? "Fill in every field";
    res.status(400).json({ error: first, errors: fieldErrors });
    return;
  }
  const { email, answer, newPassword } = parsed.data;

  const lock = failures.get(email);
  if (lock && lock.lockedUntil > Date.now()) {
    res.status(429).json({ error: "Too many wrong answers for this account. Try again in 30 minutes." });
    return;
  }

  const admin = await User.findOne({ email, role: "admin" }).select("_id email").lean();
  const answerOk = await bcrypt.compare(normaliseAnswer(answer), admin ? env.ADMIN_RECOVERY_ANSWER_HASH : DUMMY_HASH);

  if (!admin || !answerOk) {
    const entry = failures.get(email) ?? { count: 0, lockedUntil: 0 };
    entry.count += 1;
    if (entry.count >= MAX_FAILURES) { entry.lockedUntil = Date.now() + LOCK_MS; entry.count = 0; }
    failures.set(email, entry);
    console.warn(`[recovery] failed admin reset attempt for ${admin ? "admin account" : "unknown email"} from ${req.ip}`);
    res.status(401).json({ error: GENERIC_ERROR });
    return;
  }

  failures.delete(email);
  const passwordHash = await bcrypt.hash(newPassword, 12);
  await mongoose.connection.collection("users").updateOne(
    { _id: admin._id },
    { $set: { passwordHash }, $unset: { passwordResetToken: "", passwordResetExpires: "" } },
  );
  await RefreshToken.updateMany({ userId: admin._id, revokedAt: null }, { revokedAt: new Date() });
  await audit(admin.email, `Admin password reset with the security question (from ${req.ip ?? "unknown IP"})`).catch(() => undefined);
  console.warn(`[recovery] admin password reset for ${admin.email} from ${req.ip}`);
  res.json({ message: "Password updated. Every signed-in session was signed out — log in with the new password." });
});
