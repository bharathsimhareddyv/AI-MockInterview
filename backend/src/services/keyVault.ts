/**
 * @file backend/src/services/keyVault.ts
 * Second password ("key password") that protects AI provider settings.
 *
 * - Separate from the admin login password; stored as a bcrypt hash.
 * - Unlocking returns a short-lived vault token (15 min) bound to the admin.
 * - 5 wrong attempts lock the vault for 15 minutes.
 * - Forgotten? Reset it by re-entering the admin *login* password.
 * - Every change is written to a small audit log.
 */

import bcrypt from "bcryptjs";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import type { NextFunction, Request, Response } from "express";
import { AppConfig, User } from "../models";
import { env } from "../lib/env";

const VAULT_KEY = "aiKeyVault";
const AUDIT_KEY = "aiKeyAudit";
const TOKEN_TTL_SECONDS = 15 * 60;
const MAX_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000;
const vaultSecret = crypto.createHash("sha256").update(`${env.JWT_SECRET}:ai-key-vault`).digest("hex");

interface VaultRecord {
  hash?: string;
  failedAttempts?: number;
  lockedUntil?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface AuditEntry {
  at: string;
  by: string;
  action: string;
}

async function readVault(): Promise<VaultRecord> {
  const doc = await AppConfig.findOne({ key: VAULT_KEY }).lean();
  return (doc?.value && typeof doc.value === "object" ? doc.value : {}) as VaultRecord;
}

async function writeVault(record: VaultRecord): Promise<void> {
  await AppConfig.findOneAndUpdate({ key: VAULT_KEY }, { value: record }, { upsert: true, new: true });
}

export async function audit(by: string, action: string): Promise<void> {
  const doc = await AppConfig.findOne({ key: AUDIT_KEY }).lean();
  const entries = (Array.isArray(doc?.value) ? doc.value : []) as AuditEntry[];
  const next = [{ at: new Date().toISOString(), by, action }, ...entries].slice(0, 40);
  await AppConfig.findOneAndUpdate({ key: AUDIT_KEY }, { value: next }, { upsert: true, new: true });
}

export async function getAuditLog(): Promise<AuditEntry[]> {
  const doc = await AppConfig.findOne({ key: AUDIT_KEY }).lean();
  return (Array.isArray(doc?.value) ? doc.value : []) as AuditEntry[];
}

export async function getVaultStatus() {
  const vault = await readVault();
  const lockedUntil = vault.lockedUntil && vault.lockedUntil > Date.now() ? vault.lockedUntil : null;
  return {
    configured: Boolean(vault.hash),
    lockedUntil: lockedUntil ? new Date(lockedUntil).toISOString() : null,
    attemptsLeft: Math.max(0, MAX_ATTEMPTS - (vault.failedAttempts ?? 0)),
    updatedAt: vault.updatedAt ?? null,
  };
}

export class VaultError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export function validateVaultPassword(password: string): void {
  if (password.length < 8) throw new VaultError("Key password must be at least 8 characters");
  if (password.length > 128) throw new VaultError("Key password is too long");
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) throw new VaultError("Use at least one letter and one number in the key password");
}

function issueToken(adminId: string) {
  const token = jwt.sign({ sub: adminId, purpose: "ai-key-vault" }, vaultSecret, { expiresIn: TOKEN_TTL_SECONDS });
  return { vaultToken: token, expiresAt: new Date(Date.now() + TOKEN_TTL_SECONDS * 1000).toISOString() };
}

export async function setupVault(adminId: string, adminEmail: string, password: string) {
  const vault = await readVault();
  if (vault.hash) throw new VaultError("A key password already exists. Unlock, change or reset it instead.", 409);
  validateVaultPassword(password);
  await writeVault({ hash: await bcrypt.hash(password, 12), failedAttempts: 0, updatedAt: new Date().toISOString(), updatedBy: adminEmail });
  await audit(adminEmail, "Created the API key password");
  return issueToken(adminId);
}

async function verifyVaultPassword(password: string): Promise<void> {
  const vault = await readVault();
  if (!vault.hash) throw new VaultError("Create a key password first", 412);
  if (vault.lockedUntil && vault.lockedUntil > Date.now()) {
    const minutes = Math.ceil((vault.lockedUntil - Date.now()) / 60000);
    throw new VaultError(`Too many wrong attempts. Try again in ${minutes} minute(s) or reset with your login password.`, 423);
  }
  if (await bcrypt.compare(password, vault.hash)) {
    if (vault.failedAttempts || vault.lockedUntil) await writeVault({ ...vault, failedAttempts: 0, lockedUntil: undefined });
    return;
  }
  const failedAttempts = (vault.failedAttempts ?? 0) + 1;
  const locked = failedAttempts >= MAX_ATTEMPTS;
  await writeVault({ ...vault, failedAttempts: locked ? 0 : failedAttempts, lockedUntil: locked ? Date.now() + LOCK_MS : undefined });
  throw new VaultError(locked
    ? "Too many wrong attempts. The key vault is locked for 15 minutes."
    : `Wrong key password. ${MAX_ATTEMPTS - failedAttempts} attempt(s) left.`, locked ? 423 : 401);
}

export async function unlockVault(adminId: string, adminEmail: string, password: string) {
  await verifyVaultPassword(password);
  await audit(adminEmail, "Unlocked API key settings");
  return issueToken(adminId);
}

export async function changeVaultPassword(adminId: string, adminEmail: string, currentPassword: string, newPassword: string) {
  await verifyVaultPassword(currentPassword);
  validateVaultPassword(newPassword);
  if (currentPassword === newPassword) throw new VaultError("The new key password must be different");
  await writeVault({ hash: await bcrypt.hash(newPassword, 12), failedAttempts: 0, updatedAt: new Date().toISOString(), updatedBy: adminEmail });
  await audit(adminEmail, "Changed the API key password");
  return issueToken(adminId);
}

/** Forgot the key password: prove identity with the admin login password. */
export async function resetVaultPassword(adminId: string, adminEmail: string, accountPassword: string, newPassword: string) {
  const admin = await User.findById(adminId).select("+passwordHash role email").lean() as { passwordHash?: string; role?: string } | null;
  if (!admin || admin.role !== "admin" || !admin.passwordHash) throw new VaultError("Admin account not found", 404);
  if (!(await bcrypt.compare(accountPassword, admin.passwordHash))) {
    await audit(adminEmail, "Failed key-password reset (wrong login password)");
    throw new VaultError("Your admin login password is incorrect", 401);
  }
  validateVaultPassword(newPassword);
  await writeVault({ hash: await bcrypt.hash(newPassword, 12), failedAttempts: 0, updatedAt: new Date().toISOString(), updatedBy: adminEmail });
  await audit(adminEmail, "Reset the API key password using the login password");
  return issueToken(adminId);
}

/** Express guard: requires a valid `X-AI-Vault-Token` for the same admin. */
export function requireVault(req: Request, res: Response, next: NextFunction): void {
  const token = req.header("x-ai-vault-token");
  if (!token) {
    res.status(401).json({ error: "Unlock API key settings with your key password first", code: "VAULT_LOCKED" });
    return;
  }
  try {
    const payload = jwt.verify(token, vaultSecret) as { sub?: string; purpose?: string };
    if (payload.purpose !== "ai-key-vault" || payload.sub !== req.user?.sub) throw new Error("mismatch");
    next();
  } catch {
    res.status(401).json({ error: "Key settings were locked again (15 minute limit). Unlock to continue.", code: "VAULT_LOCKED" });
  }
}
