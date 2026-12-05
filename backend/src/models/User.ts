/**
 * @file backend/src/models/User.ts
 * Mongoose User model.
 * Embedded sub-document: technologies[]
 */

import mongoose, { Document, Model, Schema } from "mongoose";

// ─── Embedded sub-document ────────────────────────────────────────────────────

export type SelfLevel = "beginner" | "intermediate" | "advanced";

export interface ITechnology {
  techId: mongoose.Types.ObjectId;
  name: string;
  selfLevel: SelfLevel;
  goal?: string;
  addedAt: Date;
}

const TechnologyEmbedSchema = new Schema<ITechnology>(
  {
    techId: { type: Schema.Types.ObjectId, ref: "Technology", required: true },
    name: { type: String, required: true, trim: true },
    selfLevel: {
      type: String,
      enum: ["beginner", "intermediate", "advanced"],
      required: true,
    },
    goal: { type: String, trim: true },
    addedAt: { type: Date, default: () => new Date() },
  },
  { _id: false }
);

// ─── Main document ────────────────────────────────────────────────────────────

export type UserRole = "student" | "admin";
export type ExperienceLevel = "student" | "fresher" | "junior" | "mid" | "senior";
export type InterviewerPersona = "male" | "female" | "panel";

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash?: string;
  googleId?: string;
  role: UserRole;
  emailVerified: boolean;
  phone?: string;
  college?: string;
  consentAcceptedAt?: Date;
  avatarUrl?: string;
  avatarPublicId?: string;
  monthlyMinutesUsed: number;
  monthlyMinutesQuota: number;
  technologies: ITechnology[];
  /** Onboarding: the job the student is preparing for, e.g. "Frontend Engineer". */
  targetRole?: string;
  experienceLevel?: ExperienceLevel;
  preferredInterviewer?: InterviewerPersona;
  onboardedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, select: false }, // never returned by default
    googleId: { type: String, sparse: true, index: true },
    role: { type: String, enum: ["student", "admin"], default: "student" },
    emailVerified: { type: Boolean, default: true },
    phone: { type: String, trim: true },
    college: { type: String, trim: true },
    consentAcceptedAt: { type: Date },
    avatarUrl: { type: String },
    avatarPublicId: { type: String },
    monthlyMinutesUsed: { type: Number, default: 0, min: 0 },
    monthlyMinutesQuota: { type: Number, default: 300, min: 0 },
    technologies: { type: [TechnologyEmbedSchema], default: [] },
    targetRole: { type: String, trim: true, maxlength: 80 },
    experienceLevel: { type: String, enum: ["student", "fresher", "junior", "mid", "senior"] },
    preferredInterviewer: { type: String, enum: ["male", "female", "panel"], default: "panel" },
    onboardedAt: { type: Date },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        // Never leak passwordHash even if accidentally selected
        delete ret.passwordHash;
        return ret;
      },
    },
  }
);

export const User: Model<IUser> =
  mongoose.models.User ?? mongoose.model<IUser>("User", UserSchema);
