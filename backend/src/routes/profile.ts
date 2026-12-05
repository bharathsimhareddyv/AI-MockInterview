/**
 * Profile, technology catalogue, onboarding, and dashboard routes.
 */

import { Router, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";
import { z } from "zod";
import { User, Technology } from "../models";
import { authenticate } from "../middleware/auth";
import { deleteAccount, getDashboardData } from "../services/interviewService";
import { deleteUserCloudinaryAssets } from "../services/cloudinary";
import { sanitize } from "../lib/sanitize";
import { getAvatarFleet } from "../services/avatarFleet";

export const profileRouter = Router();
profileRouter.use(authenticate);

const writeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many profile changes, please try again later" },
});

const selectionSchema = z.object({
  techId: z.string().refine(mongoose.isValidObjectId, "Invalid technology id"),
  name: z.string().min(1).max(80).trim(),
  selfLevel: z.enum(["beginner", "intermediate", "advanced"]),
  goal: z.string().max(300).trim().optional(),
});

const updateProfileSchema = z.object({
  name: z.string().min(2).max(80).trim().optional(),
  phone: z.string().max(30).trim().optional(),
  college: z.string().max(120).trim().optional(),
  technologies: z.array(selectionSchema).max(30).optional(),
  targetRole: z.string().min(2).max(80).trim().optional(),
  experienceLevel: z.enum(["student", "fresher", "junior", "mid", "senior"]).optional(),
  preferredInterviewer: z.enum(["male", "female", "panel"]).optional(),
  /** Set once when the student finishes onboarding. */
  completeOnboarding: z.literal(true).optional(),
});

const PROFILE_FIELDS = "name email role phone college avatarUrl emailVerified monthlyMinutesUsed monthlyMinutesQuota technologies targetRole experienceLevel preferredInterviewer onboardedAt";

const customTechnologySchema = z.object({
  name: z.string().min(2).max(80).trim(),
  category: z.enum(["programming", "aptitude", "database", "soft-skill", "other"]).default("other"),
  selfLevel: z.enum(["beginner", "intermediate", "advanced"]).default("beginner"),
  goal: z.string().max(300).trim().optional(),
});

function userId(req: Request): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(req.user!.sub);
}

profileRouter.get("/technologies", async (_req, res) => {
  const technologies = await Technology.find({ status: "active" })
    .sort({ category: 1, name: 1 })
    .lean();
  res.json({ technologies });
});

profileRouter.get("/profile", async (req, res) => {
  const user = await User.findById(userId(req)).select(
    PROFILE_FIELDS
  );
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json({ user });
});

profileRouter.patch("/profile", writeLimiter, async (req, res) => {
  const parsed = updateProfileSchema.safeParse(sanitize(req.body as unknown));
  if (!parsed.success) {
    res.status(400).json({ errors: parsed.error.flatten().fieldErrors });
    return;
  }

  const { completeOnboarding, ...update } = parsed.data;
  if (update.technologies) {
    const ids = update.technologies.map((technology) => new mongoose.Types.ObjectId(technology.techId));
    const validCount = await Technology.countDocuments({
      _id: { $in: ids },
      $or: [{ status: "active" }, { status: "pending", createdBy: userId(req) }],
    });
    if (validCount !== new Set(update.technologies.map((technology) => technology.techId)).size) {
      res.status(400).json({ error: "One or more technologies are not available" });
      return;
    }
  }

  const user = await User.findByIdAndUpdate(userId(req), completeOnboarding ? { ...update, onboardedAt: new Date() } : update, {
    new: true,
    runValidators: true,
  }).select(PROFILE_FIELDS);
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json({ user });
});

profileRouter.post("/profile/technologies/custom", writeLimiter, async (req, res) => {
  const parsed = customTechnologySchema.safeParse(sanitize(req.body as unknown));
  if (!parsed.success) {
    res.status(400).json({ errors: parsed.error.flatten().fieldErrors });
    return;
  }

  const name = parsed.data.name.replace(/\s+/g, " ").trim();
  const existing = await Technology.findOne({ name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") });
  if (existing) {
    res.status(409).json({ error: "That technology already exists", technology: existing });
    return;
  }

  const technology = await Technology.create({
    name,
    category: parsed.data.category,
    status: "pending",
    createdBy: userId(req),
  });
  const user = await User.findByIdAndUpdate(
    userId(req),
    {
      $push: {
        technologies: {
          techId: technology._id,
          name: technology.name,
          selfLevel: parsed.data.selfLevel,
          goal: parsed.data.goal,
          addedAt: new Date(),
        },
      },
    },
    { new: true, runValidators: true }
  ).select("technologies");

  res.status(201).json({ technology, technologies: user?.technologies ?? [] });
});

/** Interviewer fleet as configured by the admin (which personas students can pick). */
profileRouter.get("/avatars", async (_req, res) => {
  res.json({ fleet: await getAvatarFleet() });
});

profileRouter.get("/dashboard", async (req, res) => {
  res.json(await getDashboardData(req.user!.sub));
});

profileRouter.get("/profile/export", async (req, res) => {
  const user = await User.findById(userId(req)).select("-passwordHash").lean();
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  const [interviews, reports, progress, assets] = await Promise.all([
    mongoose.model("Interview").find({ userId: user._id }).lean(),
    mongoose.model("Report").find({ userId: user._id }).lean(),
    mongoose.model("TechProgress").find({ userId: user._id }).lean(),
    mongoose.model("Asset").find({ ownerId: user._id }).lean(),
  ]);
  res.json({ exportedAt: new Date().toISOString(), user, interviews, reports, progress, assets });
});

profileRouter.delete("/profile", writeLimiter, async (req, res) => {
  await deleteUserCloudinaryAssets(req.user!.sub);
  await deleteAccount(req.user!.sub);
  res.clearCookie("refreshToken", { path: "/api/auth" });
  res.status(204).send();
});
