/**
 * @file backend/src/app.ts
 * Express application factory with security middleware, all routes,
 * and central error handling.
 */

import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./lib/env";
import { sanitizeMiddleware } from "./lib/sanitize";
import { errorHandler } from "./middleware/errorHandler";
import { healthRouter } from "./routes/health";
import { authRouter } from "./routes/auth";

export function createApp() {
  const app = express();

  // ─── Security headers ────────────────────────────────────────────────────
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          connectSrc: ["'self'", "wss:", "https://res.cloudinary.com"],
          imgSrc: ["'self'", "data:", "https://res.cloudinary.com"],
        },
      },
    })
  );

  // ─── CORS ────────────────────────────────────────────────────────────────
  app.use(
    cors({
      origin: env.ALLOWED_ORIGINS,
      credentials: true,
    })
  );

  // ─── Body parsing ────────────────────────────────────────────────────────
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true, limit: "2mb" }));
  app.use(cookieParser());

  // ─── NoSQL injection sanitization ────────────────────────────────────────
  app.use(sanitizeMiddleware as (req: Request, res: Response, next: NextFunction) => void);

  // ─── Routes ─────────────────────────────────────────────────────────────
  app.use("/health", healthRouter);
  app.use("/api/auth", authRouter);

  // Placeholder mounts – filled in as modules are built
  // app.use("/api/users",     userRouter);
  // app.use("/api/interviews", interviewRouter);
  // app.use("/api/reports",   reportRouter);
  // app.use("/api/uploads",   uploadRouter);
  // app.use("/api/admin",     adminRouter);

  // ─── 404 ────────────────────────────────────────────────────────────────
  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: "Route not found" });
  });

  // ─── Central error handler ───────────────────────────────────────────────
  app.use(errorHandler);

  return app;
}
