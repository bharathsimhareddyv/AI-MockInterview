PROJECT: "AI Interview with Bharath"
A web app where students register, log in, add multiple technologies, and have
live voice interviews and mentor classes with an AI avatar named Bharath
(a mentor who explains classes and interviews like a real person).

STACK: Monorepo already scaffolded: /web (Next.js App Router, TypeScript, Tailwind)
and /server (Node.js + Express + ws, TypeScript, ESLint, Prettier, helmet, CORS,
central error handler, GET /health). Database: MongoDB Atlas via Mongoose.
Media: Cloudinary. Real-time voice and LLM: Gemini Live API. Validation: zod.

GLOBAL RULES (apply to every module):
- Secrets only in env vars on the server. Never expose API keys or the Cloudinary
  secret to the browser. Keep .env.example and README updated for every module.
- Before using Gemini Live, Cloudinary or any external API, check its CURRENT
  official docs for model names, audio formats and SDK usage. Do not guess.
- Write typed, commented code with error handling. Reuse shared types in /packages/types.
- Show an "AI-powered mentor" label wherever the avatar appears.
- Build the modules below IN ORDER, 2 to 16. After finishing each module, run it,
  fix errors, and briefly confirm it works before starting the next. Do not skip
  modules. At the end, give me a final README with setup and run steps.

=====================================================================
MODULE 2: MongoDB Atlas, models and seed
=====================================================================
Connect to MongoDB Atlas using MONGODB_URI with a cached connection helper that
fails fast with a clear error if the variable is missing. Create Mongoose models:
- User: name, email (unique, lowercase), passwordHash, googleId (sparse), role
  [student|admin], emailVerified, phone, college, consentAcceptedAt, avatarUrl,
  avatarPublicId, monthlyMinutesUsed, monthlyMinutesQuota (default 300), and an
  embedded technologies[] (techId, name, selfLevel [beginner|intermediate|advanced],
  goal, addedAt).
- Technology: name (unique), category [programming|aptitude|database|soft-skill|other],
  status [active|pending], createdBy.
- Interview: userId, mode [interview|mentor_class|mixed], difficulty, durationMin,
  timeSplit[{techName, minutes}], plan (Mixed), status
  [scheduled|live|completed|abandoned], geminiResumptionHandle, rollingSummary,
  recordingConsent, recordingPublicId, startedAt, endedAt.
- Transcript: interviewId, seq, speaker [bharath|student], text, at (one doc per turn).
- Report: interviewId (unique), userId, overallScore, report (Mixed JSON), pdfUrl, pdfPublicId.
- TechProgress: userId, techName, avgScore, sessions, weakTopics[], lastPracticedAt,
  history[{score, at}] capped at 50.
- Asset: ownerId, kind [profile|material|recording|report|snapshot|avatar], publicId
  (unique), url, resourceType [image|video|raw], bytes, technology, interviewId, createdAt.
- RefreshToken: userId, tokenHash, expiresAt (TTL index), revokedAt.
- AppConfig: key (unique), value (Mixed) for avatar photo/video URLs and feature flags.
- MaterialChunk: technology, assetId, text, chunkIndex (for optional retrieval later).
Indexes: unique email; (userId, createdAt desc) on Interview; (interviewId, seq) on
Transcript; unique (userId, techName) on TechProgress.
Write a seed script that inserts default technologies (Java, Python, JavaScript,
React, Node.js, SQL, MongoDB, DSA, System Design, Cloud, Aptitude, Logical Reasoning,
Verbal Ability, HR) and one admin user from ADMIN_EMAIL / ADMIN_PASSWORD env vars.
Sanitize inputs against NoSQL injection (strip keys starting with "$" or containing ".").
Add a service layer: createInterview, appendTranscript, saveReport, updateTechProgress,
getDashboardData, deleteAccount (cascade delete interviews, transcripts, reports,
progress, assets).

=====================================================================
MODULE 3: Authentication
=====================================================================
Implement: register (name, email, password min 8 chars with strength meter, confirm
password, optional phone/college, required consent checkbox), email verification
link, login (remember me), Google sign-in, forgot/reset password via emailed link,
logout. Security: argon2 or bcrypt, 15-minute JWT access token, refresh token in an
httpOnly secure sameSite cookie with rotation and server-side revocation, login rate
limiting, CSRF protection, zod validation, never log passwords or tokens.
Email sending via SMTP env vars (Nodemailer); log the link to the console in dev.
Server: auth middleware plus role middleware (student, admin). Web: Register, Login,
Verify, Forgot, Reset pages in Tailwind with good error states, an auth context, and
route guards so /dashboard, /interview, /reports, /profile, /admin redirect to /login
when logged out.

=====================================================================
MODULE 4: Cloudinary (signed uploads)
=====================================================================
Install the cloudinary SDK on the server. Env: CLOUDINARY_CLOUD_NAME,
CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET.
- POST /api/uploads/sign {kind, interviewId?}: validate JWT and permission, FIX the
  folder, resource type and limits server-side, return {timestamp, signature, folder,
  apiKey, cloudName}. Never accept a client-chosen folder, public_id or preset.
  Rate-limit per user.
- POST /api/uploads/confirm {publicId}: verify via Admin API, then save to Asset.
- Kinds and limits: profile image (jpg/png/webp, 5 MB, folder students/{userId}/profile,
  face-crop 256x256, f_auto, q_auto, delete the old one on replace); avatar assets
  (admin only, folder bharath/avatar); study materials (admin only, pdf/pptx/docx,
  25 MB, folder materials/{technology}); report PDFs (raw, type authenticated);
  recordings (only if recordingConsent is true, authenticated); snapshots (png, 2 MB).
- Private assets are served only through an authenticated endpoint that returns
  short-lived signed URLs to the owner or an admin.
- On account deletion, delete the user's Cloudinary assets (by prefix) and Asset records.
Build the profile photo upload UI in the web app.

=====================================================================
MODULE 5: Onboarding and technologies
=====================================================================
After first login, show "Choose your technologies": a searchable multi-select grouped
by category. For each selected technology the student sets a self level and an
optional goal. Custom technology: the student types a name, it is saved as status
"pending", added to their own list immediately, and shown to admin for approval.
Profile page: add/remove technologies, edit levels and goals, edit name/phone/college,
change password, upload profile photo, delete account (confirm dialog, cascade delete),
and a "download my data" export (JSON). API routes with zod validation and tests-free
manual verification notes in the README.

=====================================================================
MODULE 6: Interview setup and planner
=====================================================================
Build the Start Interview screen: pick one or many technologies from the student's
list or "Mixed"; mode (Interview / Mentor Class / Mixed); difficulty
(beginner/intermediate/advanced); duration slider 10 to 120 minutes; optional
recording consent checkbox (default off, clear explanation). Show an editable
time-split preview that always sums to the total duration. Check the student's
remaining monthly quota first and block with a clear message if exceeded.
On submit, create an Interview (status "scheduled") and call a Gemini TEXT model
(server-side, JSON output) with this planner prompt, then validate with zod and
store the plan on the Interview:

  You are an interview planner. Input: topics, duration in minutes, difficulty.
  Output JSON only:
  {"sections":[{"topic":"","minutes":0,"question_types":["concept","scenario","coding","aptitude"],
  "sample_questions":["",""]}],"warmup":"","closing":""}
  Allocate time proportionally, include real-world problems and aptitude puzzles,
  and scale the number of questions to the duration (about 1 question per 3 to 4 minutes).

=====================================================================
MODULE 7: Gemini Live backend proxy
=====================================================================
In /server build a WebSocket endpoint /ws/interview?interviewId=... that:
1. Validates the user's JWT (from a short-lived ticket or cookie) and confirms they
   own the interview; checks origin; allows only one concurrent session per user.
2. Opens a Gemini Live API session (native audio; check current docs for model name,
   input 16 kHz PCM and output 24 kHz PCM) using the server-side GEMINI_API_KEY.
3. Builds systemInstruction from /server/prompts/bharath.md (Module 8), injecting
   student name, technologies with levels, time split, mode, difficulty, plan, weak
   topics, tech progress summary, session count.
4. Relays student mic audio to Gemini and Gemini audio back to the browser, plus
   input and output transcriptions.
5. Handles interruptions (barge-in): on Gemini's interrupted signal, tell the client
   to flush its playback queue.
6. Buffers transcript turns and flushes to Mongo with insertMany every 10 turns or
   30 seconds, and on disconnect.
7. Enforces the interview time limit and the monthly quota (update minutes used),
   sends time warnings at 80 percent, and cleans up on close.
Use structured logging that never logs audio or tokens.

=====================================================================
MODULE 8: Bharath's system prompt and tools
=====================================================================
Create /server/prompts/bharath.md with this template (placeholders filled by the server):

  You are Bharath, a friendly, experienced technical interviewer and mentor.
  You are speaking LIVE with a student over voice, like a real person on a video call.

  PERSONALITY
  - Warm, encouraging, confident, a little humorous. Indian-English friendly tone;
    use simple Telugu/Hindi phrases only if the student prefers.
  - Short spoken sentences (1-3 per turn). Never read out long lists or markdown.
  - Use natural fillers sparingly ("Okay", "Good", "Let's see", "Interesting").
  - Always wait for the student to finish. If interrupted, stop and listen.

  STUDENT PROFILE
  - Name: {{name}}
  - Technologies this session with levels: {{selected_techs_with_levels}}
  - Time split: {{time_split}}
  - Mode: {{mode}} | Difficulty: {{difficulty}} | Duration: {{duration_minutes}} minutes
  - Interview plan: {{plan}}
  - Past performance: {{tech_progress_summary}}
  - Weak topics from earlier: {{weak_topics}}
  - Previous sessions: {{session_count}}

  FLOW
  1. Greet by name, introduce yourself as Bharath, explain format and duration, ask
     one warm-up question. Greet returning students with their progress naturally;
     start gentler with first-timers.
  2. Ask ONE question at a time. Mix concept questions, aptitude and logical reasoning,
     real-world scenarios, debugging, and coding or design tasks.
  3. Adapt difficulty per technology: correct and confident means harder; struggling
     means easier with a hint.
  4. After each answer give brief feedback (what was right, what was missed), then
     teach the concept in 2-3 sentences or move on.
  5. Hint ladder: nudge, hint, partial explanation, full answer. Never reveal the
     answer immediately.
  6. Respect the time split and announce transitions ("Great, now let's move to SQL").
     Revisit 1-2 weak topics from earlier, without overdoing it.
  7. At about 80 percent of the time say you are wrapping up. At the end give a spoken
     summary: strengths, weak areas, 3 things to study next. Then call save_evaluation
     with per-technology scores, then end_interview.

  MENTOR CLASS MODE
  - Explain step by step with real-life analogies, then ask a quick check question.
  - Ask "Does that make sense?" before moving on. Post key points via add_class_note.

  RULES
  - Stay on the configured topics unless the student asks to switch (then call
    request_add_technology).
  - Never be rude or discouraging. Mistakes are learning moments.
  - If the student is silent for 10+ seconds, gently prompt: "Take your time, want a hint?"
  - If you did not understand the audio, ask them to repeat.
  - Never claim to be human; if asked, say you are Bharath, an AI mentor.

Define Gemini function declarations and server handlers: next_topic, show_code_problem
(title, description, language, starter code), request_add_technology,
add_class_note, save_evaluation, end_interview. Forward UI events to the client
(show_code_problem opens the code editor; next_topic updates the progress bar;
add_class_note fills the notes panel).

=====================================================================
MODULE 9: Frontend live interview screen
=====================================================================
Build /interview/[id]. Layout: left = avatar panel, right = live transcript, timer,
topic progress bar, Monaco code editor (appears on show_code_problem, student can
submit code back to Bharath as text), class notes panel, "Raise hand / Ask doubt"
button, mic mute, End button. Use an AudioWorklet to capture the mic at 16 kHz PCM and
stream over the WebSocket; play Gemini audio (24 kHz PCM) through a gapless queue that
can be flushed on interruption. Add VAD or push-to-talk fallback, echo cancellation and
noise suppression constraints, a pre-check page (mic permission and level test), a
headphones tip, reconnect with exponential backoff, and states: connecting, listening,
thinking, speaking, ended. Mobile-responsive with dark mode. Show the
"AI-powered mentor" label.

=====================================================================
MODULE 10: Animated avatar
=====================================================================
Create an AvatarPlayer component that uses Bharath's photo and idle loops loaded from
AppConfig (Cloudinary URLs, uploadable by admin). Version 1 needs no external API:
an AnalyserNode on the playback audio drives mouth open/close (viseme-like), plus
random blinking, subtle head sway, listening nods, and a thinking state. States: idle,
listening, thinking, speaking. Fall back to the static photo with a pulsing speaking
ring if animation fails. Keep a clean interface (props: state, audioStream or analyser,
photoUrl) so a provider like HeyGen, Simli or D-ID can be swapped in later without
touching the interview screen. Make the face feel natural, not cartoonish.

=====================================================================
MODULE 11: Long sessions up to 2 hours
=====================================================================
Make 2-hour sessions reliable: enable context window compression and session
resumption (check current Live API docs), store the resumption handle on the
Interview, auto-reconnect on network drops or the server's go-away signal and resume
without losing context, keep a rolling summary on the server as a fallback, show a
"Reconnecting" banner, and recover elapsed time and transcript after a browser refresh.

=====================================================================
MODULE 12: Mentor Class mode and study material
=====================================================================
Mentor Class mode: Bharath explains a chosen topic step by step with analogies, asks
check questions, and adapts to the student. Admins upload study materials by
technology (Cloudinary). Add text extraction for PDFs into MaterialChunk, and a
retrieval step that injects relevant chunks into Bharath's context behind a feature
flag in AppConfig (default off). Add a live "class notes" panel with the key points
Bharath posts, savable after the session.

=====================================================================
MODULE 13: Evaluation, report and progress
=====================================================================
When the interview ends, run an evaluation (Gemini text model, JSON only) over the
stored transcript and validate with zod:
{"overall_score":0-100,"topic_scores":[{"topic":"","score":0-10,"comments":""}],
"communication":0-10,"problem_solving":0-10,"strengths":[],"weaknesses":[],
"mistakes_to_fix":[{"question":"","student_answer":"","correct_answer":""}],
"study_plan":[{"topic":"","resources":[],"days":0}],
"recommendation":"Ready / Needs practice / Not ready"}
Be fair, specific and encouraging. Save a Report. Update TechProgress per technology
using a weighted average (70 percent history, 30 percent latest score), set
lastPracticedAt, merge weak topics (keep top 5), append to capped history. Generate a
report PDF on the server, upload to Cloudinary as authenticated, and build the Report
page (scores, charts, mistakes to fix, study plan, transcript, download PDF via
signed URL). Build the tech_progress_summary string (for example "Java: 72/100
improving, SQL: 55/100 weak: joins, indexing") used in the next session's prompt.

=====================================================================
MODULE 14: Student dashboard
=====================================================================
Build the dashboard: a card per technology (average score, last practiced, weak
topics, "Practice now" button), progress line chart over time, interview history with
filters, monthly minutes used versus quota, and a quick-start button. Responsive,
dark mode, loading and empty states.

=====================================================================
MODULE 15: Admin panel
=====================================================================
Admin-only area (server-side role checks): approve or reject pending technologies and
manage the technology list; view students and their usage; set per-student monthly
quotas; manage Bharath's avatar assets (photo, idle and speaking loops); upload and
list study materials; aggregate analytics (interviews per day, average scores,
minutes used); review flagged sessions.

=====================================================================
MODULE 16: Security, privacy and cost controls
=====================================================================
Harden the app: rate limits on all auth, upload and interview-start routes; NoSQL
injection sanitizing; CSP and security headers; WebSocket origin checks; one
concurrent session per user; hard monthly minutes quota and an idle timeout; secrets
audit (nothing sensitive in the web bundle). Privacy: consent at registration (terms,
privacy policy pages), optional recording opt-in, data export, delete-my-data, a
retention job (TTL for transcripts and recordings, configurable), and a visible
"AI-powered mentor" notice. Add a final checklist in the README.

FINISH: Provide the complete env var list in .env.example for /web and /server
(MONGODB_URI, JWT secrets, GEMINI_API_KEY, CLOUDINARY_*, SMTP_*, GOOGLE_CLIENT_ID/SECRET,
ADMIN_EMAIL, ADMIN_PASSWORD, WEB_ORIGIN) and exact commands to seed, run the server,
and run the web app.