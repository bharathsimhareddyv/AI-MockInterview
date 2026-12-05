/**
 * @file backend/src/routes/auth.ts
 * Auth routes: register, login, refresh, logout,
 * forgot-password, reset-password, /me.
 *
 * Security:
 *  - Passwords hashed with bcrypt (cost 12)
 *  - Refresh token stored hashed in DB; raw token in httpOnly cookie
 *  - Access token returned in response body only
 *  - Rate limited, Zod-validated, never log passwords or tokens
 */

import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";
import { User, RefreshToken } from "../models";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
  generateSecureToken,
} from "../lib/jwt";
import { sendMail, resetPasswordTemplate } from "../lib/mailer";
import { sanitize } from "../lib/sanitize";
import { env } from "../lib/env";
import { authenticate } from "../middleware/auth";
import { recordActivity } from "../lib/activity";

export const authRouter = Router();

// ─── Interfaces for temporary lean-query fields ───────────────────────────────

interface UserWithResetToken {
  _id: mongoose.Types.ObjectId;
  name: string;
  passwordResetToken?: string;
  passwordResetExpires?: Date;
}

// ─── Rate limiters ───────────────────────────────────────────────────────────

const authLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 100,
  message: { error: "Too many requests, please try again later" },
  standardHeaders: true,
  legacyHeaders: false,
});

// ─── Zod schemas ─────────────────────────────────────────────────────────────

const RegisterSchema = z.object({
  name: z.string().min(2).max(80).trim(),
  email: z.string().email().toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  confirmPassword: z.string(),
  phone: z.string().optional(),
  college: z.string().optional(),
  consentAccepted: z.literal(true, {
    errorMap: () => ({ message: "You must accept the terms to register" }),
  }),
}).refine((d) => d.password === d.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

const LoginSchema = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(1),
  rememberMe: z.boolean().optional(),
});

const ForgotSchema = z.object({ email: z.string().email().toLowerCase() });
const ResetSchema = z.object({ token: z.string().min(1), password: z.string().min(8) });
const GoogleSchema = z.object({ idToken: z.string().min(20) });

// ─── Cookie helpers ──────────────────────────────────────────────────────────

function setRefreshCookie(res: Response, token: string, rememberMe = false): void {
  res.cookie("refreshToken", token, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api/auth",
    ...(rememberMe ? { maxAge: 7 * 24 * 60 * 60 * 1000 } : {}),
  });
}

function clearRefreshCookie(res: Response): void {
  res.clearCookie("refreshToken", { path: "/api/auth" });
}

// ─── POST /api/auth/register ─────────────────────────────────────────────────

authRouter.post("/register", authLimiter, async (req: Request, res: Response) => {
  const body = sanitize(req.body as unknown);
  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    res.status(400).json({ errors: parsed.error.flatten().fieldErrors });
    return;
  }
  const { name, email, password, phone, college } = parsed.data;

  if (await User.exists({ email })) {
    res.status(409).json({ error: "An account with this email already exists" });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({
    name, email, passwordHash, phone, college,
    consentAcceptedAt: new Date(), emailVerified: true,
  });


  const payload = { sub: String(user._id), email: user.email, role: user.role };
  const accessToken = signAccessToken(payload);
  const rawRefresh = signRefreshToken(payload);
  await RefreshToken.create({ userId: user._id, tokenHash: hashToken(rawRefresh), expiresAt: new Date(Date.now() + 7 * 86_400_000) });
  setRefreshCookie(res, rawRefresh, true);
  recordActivity(user._id, "login");

  res.status(201).json({
    accessToken,
    user: { id: String(user._id), name: user.name, email: user.email, role: user.role, avatarUrl: user.avatarUrl },
  });
});

// ─── POST /api/auth/login ────────────────────────────────────────────────────

authRouter.post("/login", authLimiter, async (req: Request, res: Response) => {
  const body = sanitize(req.body as unknown);
  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) { res.status(400).json({ errors: parsed.error.flatten().fieldErrors }); return; }

  const { email, password, rememberMe } = parsed.data;
  const user = await User.findOne({ email }).select("+passwordHash");

  if (!user?.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
    res.status(401).json({ error: "Invalid email or password" }); return;
  }
  const payload = { sub: String(user._id), email: user.email, role: user.role };
  const accessToken = signAccessToken(payload);
  const rawRefresh = signRefreshToken(payload);

  await RefreshToken.create({ userId: user._id, tokenHash: hashToken(rawRefresh), expiresAt: new Date(Date.now() + 7 * 86_400_000) });
  setRefreshCookie(res, rawRefresh, rememberMe);
  recordActivity(user._id, "login");

  res.json({
    accessToken,
    user: { id: String(user._id), name: user.name, email: user.email, role: user.role, avatarUrl: user.avatarUrl },
  });
});

authRouter.post("/google", authLimiter, async (req: Request, res: Response) => {
  const parsed = GoogleSchema.safeParse(sanitize(req.body as unknown));
  if (!parsed.success || !env.GOOGLE_CLIENT_ID) { res.status(400).json({ error: "Google sign-in is not configured" }); return; }
  try {
    const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(parsed.data.idToken)}`);
    const profile = await response.json() as { aud?: string; sub?: string; email?: string; email_verified?: string; name?: string; picture?: string };
    if (!response.ok || profile.aud !== env.GOOGLE_CLIENT_ID || !profile.sub || !profile.email || profile.email_verified !== "true") { res.status(401).json({ error: "Invalid Google identity token" }); return; }
    let user = await User.findOne({ $or: [{ googleId: profile.sub }, { email: profile.email.toLowerCase() }] });
    if (!user) user = await User.create({ name: profile.name ?? "Google student", email: profile.email.toLowerCase(), googleId: profile.sub, avatarUrl: profile.picture, emailVerified: true, consentAcceptedAt: new Date() });
    else if (!user.googleId) await User.findByIdAndUpdate(user._id, { googleId: profile.sub, emailVerified: true, avatarUrl: profile.picture ?? user.avatarUrl });
    const payload = { sub: String(user._id), email: user.email, role: user.role };
    const accessToken = signAccessToken(payload);
    const rawRefresh = signRefreshToken(payload);
    await RefreshToken.create({ userId: user._id, tokenHash: hashToken(rawRefresh), expiresAt: new Date(Date.now() + 7 * 86_400_000) });
    setRefreshCookie(res, rawRefresh, true);
    recordActivity(user._id, "login");
    res.json({ accessToken, user: { id: String(user._id), name: user.name, email: user.email, role: user.role, avatarUrl: user.avatarUrl } });
  } catch { res.status(502).json({ error: "Could not verify Google sign-in" }); }
});

// ─── POST /api/auth/refresh ──────────────────────────────────────────────────

authRouter.post("/refresh", async (req: Request, res: Response) => {
  const rawToken: string | undefined = req.cookies?.refreshToken;
  if (!rawToken) { res.status(401).json({ error: "No refresh token" }); return; }

  let payload;
  try { payload = verifyRefreshToken(rawToken); }
  catch { clearRefreshCookie(res); res.status(401).json({ error: "Invalid or expired refresh token" }); return; }

  const stored = await RefreshToken.findOne({ tokenHash: hashToken(rawToken), revokedAt: null });
  if (!stored) { clearRefreshCookie(res); res.status(401).json({ error: "Refresh token revoked" }); return; }

  // Rotate
  await RefreshToken.findByIdAndUpdate(stored._id, { revokedAt: new Date() });
  // jwt.verify adds iat/exp to the decoded object. Rebuild the claims before
  // signing so jsonwebtoken can generate fresh timestamps and expiration.
  const claims = { sub: payload.sub, email: payload.email, role: payload.role };
  const newRefresh = signRefreshToken(claims);
  await RefreshToken.create({ userId: stored.userId, tokenHash: hashToken(newRefresh), expiresAt: new Date(Date.now() + 7 * 86_400_000) });
  setRefreshCookie(res, newRefresh);
  recordActivity(stored.userId, "visit");

  res.json({ accessToken: signAccessToken(claims) });
});

// ─── POST /api/auth/logout ───────────────────────────────────────────────────

authRouter.post("/logout", authenticate, async (req: Request, res: Response) => {
  const rawToken: string | undefined = req.cookies?.refreshToken;
  if (rawToken) await RefreshToken.findOneAndUpdate({ tokenHash: hashToken(rawToken) }, { revokedAt: new Date() });
  clearRefreshCookie(res);
  res.json({ message: "Logged out" });
});

// ─── POST /api/auth/forgot-password ─────────────────────────────────────────

authRouter.post("/forgot-password", authLimiter, async (req: Request, res: Response) => {
  const body = sanitize(req.body as unknown);
  const parsed = ForgotSchema.safeParse(body);
  if (!parsed.success) { res.status(400).json({ errors: parsed.error.flatten().fieldErrors }); return; }

  const { email } = parsed.data;
  const user = await User.findOne({ email });
  const OK = { message: "If that email is registered, a reset link has been sent." };
  if (!user) { res.json(OK); return; }

  const resetToken = generateSecureToken();
  await mongoose.connection.collection("users").updateOne(
    { _id: user._id },
    { $set: { passwordResetToken: hashToken(resetToken), passwordResetExpires: new Date(Date.now() + 3_600_000) } }
  );

  const resetLink = `${env.WEB_ORIGIN}/auth/reset?token=${resetToken}&email=${encodeURIComponent(email)}`;
  if (env.NODE_ENV === "development") console.log(`\n🔑 [DEV] Reset link: ${resetLink}\n`);

  await sendMail({ to: email, subject: "Reset your AI Interview password", html: resetPasswordTemplate(user.name, resetLink) });
  res.json(OK);
});

// ─── POST /api/auth/reset-password ──────────────────────────────────────────

authRouter.post("/reset-password", authLimiter, async (req: Request, res: Response) => {
  const body = sanitize(req.body as unknown);
  const parsed = ResetSchema.safeParse(body);
  if (!parsed.success) { res.status(400).json({ errors: parsed.error.flatten().fieldErrors }); return; }

  const { token, password } = parsed.data;
  const email = (req.query.email as string)?.toLowerCase();
  const user = await mongoose.connection.collection("users")
    .findOne({ email }) as UserWithResetToken | null;

  if (!user || user.passwordResetToken !== hashToken(token)) {
    res.status(400).json({ error: "Invalid or expired reset link" }); return;
  }
  if (!user.passwordResetExpires || user.passwordResetExpires < new Date()) {
    res.status(400).json({ error: "Reset link has expired" }); return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await mongoose.connection.collection("users").updateOne(
    { _id: user._id },
    { $set: { passwordHash }, $unset: { passwordResetToken: "", passwordResetExpires: "" } }
  );
  await RefreshToken.updateMany({ userId: user._id, revokedAt: null }, { revokedAt: new Date() });

  res.json({ message: "Password reset successfully. You can now log in." });
});

// ─── GET /api/auth/me ────────────────────────────────────────────────────────

authRouter.get("/me", authenticate, async (req: Request, res: Response) => {
  const user = await User.findById(req.user!.sub)
    .select("name email role avatarUrl monthlyMinutesUsed monthlyMinutesQuota technologies emailVerified targetRole experienceLevel preferredInterviewer onboardedAt");
  if (!user) { res.status(404).json({ error: "User not found" }); return; }
  res.json({
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    avatarUrl: user.avatarUrl,
    monthlyMinutesUsed: user.monthlyMinutesUsed,
    monthlyMinutesQuota: user.monthlyMinutesQuota,
    technologies: user.technologies,
    emailVerified: user.emailVerified,
    targetRole: user.targetRole,
    experienceLevel: user.experienceLevel,
    preferredInterviewer: user.preferredInterviewer,
    onboardedAt: user.onboardedAt,
  });
});
