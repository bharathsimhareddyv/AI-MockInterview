/**
 * @file backend/src/lib/env.ts
 * Parse and validate ALL environment variables using Zod.
 * The app crashes at startup with a clear message if any required var is missing.
 */

import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().default(4000),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),

  // ─── Database ───────────────────────────────────────────────────────────────
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),

  // ─── JWT ────────────────────────────────────────────────────────────────────
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be ≥32 chars"),
  JWT_EXPIRES_IN: z.string().default("15m"),
  JWT_REFRESH_SECRET: z.string().min(32, "JWT_REFRESH_SECRET must be ≥32 chars"),
  JWT_REFRESH_EXPIRES_IN: z.string().default("7d"),

  // ─── AI Providers ───────────────────────────────────────────────────────────
  // Keys/models set in the admin dashboard override these. All are optional.
  AI_PRIMARY_PROVIDER: z.enum(["gemini", "nvidia", "mistral", "xai", "groq", "openrouter", "cloudflare", "cohere"]).default("gemini"),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_TEXT_MODEL: z.string().default("gemini-3.5-flash-lite"),
  // Native Audio Live API model. Keep the fallback aligned with backend/.env
  // so a missing local override does not select the retired model name.
  GEMINI_LIVE_MODEL: z.string().default("gemini-2.5-flash-native-audio-preview-12-2025"),
  NVIDIA_API_KEY: z.string().optional(),
  NVIDIA_BASE_URL: z.string().default("https://integrate.api.nvidia.com/v1"),
  NVIDIA_TEXT_MODEL: z.string().default("nvidia/nemotron-3.5-bolt-e4b"),
  MISTRAL_API_KEY: z.string().optional(),
  XAI_API_KEY: z.string().optional(),
  GROQ_API_KEY: z.string().optional(),
  OPENROUTER_API_KEY: z.string().optional(),
  CLOUDFLARE_API_TOKEN: z.string().optional(),
  CLOUDFLARE_ACCOUNT_ID: z.string().optional(),
  COHERE_API_KEY: z.string().optional(),

  // ─── Cloudinary ─────────────────────────────────────────────────────────────
  CLOUDINARY_CLOUD_NAME: z.string().min(1, "CLOUDINARY_CLOUD_NAME is required"),
  CLOUDINARY_API_KEY: z.string().min(1, "CLOUDINARY_API_KEY is required"),
  CLOUDINARY_API_SECRET: z.string().min(1, "CLOUDINARY_API_SECRET is required"),

  // ─── SMTP (Nodemailer) ──────────────────────────────────────────────────────
  SMTP_HOST: z.string().default("smtp.gmail.com"),
  SMTP_PORT: z.coerce.number().default(587),
  // SMTP is not needed in development because mailer.ts uses JSON transport.
  // Production validation below still requires both credentials.
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().default("Bharath AI Interview <noreply@ai-interview.dev>"),

  // ─── Google OAuth ───────────────────────────────────────────────────────────
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),

  // ─── Admin seed ─────────────────────────────────────────────────────────────
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().min(8).optional(),

  // ─── Admin recovery (/admin/api/resetpassword) ──────────────────────────────
  // bcrypt hash of the normalised (trimmed, lower-case) answer to the admin
  // security question. Unset = recovery disabled. Generate with:
  //   node -e "console.log(require('bcryptjs').hashSync('answer'.trim().toLowerCase(), 12))"
  ADMIN_RECOVERY_ANSWER_HASH: z.string().startsWith("$2").optional(),
  ADMIN_RECOVERY_QUESTION: z.string().default("What is your mother's name?"),
  /** Timezone used to bucket activity into calendar days for analytics. */
  APP_TIMEZONE: z.string().default("Asia/Kolkata"),

  // ─── CORS ───────────────────────────────────────────────────────────────────
  WEB_ORIGIN: z.string().default("http://localhost:3000"),
  ALLOWED_ORIGINS: z
    .string()
    .default("http://localhost:3000")
    .transform((s) => s.split(",").map((o) => o.trim())),
  TRANSCRIPT_RETENTION_DAYS: z.coerce.number().int().min(1).default(90),
  RECORDING_RETENTION_DAYS: z.coerce.number().int().min(1).default(30),
}).superRefine((values, ctx) => {
  if (!values.GEMINI_API_KEY && !values.NVIDIA_API_KEY && !values.MISTRAL_API_KEY && !values.XAI_API_KEY && !values.GROQ_API_KEY && !values.OPENROUTER_API_KEY && !values.CLOUDFLARE_API_TOKEN && !values.COHERE_API_KEY) {
    // Keys can also be added later from the admin dashboard (stored encrypted in
    // MongoDB), so a missing env key must not stop the server from booting.
    console.warn("⚠️  No AI provider key in the environment — add one from the admin dashboard (AI providers).");
  }
  if (values.NODE_ENV === "production") {
    if (!values.SMTP_USER) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["SMTP_USER"], message: "SMTP_USER is required in production" });
    }
    if (!values.SMTP_PASS) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["SMTP_PASS"], message: "SMTP_PASS is required in production" });
    }
  }
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    "❌ Invalid / missing environment variables:\n",
    JSON.stringify(parsed.error.flatten().fieldErrors, null, 2)
  );
  process.exit(1);
}

export const env = parsed.data;
