/** Cloudinary policy, signing, confirmation, and cleanup helpers. */

import path from "path";
import { v2 as cloudinary } from "cloudinary";
import { env } from "../lib/env";
import { AssetKind, AssetResourceType, Asset, Interview, User } from "../models";

cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure: true,
});

export interface UploadPolicy {
  kind: AssetKind;
  folder: string;
  resourceType: "image" | "video" | "raw" | "auto";
  deliveryType: "upload" | "authenticated";
  maxBytes: number;
  allowedFormats: string[];
  transformation?: string;
}

export function getUploadPolicy(kind: AssetKind, userId: string, isAdmin: boolean): UploadPolicy {
  switch (kind) {
    case "profile":
      return { kind, folder: `students/${userId}/profile`, resourceType: "image", deliveryType: "upload", maxBytes: 5 * 1024 * 1024, allowedFormats: ["jpg", "jpeg", "png", "webp"], transformation: "c_fill,w_256,h_256,g_face" };
    case "avatar":
      if (!isAdmin) throw new Error("Only admins can upload avatar assets");
      return { kind, folder: "bharath/avatar", resourceType: "auto", deliveryType: "upload", maxBytes: 50 * 1024 * 1024, allowedFormats: ["jpg", "jpeg", "png", "webp", "mp4", "webm"] };
    case "material":
      if (!isAdmin) throw new Error("Only admins can upload study materials");
      return { kind, folder: "materials", resourceType: "raw", deliveryType: "authenticated", maxBytes: 25 * 1024 * 1024, allowedFormats: ["pdf", "pptx", "docx"] };
    case "report":
      return { kind, folder: `students/${userId}/reports`, resourceType: "raw", deliveryType: "authenticated", maxBytes: 25 * 1024 * 1024, allowedFormats: ["pdf"] };
    case "recording":
      return { kind, folder: `students/${userId}/recordings`, resourceType: "video", deliveryType: "authenticated", maxBytes: 500 * 1024 * 1024, allowedFormats: ["webm", "mp4", "m4a"] };
    case "snapshot":
      return { kind, folder: `students/${userId}/snapshots`, resourceType: "image", deliveryType: "authenticated", maxBytes: 2 * 1024 * 1024, allowedFormats: ["png"] };
  }
}

export function createUploadSignature(policy: UploadPolicy): { timestamp: number; signature: string; params: Record<string, string | number> } {
  const timestamp = Math.floor(Date.now() / 1000);
  const params: Record<string, string | number> = {
    timestamp,
    folder: policy.folder,
    type: policy.deliveryType,
  };
  if (policy.transformation) params.transformation = policy.transformation;
  return { timestamp, signature: cloudinary.utils.api_sign_request(params, env.CLOUDINARY_API_SECRET), params };
}

export async function confirmCloudinaryAsset(input: {
  userId: string;
  isAdmin: boolean;
  kind: AssetKind;
  publicId: string;
  resourceType: AssetResourceType;
  bytes?: number;
  technology?: string;
  interviewId?: string;
}) {
  const policy = getUploadPolicy(input.kind, input.userId, input.isAdmin);
  if (!input.publicId.startsWith(`${policy.folder}/`)) throw new Error("Asset folder is not allowed");
  if (policy.resourceType !== "auto" && policy.resourceType !== input.resourceType) throw new Error("Asset resource type is not allowed");
  if (input.interviewId && !/^[a-f\d]{24}$/i.test(input.interviewId)) throw new Error("Invalid interview id");

  if (input.kind === "recording") {
    if (!input.interviewId) throw new Error("Recording requires an interview");
    const interview = await Interview.findOne({ _id: input.interviewId, userId: input.userId, recordingConsent: true });
    if (!interview) throw new Error("Recording is not permitted for this interview");
  }

  const resource = await cloudinary.api.resource(input.publicId, { resource_type: input.resourceType, type: policy.deliveryType });
  const bytes = Number(resource.bytes ?? input.bytes ?? 0);
  if (bytes > policy.maxBytes) throw new Error("Asset exceeds the allowed size");
  const format = String(resource.format ?? "").toLowerCase();
  if (format && !policy.allowedFormats.includes(format)) throw new Error("Asset format is not allowed");

  const asset = await Asset.findOneAndUpdate(
    { publicId: input.publicId },
    { ownerId: input.userId, kind: input.kind, publicId: input.publicId, url: cloudinary.url(input.publicId, { secure: true, resource_type: input.resourceType, type: policy.deliveryType }), resourceType: input.resourceType, bytes, technology: input.technology, interviewId: input.interviewId, ...(input.kind === "recording" ? { expiresAt: new Date(Date.now() + env.RECORDING_RETENTION_DAYS * 86_400_000) } : {}) },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  if (input.kind === "profile") {
    const previous = await User.findById(input.userId).select("avatarPublicId").lean();
    if (previous?.avatarPublicId && previous.avatarPublicId !== input.publicId) {
      await cloudinary.uploader.destroy(previous.avatarPublicId, { resource_type: "image", type: "upload", invalidate: true });
      await Asset.deleteOne({ publicId: previous.avatarPublicId });
    }
    await User.findByIdAndUpdate(input.userId, { avatarUrl: asset.url, avatarPublicId: input.publicId });
  }
  if (input.kind === "recording" && input.interviewId) {
    await Interview.findOneAndUpdate(
      { _id: input.interviewId, userId: input.userId },
      { recordingPublicId: input.publicId },
    );
  }
  return asset;
}

export async function deleteUserCloudinaryAssets(userId: string): Promise<void> {
  const assets = await Asset.find({ ownerId: userId }).select("publicId resourceType").lean();
  await Promise.allSettled(assets.map((asset) => cloudinary.uploader.destroy(asset.publicId, { resource_type: asset.resourceType, type: "authenticated", invalidate: true })));
}

export async function deleteInterviewCloudinaryAssets(userId: string, interviewId: string): Promise<void> {
  const assets = await Asset.find({ ownerId: userId, interviewId }).select("_id publicId resourceType").lean();
  await Promise.all(assets.map((asset) =>
    cloudinary.uploader.destroy(asset.publicId, { resource_type: asset.resourceType, type: "authenticated", invalidate: true })
  ));
  if (assets.length) await Asset.deleteMany({ _id: { $in: assets.map((asset) => asset._id) } });
}

export function getPrivateAssetUrl(publicId: string, resourceType: AssetResourceType): string {
  if (resourceType === "raw") {
    const extension = path.extname(publicId).replace(/^\./, "") || "pdf";
    return cloudinary.utils.private_download_url(publicId, extension, { resource_type: "raw", type: "authenticated", attachment: false });
  }
  return cloudinary.url(publicId, { secure: true, sign_url: true, type: "authenticated", resource_type: resourceType, expires_at: Math.floor(Date.now() / 1000) + 300 });
}

export { cloudinary };
