/**
 * The two real-time 3D interviewers.
 *
 * avik.glb (man) and arvi.glb (woman) are the Tripo models from /gbl
 * ("businessman character 3d model.glb", "business woman 3d model.glb"),
 * post-processed in Blender (avatar-engine/blender) to add Mixamo bone axes,
 * eye bones, a mouth interior and the 52 ARKit + 15 viseme face shapes that
 * TalkingHead needs for lip-sync. The same files are served to the web app
 * from frontend/public/avatar/.
 *
 * To replace a model, keep the file name and those requirements, and keep
 * each file under ~10 MB so phones load fast.
 */
export type MentorPerson = "male" | "female";
export type MentorMood = "idle" | "listening" | "thinking" | "speaking";

export const PERSONA: Record<MentorPerson, { name: string; role: string; tint: string }> = {
  male: { name: "Avik", role: "Technical lead", tint: "#3E5C6B" },
  female: { name: "Arvi", role: "HR & communication", tint: "#C86D51" },
};

export const mentorName = (person: MentorPerson) => PERSONA[person].name;

export const avatarModels: Record<MentorPerson, number> = {
  male: require("../../assets/avatar/avik.glb"),
  female: require("../../assets/avatar/arvi.glb"),
};

export const avatarEngine: number = require("../../assets/avatar/engine.html");
