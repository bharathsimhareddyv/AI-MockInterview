/**
 * 3D mentor avatars (GLB). When a model is listed here the app shows the
 * real-time 3D mentor with lip-sync; otherwise it falls back to the 2D mentor.
 *
 * HOW TO ADD YOUR AVATARS
 * 1. Create each mentor at https://avaturn.me (free for non-commercial use;
 *    tell Avaturn before commercial use) and export a GLB with the
 *    "Type 2" body, which includes the ARKit + viseme face shapes needed for
 *    lip-sync. Any Mixamo-rigged GLB with ARKit and Oculus viseme blend shapes
 *    also works (see TalkingHead "Appendix A").
 * 2. Save them as:
 *      mobile/assets/avatar/bharath.glb
 *      mobile/assets/avatar/bhargavi.glb
 * 3. Uncomment the matching lines below and rebuild the app.
 *
 * Keep each file under ~10 MB (Avaturn's "optimised" export) so phones load fast.
 */
import type { MentorPerson } from "@/components/MentorCharacter";

export const avatarModels: Partial<Record<MentorPerson, number>> = {
  // male: require("../../assets/avatar/bharath.glb"),
  // female: require("../../assets/avatar/bhargavi.glb"),
};

export const avatarEngine: number = require("../../assets/avatar/engine.html");

export function hasAvatarModel(person: MentorPerson): boolean {
  return Boolean(avatarModels[person]);
}
