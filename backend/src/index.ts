/**
 * @file backend/src/index.ts
 * Entry point: creates the Express app + WebSocket server, connects to MongoDB,
 * and starts listening. All heavy logic lives in separate modules.
 */

import "dotenv/config";
import http from "http";
import { createApp } from "./app";
import { createWsServer } from "./ws/wsServer";
import { connectDb } from "./lib/db";
import { env } from "./lib/env";
import { loadRuntimeAiSettings } from "./services/aiProvider";

async function main() {
  // 1. Validate environment variables early – fail fast if misconfigured
  const { PORT } = env;

  // 2. Connect to MongoDB Atlas
  await connectDb();
  await loadRuntimeAiSettings();

  // 3. Build Express app
  const app = createApp();

  // 4. Wrap in HTTP server so we can attach WebSocket
  const httpServer = http.createServer(app);

  // 5. Attach WebSocket server on /ws path
  createWsServer(httpServer);

  // 6. Listen
  httpServer.listen(PORT, () => {
    console.log(`✅ Server running on http://localhost:${PORT}`);
    console.log(`🔌 WebSocket available at ws://localhost:${PORT}/ws`);
  });
}

main().catch((err) => {
  console.error("❌ Fatal startup error:", err);
  process.exit(1);
});
