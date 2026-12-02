/**
 * @file backend/src/lib/mailer.ts
 * Email sending via Nodemailer.
 * In development, links are only logged to the console (no SMTP required).
 */

import nodemailer from "nodemailer";
import { env } from "./env";

function createTransport() {
  if (env.NODE_ENV === "development") {
    // Dev: use Nodemailer's built-in test account stub — just logs
    return nodemailer.createTransport({ jsonTransport: true });
  }
  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });
}

const transport = createTransport();

interface SendMailOptions {
  to: string;
  subject: string;
  html: string;
}

export async function sendMail(opts: SendMailOptions): Promise<void> {
  const info = await transport.sendMail({
    from: env.SMTP_FROM,
    ...opts,
  });

  if (env.NODE_ENV === "development") {
    // Log the raw message so the developer can click the link in the console
    console.log(
      `📧 [DEV EMAIL] To: ${opts.to} | Subject: ${opts.subject}\n`,
      (info as { message?: string }).message ?? "(no preview)"
    );
  }
}

// ─── Email templates ─────────────────────────────────────────────────────────

export function verifyEmailTemplate(name: string, link: string): string {
  return `
    <h2>Hi ${name}, verify your email</h2>
    <p>Click the button below to verify your email address.
       This link expires in 24 hours.</p>
    <a href="${link}" style="background:#7c3aed;color:#fff;padding:12px 24px;
       border-radius:8px;text-decoration:none;display:inline-block">
      Verify Email
    </a>
    <p style="color:#888;font-size:12px">If you did not create an account, ignore this email.</p>
  `;
}

export function resetPasswordTemplate(name: string, link: string): string {
  return `
    <h2>Hi ${name}, reset your password</h2>
    <p>Click the button below to reset your password.
       This link expires in 1 hour.</p>
    <a href="${link}" style="background:#7c3aed;color:#fff;padding:12px 24px;
       border-radius:8px;text-decoration:none;display:inline-block">
      Reset Password
    </a>
    <p style="color:#888;font-size:12px">If you did not request this, ignore this email.</p>
  `;
}
