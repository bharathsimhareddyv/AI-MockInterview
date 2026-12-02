/**
 * @file backend/src/lib/db.ts
 * MongoDB Atlas connection via Mongoose.
 * Reuses the existing connection during hot-reloads in dev.
 */

import mongoose from "mongoose";
import { env } from "./env";

/** Tracks connection state to avoid duplicate connects. */
let isConnected = false;

export async function connectDb(): Promise<void> {
  if (isConnected) {
    console.log("♻️  Reusing existing MongoDB connection");
    return;
  }

  try {
    const conn = await mongoose.connect(env.MONGODB_URI, {
      // Best-practice connection pool size for a small app
      maxPoolSize: 10,
    });
    isConnected = true;
    console.log(`✅ MongoDB connected: ${conn.connection.host}`);
  } catch (err) {
    console.error("❌ MongoDB connection failed:", err);
    throw err; // bubble up so main() can handle
  }
}

export function disconnectDb(): Promise<void> {
  isConnected = false;
  return mongoose.disconnect();
}
