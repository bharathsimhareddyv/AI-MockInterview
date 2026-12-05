/**
 * 3D mentor avatars (GLB). When a model is listed here the app shows the
 * real-time 3D mentor with lip-sync; otherwise it falls back to the 2D mentor.
 *
 * The installed models (bharath.glb, bhargavi.glb) were made in Tripo
 * (Mixamo rig) and post-processed in Blender to add Mixamo bone axes,
 * LeftEye/RightEye bones, a mouth interior and the 52 ARKit + 15 Oculus
 * viseme face shapes that TalkingHead needs for lip-sync. The same files are
 * served to the web app from frontend/public/avatar/.
 *
 * To replace a model, keep the file name and those requirements, and keep
 * each file under ~10 MB so phones load fast.
 */
import type { MentorPerson } from "@/components/MentorCharacter";

export const avatarModels: Partial<Record<MentorPerson, number>> = {
  male: require("../../assets/avatar/bharath.glb"),
  female: require("../../assets/avatar/bhargavi.glb"),
};

export const avatarEngine: number = require("../../assets/avatar/engine.html");

export function hasAvatarModel(person: MentorPerson): boolean {
  return Boolean(avatarModels[person]);
}
