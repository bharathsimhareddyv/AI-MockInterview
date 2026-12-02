/**
 * @file shared/src/types/user.ts
 * User-facing types shared between frontend and backend.
 */

export type UserRole = "student" | "admin";

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl?: string;
  createdAt: string; // ISO-8601
}

export interface AuthTokenPayload {
  sub: string;       // MongoDB ObjectId as string
  email: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}
