#!/usr/bin/env ts-node
/**
 * @file backend/src/scripts/seed.ts
 * Seeds the database with:
 *  - Default technologies (active)
 *  - One admin user (from ADMIN_EMAIL / ADMIN_PASSWORD env vars)
 *
 * Run: pnpm --filter backend exec ts-node src/scripts/seed.ts
 * Or:  cd backend && npx ts-node -r tsconfig-paths/register src/scripts/seed.ts
 */

import "dotenv/config";
import bcrypt from "bcryptjs";
import { connectDb, disconnectDb } from "../lib/db";
import { Technology, User } from "../models";

// ─── Default technology catalogue ────────────────────────────────────────────

interface SeedTech {
  name: string;
  category: "programming" | "aptitude" | "database" | "soft-skill" | "other";
}

const DEFAULT_TECHNOLOGIES: SeedTech[] = [
  { name: "Java",               category: "programming" },
  { name: "Python",             category: "programming" },
  { name: "JavaScript",         category: "programming" },
  { name: "React",              category: "programming" },
  { name: "Node.js",            category: "programming" },
  { name: "SQL",                category: "database" },
  { name: "MongoDB",            category: "database" },
  { name: "DSA",                category: "programming" },
  { name: "System Design",      category: "other" },
  { name: "Cloud",              category: "other" },
  { name: "Aptitude",           category: "aptitude" },
  { name: "Logical Reasoning",  category: "aptitude" },
  { name: "Verbal Ability",     category: "soft-skill" },
  { name: "HR",                 category: "soft-skill" },
];

// ─── Main ─────────────────────────────────────────────────────────────────────

async function seed(): Promise<void> {
  console.log("🌱 Connecting to MongoDB…");
  await connectDb();

  // 1. Upsert technologies
  console.log("📚 Seeding technologies…");
  for (const tech of DEFAULT_TECHNOLOGIES) {
    await Technology.findOneAndUpdate(
      { name: tech.name },
      { name: tech.name, category: tech.category, status: "active" },
      { upsert: true, new: true }
    );
  }
  console.log(`   ✓ ${DEFAULT_TECHNOLOGIES.length} technologies seeded.`);

  // 2. Create admin user
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword) {
    console.warn(
      "⚠️  ADMIN_EMAIL or ADMIN_PASSWORD not set — skipping admin user creation."
    );
  } else {
    const existing = await User.findOne({ email: adminEmail.toLowerCase() });
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    if (existing) {
      await User.findByIdAndUpdate(existing._id, {
        name: "Bharath Admin",
        passwordHash,
        role: "admin",
        emailVerified: true,
        consentAcceptedAt: new Date(),
      });
      console.log(`   Admin credentials synchronized: ${adminEmail}`);
    } else {
      await User.create({
        name: "Bharath Admin",
        email: adminEmail.toLowerCase(),
        passwordHash,
        role: "admin",
        emailVerified: true,
        consentAcceptedAt: new Date(),
      });
      console.log(`   ✓ Admin user created: ${adminEmail}`);
    }
  }

  console.log("✅ Seed complete.");
  await disconnectDb();
}

seed().catch((err) => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});
