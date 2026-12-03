import { Request, Response, NextFunction } from "express";
import { env } from "../lib/env";

/** Origin check for cookie-authenticated state-changing requests. */
export function csrfProtection(req: Request, res: Response, next: NextFunction): void {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) { next(); return; }
  const origin = req.headers.origin;
  if (origin && !env.ALLOWED_ORIGINS.includes(origin)) { res.status(403).json({ error: "Origin is not allowed" }); return; }
  next();
}
