/** Signed Cloudinary uploads and authenticated asset access. */

import { Router, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { Asset, AssetKind, AssetResourceType } from "../models";
import { authenticate } from "../middleware/auth";
import { sanitize } from "../lib/sanitize";
import { confirmCloudinaryAsset, createUploadSignature, getPrivateAssetUrl, getUploadPolicy } from "../services/cloudinary";

export const uploadsRouter = Router();
uploadsRouter.use(authenticate);

const uploadLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false, message: { error: "Too many upload requests" } });
const kindSchema = z.enum(["profile", "material", "recording", "report", "snapshot", "avatar"]);
const signSchema = z.object({ kind: kindSchema, interviewId: z.string().optional() });
const confirmSchema = z.object({ kind: kindSchema, publicId: z.string().min(1).max(300), resourceType: z.enum(["image", "video", "raw"]), bytes: z.number().int().nonnegative().optional(), technology: z.string().max(100).optional(), interviewId: z.string().optional() });

uploadsRouter.post("/sign", uploadLimiter, async (req: Request, res: Response) => {
  try {
    const parsed = signSchema.safeParse(sanitize(req.body as unknown));
    if (!parsed.success) { res.status(400).json({ errors: parsed.error.flatten().fieldErrors }); return; }
    const policy = getUploadPolicy(parsed.data.kind, req.user!.sub, req.user!.role === "admin");
    const signed = createUploadSignature(policy);
    res.json({ ...signed, apiKey: process.env.CLOUDINARY_API_KEY, cloudName: process.env.CLOUDINARY_CLOUD_NAME, resourceType: policy.resourceType, deliveryType: policy.deliveryType, maxBytes: policy.maxBytes, allowedFormats: policy.allowedFormats, uploadUrl: `https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/${policy.resourceType}/upload` });
  } catch (error) { res.status(403).json({ error: error instanceof Error ? error.message : "Upload is not allowed" }); }
});

uploadsRouter.post("/confirm", uploadLimiter, async (req: Request, res: Response) => {
  try {
    const parsed = confirmSchema.safeParse(sanitize(req.body as unknown));
    if (!parsed.success) { res.status(400).json({ errors: parsed.error.flatten().fieldErrors }); return; }
    const asset = await confirmCloudinaryAsset({ ...parsed.data, userId: req.user!.sub, isAdmin: req.user!.role === "admin", kind: parsed.data.kind as AssetKind, resourceType: parsed.data.resourceType as AssetResourceType });
    res.status(201).json({ asset });
  } catch (error) { res.status(400).json({ error: error instanceof Error ? error.message : "Could not confirm asset" }); }
});

uploadsRouter.get("/private", async (req: Request, res: Response) => {
  const publicId = String(req.query.publicId ?? "");
  if (!publicId) { res.status(400).json({ error: "publicId is required" }); return; }
  const asset = await Asset.findOne({ publicId });
  if (!asset || (String(asset.ownerId) !== req.user!.sub && req.user!.role !== "admin")) { res.status(404).json({ error: "Asset not found" }); return; }
  res.json({ url: getPrivateAssetUrl(asset.publicId, asset.resourceType), expiresInSeconds: 300 });
});
