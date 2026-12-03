/**
 * @file backend/src/lib/jwt.ts
 * JWT helpers: sign access tokens, sign/verify refresh tokens.
 * Access tokens: 15m, signed with JWT_SECRET.
 * Refresh tokens: 7d, signed with JWT_REFRESH_SECRET, stored hashed in DB.
 */

import jwt from "jsonwebtoken";
import crypto from "crypto";
import { env } from "./env";

export interface JwtPayload {
  sub: string;      // userId
  email: string;
  role: string;
}

/** Sign a short-lived access token (15 minutes). */
export function signAccessToken(payload: JwtPayload): string {
  const claims = { sub: payload.sub, email: payload.email, role: payload.role };
  return jwt.sign(claims, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"],
  });
}

/** Sign a long-lived refresh token (7 days). */
export function signRefreshToken(payload: JwtPayload): string {
  // Decoded JWTs contain exp/iat at runtime. Rebuild the claims so jsonwebtoken
  // can always generate fresh timestamps without an exp collision. The random
  // jti also guarantees two tokens issued in the same second remain unique.
  const claims = { sub: payload.sub, email: payload.email, role: payload.role, jti: crypto.randomUUID() };
  return jwt.sign(claims, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions["expiresIn"],
  });
}

/** Verify an access token. Throws if invalid or expired. */
export function verifyAccessToken(token: string): JwtPayload {
  return jwt.verify(token, env.JWT_SECRET) as JwtPayload;
}

/** Verify a refresh token. Throws if invalid or expired. */
export function verifyRefreshToken(token: string): JwtPayload {
  return jwt.verify(token, env.JWT_REFRESH_SECRET) as JwtPayload;
}

/** Hash a refresh token for storage (never store raw). */
export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/** Generate a secure random token (for email verify / password reset). */
export function generateSecureToken(): string {
  return crypto.randomBytes(32).toString("hex");
}
