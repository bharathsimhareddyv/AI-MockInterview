# AI Mentor Studio by Bharath

This Expo app brings the student-facing web experience to Android and uses the same REST API and interview WebSocket backend as the web frontend.

## Student features

- Atelier light theme (beige & charcoal, Plus Jakarta Sans / Inter / JetBrains Mono), same system as the web app.
- Real-time 3D Avik and Arvi on every screen (intro, landing, login, register, dashboard, mentor, setup, session): they wave, smile, gesture and lip-sync to the spoken voice.
- Sign in, registration with AI disclosure, forgot-password, and reset-password flows.
- Student dashboard with monthly-minute quota, topic progress, recent sessions, and report links.
- Interview history and resume links for active sessions.
- Profile topics: add/remove approved technologies, choose skill level, save a goal, add a custom technology, and upload a profile photo.
- Interview, mentor-class, communication, and mixed practice modes with difficulty, duration, interviewer, and topic selection.
- Live WebSocket interview room with real-time 3D Avik and Arvi (lip-sync, smiles, hand gestures, waves), Android speech-to-text, selectable male/female system voices, typed chat with a floating interviewer preview, session notes with PDF export, reconnects, raise-hand, focus prompts, and coding-task submissions.
- Evaluation reports with overall/topic scores, communication/problem-solving, strengths, growth areas, mistakes, study plan, and transcript.

The mobile app deliberately does not record session audio. Transcripts continue to be saved and evaluated by the existing backend. Admin controls remain in the web admin dashboard.

## App structure

- `app/(auth)/` — sign in, registration, and password recovery.
- `app/(tabs)/` — dashboard, mentor studio, session history, and profile/topics.
- `app/intro.tsx` and `app/landing.tsx` — spoken welcome and full-screen student landing page.
- `app/setup.tsx` — interview and coaching session setup.
- `app/session/[id].tsx` — interviewer stage, floating chat, voice input, notes/PDF export, and coding tasks.
- `app/report/[interviewId].tsx` — evaluation scores, study plan, and transcript.
- `src/contexts/` — secure session and authentication state.
- `src/lib/` — shared API client, backend URL, and mobile data types.
- `src/components/` — reusable themed controls, layout, and the 3D interviewers (Mentor3D, InterviewerAvatar).
- `assets/` — the 3D interviewer models (`avatar/avik.glb`, `avatar/arvi.glb`), the avatar engine and the app logo.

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

## Build an APK locally on Windows

Install JDK 17, Android SDK command-line tools, and CMake 3.30.5, then set `JAVA_HOME` and `ANDROID_HOME` to their installed locations. Android Studio is optional. The local Gradle init script pins native modules to CMake 3.30.5 and shortens native object paths.

On Windows, Ninja can still hit its path limit with a long OneDrive checkout. For this checkout, use a short drive mapping for the repository (skip the `subst` command if `R:` is already mapped to it) and a short pnpm virtual store:

```powershell
# From the repository root
subst R: "$PWD"
pnpm install --force --frozen-lockfile --virtual-store-dir C:\p
Set-Location R:\mobile
npm run build:android
```

This creates a standalone release APK with the JavaScript bundle, signed with the local debug certificate for sideloading. The output is `mobile/android/app/build/outputs/apk/release/app-release.apk`. Use a private release keystore before distributing through an app store. Local builds do not consume EAS cloud-build quota.

EAS Build cannot accept a locally generated APK as an EAS build artifact. To create a downloadable EAS artifact (using cloud-build quota), run `pnpm --filter mobile run build:android:eas`. A locally generated APK can instead be shared or hosted separately.
