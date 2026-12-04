# AI Interview with Bharath

Real-time voice interview practice and mentor classes with Bharath, an AI-powered mentor avatar.

## Stack

- Next.js 14 App Router, TypeScript, Tailwind CSS
- Node.js, Express, `ws`, TypeScript
- MongoDB Atlas through Mongoose
- Gemini text and Live APIs
- Cloudinary signed uploads
- Zod validation and `pdf-parse` material extraction

## Repository layout

- `frontend/` — browser application, auth, setup, live interview, avatar, dashboard, reports, and admin UI
- `mobile/` — Expo Android app for student auth, dashboard, topic profile, mentor/interview sessions, voice-enabled chat, and reports
- `backend/` — REST API, MongoDB models/services, Cloudinary integration, Gemini planner/evaluator/Live proxy
- `shared/` — shared user, session, report, and WebSocket contracts

## Prerequisites

- Node.js 20+
- pnpm 9+
- MongoDB Atlas database
- Google AI Studio API key with access to the configured Gemini text and Live models
- Cloudinary account

## Install

Run from the repository root:

```powershell
corepack enable
corepack prepare pnpm@9 --activate
pnpm install
```

Use pnpm for this repository. `workspace:*` dependencies are a pnpm workspace feature; npm will fail with `EUNSUPPORTEDPROTOCOL` here.

## Environment

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.local.example frontend/.env.local
```

Backend variables are documented in `backend/.env.example`:

`MONGODB_URI`, `PORT`, `NODE_ENV`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `JWT_REFRESH_SECRET`, `JWT_REFRESH_EXPIRES_IN`, `GEMINI_API_KEY`, `GEMINI_TEXT_MODEL`, `GEMINI_LIVE_MODEL`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `WEB_ORIGIN`, and `ALLOWED_ORIGINS`.

Gemini and Cloudinary secrets stay server-side. Never put them in `frontend/.env.local` or a `NEXT_PUBLIC_*` variable.

The frontend may also set `NEXT_PUBLIC_GOOGLE_CLIENT_ID` to enable the Google Identity Services button; this is a public client identifier, not a secret.

## Seed and run

```powershell
# Seed default technologies and the admin account
pnpm --filter backend seed

# Terminal 1
pnpm dev:backend

# Terminal 2
pnpm dev:frontend
```

Open `http://localhost:3000`. The backend health endpoint is `http://localhost:4000/health`; the live WebSocket is `ws://localhost:4000/ws/interview`.

To run the mobile app, use `pnpm --filter mobile start`. See [mobile/README.md](./mobile/README.md) for student feature coverage and the EAS APK build steps.

## Verification

```powershell
pnpm -r typecheck
pnpm -r build
```

Manual smoke-test sequence:

1. Register with consent; the account is activated and logged in automatically.
2. Choose technologies, create a 10–120 minute plan, and confirm the quota message when over quota.
3. Start `/interview/[id]`, allow microphone access, test mute/unmute, transcript, reconnect banner, raise-hand, code task, notes, and End.
4. Open `/reports/[interviewId]` to evaluate a completed transcript and see scores, mistakes, study plan, and transcript.
5. Log in as the seeded admin and open `/admin` to approve technologies, adjust quotas, inspect analytics, and manage material extraction.

## Security and privacy checklist

- [x] Secrets are loaded only by the backend.
- [x] JWT access tokens are short-lived; refresh tokens are rotated and revoked server-side.
- [x] Auth, interview-start, upload, and evaluation endpoints are rate-limited.
- [x] Request data is sanitized against `$` and dotted NoSQL keys and validated with Zod.
- [x] Helmet/CORS, WebSocket origin checks, ownership checks, and admin role checks are enabled.
- [x] Only one active WebSocket interview is allowed per user.
- [x] Monthly minute quota, 80% warning, 2-hour duration limit, and idle timeout are enforced server-side.
- [x] Recording is opt-in and recording uploads require interview consent.
- [x] Users can export JSON data and delete their account and associated assets.
- [x] Private Cloudinary assets are served through authenticated short-lived URLs.
- [x] The UI labels Bharath as an “AI-powered mentor”.

## Current feature modules

Authentication, MongoDB models/seed, onboarding/profile, signed Cloudinary uploads, interview planner, Gemini Live proxy, Bharath prompt/tools, live PCM audio screen, animated avatar fallback, session resumption/compression, mentor-material PDF chunks, structured evaluation/report/progress, student dashboard, and admin controls are implemented in the monorepo.
