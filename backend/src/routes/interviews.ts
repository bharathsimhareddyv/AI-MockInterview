/** Interview setup, planning, and session metadata routes. */

import { Router, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";
import { z } from "zod";
import { authenticate } from "../middleware/auth";
import { sanitize } from "../lib/sanitize";
import { Interview, User } from "../models";
import { createInterview } from "../services/interviewService";
import { generateInterviewPlan } from "../services/planner";
import { evaluateInterview } from "../services/evaluation";

export const interviewsRouter = Router();
interviewsRouter.use(authenticate);
const startLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false, message: { error: "Too many interview starts" } });

const createSchema = z.object({
  mode: z.enum(["interview", "mentor_class", "mixed", "communication"]),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  durationMin: z.number().int().min(10).max(120),
  timeSplit: z.array(z.object({ techName: z.string().min(1).max(80), minutes: z.number().int().positive() })).min(1).max(20),
  recordingConsent: z.boolean().optional().default(false),
});

interviewsRouter.post("/", startLimiter, async (req: Request, res: Response) => {
  try {
    const parsed = createSchema.safeParse(sanitize(req.body as unknown));
    if (!parsed.success) { res.status(400).json({ errors: parsed.error.flatten().fieldErrors }); return; }
    const input = parsed.data;
    if (input.timeSplit.reduce((sum, item) => sum + item.minutes, 0) !== input.durationMin) { res.status(400).json({ error: "Time split must equal the total duration" }); return; }

    const user = await User.findById(req.user!.sub).select("name technologies").lean();
    if (!user) { res.status(404).json({ error: "User not found" }); return; }
    const allowed = new Set(user.technologies.map((technology) => technology.name.toLowerCase()));
    if (input.timeSplit.some((item) => {
      const lower = item.techName.toLowerCase();
      return lower !== "mixed" && lower !== "communication" && !allowed.has(lower);
    })) {
      res.status(400).json({ error: "Select technologies from your profile" });
      return;
    }

    const interview = await createInterview({ ...input, userId: req.user!.sub });
    try {
      const plan = await generateInterviewPlan({ topics: input.timeSplit.map((item) => item.techName), durationMin: input.durationMin, difficulty: input.difficulty, mode: input.mode, timeSplit: input.timeSplit });
      const planned = await Interview.findByIdAndUpdate(interview._id, { plan }, { new: true });
      res.status(201).json({ interview: planned });
    } catch (plannerError) {
      await Interview.findByIdAndDelete(interview._id);
      res.status(502).json({ error: plannerError instanceof Error ? plannerError.message : "Could not create an interview plan" });
    }
  } catch (error) { res.status(400).json({ error: error instanceof Error ? error.message : "Could not create interview" }); }
});

interviewsRouter.get("/", async (req, res) => {
  const interviews = await Interview.find({ userId: req.user!.sub }).sort({ createdAt: -1 }).limit(50).lean();
  res.json({ interviews });
});

interviewsRouter.get("/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) { res.status(400).json({ error: "Invalid interview id" }); return; }
  const interview = await Interview.findOne({ _id: req.params.id, userId: req.user!.sub }).lean();
  if (!interview) { res.status(404).json({ error: "Interview not found" }); return; }
  res.json({ interview });
});

interviewsRouter.post("/:id/evaluate", startLimiter, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) { res.status(400).json({ error: "Invalid interview id" }); return; }
  try {
    const evaluation = await evaluateInterview(req.params.id, req.user!.sub);
    res.json({ evaluation });
  } catch (error) {
    res.status(422).json({ error: error instanceof Error ? error.message : "Could not evaluate interview" });
  }
});
