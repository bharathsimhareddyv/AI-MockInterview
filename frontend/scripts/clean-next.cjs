const fs = require("node:fs");
const path = require("node:path");

const nextDir = path.resolve(__dirname, "..", ".next");

try {
  fs.rmSync(nextDir, { recursive: true, force: true });
  console.log(`[frontend] Cleared ${nextDir}`);
} catch (error) {
  console.error(`[frontend] Could not clear ${nextDir}. Close any running Next.js process and retry.`);
  throw error;
}
