/**
 * @file backend/src/middleware/errorHandler.ts
 * Central Express error handler. Must be the last middleware registered.
 */

import { Request, Response, NextFunction } from "express";

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Avoid leaking stack traces in production
  const isDev = process.env.NODE_ENV !== "production";
  console.error("[ErrorHandler]", err.message, isDev ? err.stack : "");
  res.status(500).json({
    error: "Internal server error",
    ...(isDev ? { detail: err.message } : {}),
  });
}
