/**
 * @file backend/src/routes/health.ts
 * Simple health-check endpoint.
 * GET /health  →  { status: "ok", timestamp: "..." }
 */

import { Router } from "express";
import mongoose from "mongoose";

export const healthRouter = Router();

healthRouter.get("/", (_req, res) => {
  const dbState = mongoose.connection.readyState;
  // 0: disconnected, 1: connected, 2: connecting, 3: disconnecting
  const dbStatus = dbState === 1 ? "connected" : "disconnected";

  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    database: dbStatus,
  });
});
