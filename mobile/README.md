# AI Interview Studio for Android

This Expo app brings the student-facing web experience to Android and uses the same REST API and interview WebSocket backend as the web frontend.

## Student features

- Sign in, registration with AI disclosure, forgot-password, and reset-password flows.
- Student dashboard with monthly-minute quota, topic progress, recent sessions, and report links.
- Interview history and resume links for active sessions.
- Profile topics: add/remove approved technologies, choose skill level, save a goal, add a custom technology, and upload a profile photo.
- Interview, mentor-class, communication, and mixed practice modes with difficulty, duration, interviewer, and topic selection.
- Live WebSocket interview room with reconnects, typed chat, Android speech-to-text, spoken replies, interviewer switching, raise-hand, focus prompts, mentor notes, and coding-task submissions.
- Evaluation reports with overall/topic scores, communication/problem-solving, strengths, growth areas, mistakes, study plan, and transcript.

The mobile app deliberately does not record session audio. Transcripts continue to be saved and evaluated by the existing backend. Admin controls remain in the web admin dashboard.

## App structure

- `app/(auth)/` — sign in, registration, and password recovery.
- `app/(tabs)/` — dashboard, mentor studio, session history, and profile/topics.
- `app/setup.tsx` — interview and coaching session setup.
- `app/session/[id].tsx` — realtime chat, voice input, coaching notes, and coding tasks.
- `app/report/[interviewId].tsx` — evaluation scores, study plan, and transcript.
- `src/contexts/` — secure session and authentication state.
- `src/lib/` — shared API client, backend URL, and mobile data types.
- `src/components/` — reusable themed controls and layout.

## Backend URL

`src/lib/api.ts` uses `EXPO_PUBLIC_API_URL`, then `NEXT_PUBLIC_API_URL`, then the same deployed API URL configured by `frontend/.env`. Only public API URLs belong in these variables; never add API keys or other secrets to the mobile app.

To target a different backend, create a local `.env` from `.env.example` and set `EXPO_PUBLIC_API_URL`.

### Render CORS and WebSocket origin

Native Android REST requests are not blocked by browser CORS. React Native's Android WebSocket client does send an `Origin` header derived from the WebSocket server URL, and this backend checks it against `ALLOWED_ORIGINS`. On Render, keep your deployed web app origin in `ALLOWED_ORIGINS` and add `https://ai-mockinterview-nf0a.onrender.com` as another comma-separated origin. Keep `WEB_ORIGIN` set to the web app URL for password-reset links.

## Run locally

From the repository root:

```powershell
pnpm install
pnpm --filter mobile start
```

Speech recognition uses a native module, so Expo Go is not sufficient. To build and launch the app locally, use `pnpm --filter mobile android` on a machine with Android Studio and the Android SDK, or create an APK with EAS below.

## Build an installable APK

An Android SDK is not required on the workstation when using EAS cloud builds. Sign in to Expo, configure the project once, and build the `preview` profile:

```powershell
cd mobile
pnpm dlx eas-cli login
pnpm dlx eas-cli build:configure
pnpm run build:android
```

The preview profile in `eas.json` requests an installable APK. EAS returns the APK download URL when the cloud build completes. Set `EXPO_PUBLIC_API_URL` in the EAS build environment if you need to override the production backend.
