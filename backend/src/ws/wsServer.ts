/** Authenticated server-to-server Gemini Live bridge. */

import fs from "fs";
import http from "http";
import path from "path";
import { IncomingMessage } from "http";
import { WebSocketServer, WebSocket, RawData } from "ws";
import { Modality, type FunctionDeclaration, type LiveServerMessage, type Session } from "@google/genai";
import { ClientWsMessage, ServerWsMessage } from "@ai-interview/shared";
import { AppConfig, Interview, MaterialChunk, TechProgress, Transcript, User } from "../models";
import { verifyAccessToken } from "../lib/jwt";
import { env } from "../lib/env";
import { generateChatReply, getGeminiClient, getGeminiLiveModel, getRuntimePrimaryProvider, hasAnyChatProvider, isProviderConfigured, loadRuntimeAiSettings, normalizeToEnglish, type ChatTurnMessage } from "../services/aiProvider";
import { PROVIDERS } from "../services/aiProviders";
import { appendTranscript, buildTechProgressSummary } from "../services/interviewService";

/** "Good morning" / "Good afternoon" / "Good evening" in APP_TIMEZONE. */
function timeOfDayGreeting(date = new Date()): string {
  let hour = date.getHours();
  try {
    hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: env.APP_TIMEZONE, hour: "2-digit", hourCycle: "h23" }).format(date));
  } catch { /* invalid timezone: fall back to server time */ }
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
}

/** How every session opens: a time-of-day hello by name, a quick "how are you", then the plan. */
function openingGreeting(speakerName: string, studentName: string): string {
  const first = studentName.trim().split(/s+/)[0] || "there";
  return `Open with a warm, natural greeting: say "${timeOfDayGreeting()}, ${first}!", introduce yourself as ${speakerName}, and ask how they are doing today. Keep it to two or three short sentences.`;
}

const PROACTIVE_ROTATE_MS = 8 * 60_000; // Reconnect proactively before Live session timeout
const MAX_GEMINI_RECONNECT_ATTEMPTS = 8;
const RECONNECT_BASE_DELAY_MS = 1_000;
const RECONNECT_MAX_DELAY_MS = 15_000;
const MAX_CONCURRENT_LIVE_SESSIONS = 200;

type InterviewerChoice = "panel" | "male" | "female";

interface WsClientContext {
  interviewId: string | null;
  userId: string | null;
  providerMode: "live_audio" | "chat_tts";
  interviewer: InterviewerChoice;
  voiceName: "Charon" | "Aoede";
  promptTemplate: string;
  geminiSession: Session | null;
  systemInstruction: string;
  chatHistory: ChatTurnMessage[];
  msgQueue: Promise<void>;
  resumptionHandle?: string;
  setupCompleteReceived: boolean;
  isReconnectingGemini: boolean;
  geminiReconnectAttempt: number;
  geminiReconnectTimer?: NodeJS.Timeout;
  proactiveRotateTimer?: NodeJS.Timeout;
  endAfterTurnTimer?: NodeJS.Timeout;
  endAfterTurn: boolean;
  transcriptSeq: number;
  activeSpeaker: "bharath" | "student" | null;
  activeText: string;
  pendingTranscript: Array<{ seq: number; speaker: "bharath" | "student"; text: string }>;
  flushTimer?: NodeJS.Timeout;
  activeElapsedMs: number;
  lastLimitTickAt: number;
  durationMin?: number;
  closed: boolean;
  superseded: boolean;
  lastActivityAt?: number;
  warnedAt80?: boolean;
  limitTimer?: NodeJS.Timeout;
  endRequested: boolean;
  /** Last time the model was told how much session time is left. */
  lastTimeCheckAt?: number;
  timeUpSent?: boolean;
}

// ───────────────────────── session clock ─────────────────────────
// The model has no clock of its own, so it used to "finish" after a few
// questions and call end_interview minutes early. The server now owns time:
// it tells the model how much is left and refuses early end_interview calls.
function sessionElapsedMs(ctx: WsClientContext): number {
  const active = ctx.providerMode === "chat_tts" || (Boolean(ctx.geminiSession) && !ctx.isReconnectingGemini);
  return ctx.activeElapsedMs + (active ? Math.max(0, Date.now() - ctx.lastLimitTickAt) : 0);
}

function sessionTime(ctx: WsClientContext) {
  const total = ctx.durationMin ?? 0;
  const used = sessionElapsedMs(ctx) / 60_000;
  return { total, used, left: Math.max(0, total - used) };
}

function timeContextLine(ctx: WsClientContext): string {
  const { total, used, left } = sessionTime(ctx);
  if (!total) return "";
  const guidance = left > Math.max(2, total * 0.2)
    ? "Keep the session going with the next question or concept. Do NOT summarise, say goodbye, or call end_interview yet."
    : left > 1
      ? "Start wrapping up: finish the current question, then give the spoken summary."
      : "Time is up: give the final spoken summary now, then call end_interview.";
  return `[Session clock — system note, not said by the student] ${used.toFixed(1)} of ${total} minutes used, about ${Math.ceil(left)} minute(s) remain. ${guidance}`;
}

// Explicit requests only ("end the interview", "stop the session", "let's stop here").
// Phrases like "I'm done" usually mean "done with this answer", so they don't count.
const END_REQUEST_RE = /\b(end|stop|finish|quit|close)\b[^.?!]{0,25}\b(interview|session|class|mock)\b|\blet'?s (stop|end|finish)( here| now| for today)?\b/i;

function studentAskedToEnd(ctx: WsClientContext): boolean {
  const lastStudent = [...ctx.chatHistory].reverse().find((turn) => turn.role === "user");
  return Boolean(lastStudent && END_REQUEST_RE.test(lastStudent.text));
}

/** end_interview is honoured only near the end, or when the student asked to stop. */
function mayEndNow(ctx: WsClientContext): boolean {
  const { total, used } = sessionTime(ctx);
  return !total || used >= total * 0.9 || studentAskedToEnd(ctx) || Boolean(ctx.timeUpSent);
}

const activeUsers = new Map<string, { ws: WebSocket; ctx: WsClientContext }>();
const activeSessionSlots = new Set<WsClientContext>();
const promptCandidates = [
  path.join(__dirname, "../../prompts/bharath.md"),
  path.join(__dirname, "../../../../backend/prompts/bharath.md"),
  path.join(process.cwd(), "prompts/bharath.md"),
  path.join(process.cwd(), "backend/prompts/bharath.md"),
];
const promptPath = promptCandidates.find((candidate) => fs.existsSync(candidate));
const bharathPrompt = promptPath
  ? fs.readFileSync(promptPath, "utf8")
  : "You are Avik, a warm AI-powered interview mentor. Ask one question at a time and give concise feedback.";

const toolDeclarations: FunctionDeclaration[] = [
  { name: "next_topic", description: "Move to the next configured interview topic.", parameters: { type: "object", properties: { topic: { type: "string" } }, required: ["topic"] } as any },
  { name: "show_code_problem", description: "Open a coding problem in the student's editor.", parameters: { type: "object", properties: { title: { type: "string" }, description: { type: "string" }, language: { type: "string" }, starter_code: { type: "string" } }, required: ["title", "description", "language", "starter_code"] } as any },
  { name: "request_add_technology", description: "Request adding a technology to this session.", parameters: { type: "object", properties: { technology: { type: "string" } }, required: ["technology"] } as any },
  { name: "add_class_note", description: "Add a concise note to the live class notes panel.", parameters: { type: "object", properties: { note: { type: "string" } }, required: ["note"] } as any },
  { name: "save_evaluation", description: "Save the final evaluation after the session ends.", parameters: { type: "object", properties: { evaluation: { type: "object" } }, required: ["evaluation"] } as any },
  { name: "end_interview", description: "End the current interview.", parameters: { type: "object", properties: {} } as any },
];

export function createWsServer(server: http.Server): WebSocketServer {
  const wss = new WebSocketServer({ server, path: "/ws/interview" });
  wss.on("connection", (ws, req) => {
    const ctx: WsClientContext = {
      interviewId: null,
      userId: null,
      providerMode: "live_audio",
      interviewer: "panel",
      voiceName: "Charon",
      promptTemplate: "",
      geminiSession: null,
      systemInstruction: "",
      chatHistory: [],
      msgQueue: Promise.resolve(),
      setupCompleteReceived: false,
      isReconnectingGemini: false,
      geminiReconnectAttempt: 0,
      endAfterTurn: false,
      transcriptSeq: 0,
      activeSpeaker: null,
      activeText: "",
      pendingTranscript: [],
      activeElapsedMs: 0,
      lastLimitTickAt: Date.now(),
      closed: false,
      superseded: false,
      endRequested: false,
    };

    ws.on("message", (data, isBinary) => void handleMessage(ws, ctx, data, isBinary));
    ws.on("close", (code, reason) => {
      console.warn("[ClientWS] onclose:", { code, reason: reason.toString(), interviewId: ctx.interviewId });
      void cleanup(ws, ctx);
    });
    ws.on("error", (error) => console.error("[ClientWS] onerror:", error.message));

    if (!isAllowedOrigin(req)) {
      sendError(ws, "ORIGIN_DENIED", "Origin is not allowed");
      ws.close(1008, "Origin denied");
    }
  });
  console.log("🔌 WebSocket server ready on /ws/interview");
  return wss;
}

function isAllowedOrigin(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  return !origin || env.ALLOWED_ORIGINS.includes(origin);
}

function sendJson(ws: WebSocket, payload: ServerWsMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

async function handleMessage(ws: WebSocket, ctx: WsClientContext, raw: RawData, isBinary: boolean): Promise<void> {
  if (isBinary) {
    sendError(ws, "INVALID_MESSAGE", "Send JSON envelopes with base64 PCM audio");
    return;
  }

  let msg: ClientWsMessage;
  try {
    msg = JSON.parse(raw.toString()) as ClientWsMessage;
  } catch {
    sendError(ws, "PARSE_ERROR", "Invalid JSON");
    return;
  }

  if (msg.type === "START_SESSION") {
    await startSession(ws, ctx, msg);
    return;
  }

  if (!ctx.interviewId) {
    sendError(ws, "UNAUTHORIZED", "Start a session first");
    return;
  }

  if (msg.type === "AUDIO_CHUNK") {
    if (msg.sampleRate !== 16000) {
      sendError(ws, "INVALID_AUDIO", "Audio must be 16 kHz PCM");
      return;
    }
    if (ctx.providerMode !== "live_audio" || !ctx.geminiSession || ctx.isReconnectingGemini) return;
    ctx.geminiSession.sendRealtimeInput({ audio: { data: msg.audioBase64, mimeType: "audio/pcm;rate=16000" } });
    ctx.lastActivityAt = Date.now();
  } else if (msg.type === "END_SESSION") {
    ctx.endRequested = true;
    await cleanup(ws, ctx);
    if (ws.readyState === WebSocket.OPEN) {
      sendJson(ws, { type: "SESSION_ENDED", sessionId: msg.sessionId });
      ws.close(1000, "Session ended");
    }
  } else if (msg.type === "TEXT_TURN") {
    if (!msg.text.trim() || msg.text.length > 4000) {
      sendError(ws, "INVALID_TEXT", "Text turn must be between 1 and 4000 characters");
      return;
    }
    const cleanText = msg.text.trim();
    ctx.lastActivityAt = Date.now();
    appendStreamingTranscript(ctx, "student", cleanText, true);

    if (ctx.providerMode === "chat_tts") {
      await runFallbackChatTurn(ws, ctx);
      return;
    }

    if (!ctx.geminiSession || ctx.isReconnectingGemini) {
      if (hasAnyChatProvider()) {
        await switchToChatFallback(ws, ctx, "Gemini Live reconnecting — answering in chat mode");
        await runFallbackChatTurn(ws, ctx);
        return;
      }
      sendError(ws, "RECONNECTING", "Session is reconnecting; please retry in a moment");
      return;
    }
    ctx.geminiSession.sendClientContent({ turns: [{ role: "user", parts: [{ text: cleanText }] }], turnComplete: true });
  } else if (msg.type === "SET_INTERVIEWER") {
    await switchInterviewerVoice(ws, ctx, msg.interviewer);
  } else {
    sendError(ws, "UNKNOWN_MSG_TYPE", "Unrecognised message type");
  }
}

function applyInterviewerPersona(template: string, interviewer: InterviewerChoice): string {
  const persona =
    interviewer === "female"
      ? "Arvi"
      : interviewer === "male"
      ? "Avik"
        : "Avik (speaking alongside Arvi on the interview panel)";
  const shortName = interviewer === "female" ? "Arvi" : "Avik";
  return template
    .replaceAll("{{interviewer_persona}}", persona)
    .replaceAll("{{interviewer_name}}", shortName);
}

async function switchInterviewerVoice(ws: WebSocket, ctx: WsClientContext, nextInterviewer: InterviewerChoice): Promise<void> {
  ctx.interviewer = nextInterviewer;
  const nextVoice: "Charon" | "Aoede" = nextInterviewer === "female" ? "Aoede" : "Charon";
  if (ctx.promptTemplate) {
    ctx.systemInstruction = applyInterviewerPersona(ctx.promptTemplate, nextInterviewer);
  }

  if (ctx.providerMode !== "live_audio") return;

  const label =
    nextInterviewer === "female"
      ? "Arvi (female interviewer)"
      : nextInterviewer === "male"
        ? "Avik (male interviewer)"
        : "both Avik and Arvi (panel)";

  if (nextVoice === ctx.voiceName && ctx.geminiSession && !ctx.isReconnectingGemini) {
    ctx.geminiSession.sendClientContent({
      turns: [{ role: "user", parts: [{ text: `The student selected ${label}. Continue naturally in English as ${nextInterviewer === "female" ? "Arvi" : "Avik"}.` }] }],
      turnComplete: true,
    });
    return;
  }

  // Voice gender changed: open a fresh Live session with the new prebuilt voice while preserving chat history.
  ctx.voiceName = nextVoice;
  ctx.isReconnectingGemini = true;
  ctx.resumptionHandle = undefined;
  const oldSession = ctx.geminiSession;
  ctx.geminiSession = null;
  try {
    oldSession?.close();
  } catch {
    /* ignore */
  }

  sendJson(ws, { type: "RECONNECTING", attempt: 1, maxAttempts: MAX_GEMINI_RECONNECT_ATTEMPTS, reason: `Switching voice to ${nextInterviewer === "female" ? "Arvi" : "Avik"}` });
  try {
    const newSession = await openGeminiSession(ws, ctx);
    if (ctx.closed || ws.readyState !== WebSocket.OPEN) {
      newSession.close();
      return;
    }
    ctx.geminiSession = newSession;
    ctx.isReconnectingGemini = false;
    const recentContext = ctx.chatHistory.slice(-8).map((t) => `${t.role === "assistant" ? "Interviewer" : "Candidate"}: ${t.text}`).join("\n");
    newSession.sendClientContent({
      turns: [{
        role: "user",
        parts: [{
          text: recentContext
            ? `Continue the session now as ${label} in English only. Here is the recent conversation so you do not repeat yourself:\n${recentContext}`
            : `Greet the candidate warmly as ${label} in English only and continue the session.`,
        }],
      }],
      turnComplete: true,
    });
    if (ctx.interviewId) {
      sendJson(ws, { type: "SESSION_RESUMED", sessionId: ctx.interviewId });
    }
  } catch (err) {
    console.error("[VoiceSwitch] Failed:", err);
    ctx.isReconnectingGemini = false;
    scheduleGeminiReconnect(ws, ctx, err instanceof Error ? err.message : "Voice switch failed");
  }
}

async function startSession(ws: WebSocket, ctx: WsClientContext, msg: Extract<ClientWsMessage, { type: "START_SESSION" }>): Promise<void> {
  try {
    const jwt = verifyAccessToken(msg.token);
    const interview = await Interview.findOne({ _id: msg.sessionId, userId: jwt.sub, status: { $in: ["scheduled", "live"] } }).lean();
    const user = await User.findById(jwt.sub).lean();
    if (!interview || !user) {
      sendError(ws, "FORBIDDEN", "Interview not found or not owned by this user");
      ws.close(1008, "Forbidden");
      return;
    }

    const existing = activeUsers.get(jwt.sub);
    if (existing && existing.ws !== ws) {
      const sameInterview = existing.ctx.interviewId === msg.sessionId;
      if (existing.ws.readyState !== WebSocket.OPEN || sameInterview) {
        existing.ctx.superseded = true;
        if (existing.ws.readyState === WebSocket.OPEN) {
          existing.ws.close(4000, "Superseded by new connection");
        }
        await cleanup(existing.ws, existing.ctx);
      } else {
        sendError(ws, "SESSION_ALREADY_ACTIVE", "Only one live interview session is allowed per user");
        ws.close(1008, "Session already active");
        return;
      }
    }

    if (!activeSessionSlots.has(ctx)) {
      if (activeSessionSlots.size >= MAX_CONCURRENT_LIVE_SESSIONS) {
        sendError(ws, "SERVER_CAPACITY", "The live mentor is at capacity. Please try again shortly.");
        ws.close(1013, "Live mentor at capacity");
        return;
      }
      activeSessionSlots.add(ctx);
    }

    const reserved = interview.status === "live" ? user : await User.findOneAndUpdate(
      { _id: jwt.sub, monthlyMinutesUsed: user.monthlyMinutesUsed, $expr: { $lte: [{ $add: ["$monthlyMinutesUsed", interview.durationMin] }, "$monthlyMinutesQuota"] } },
      { $inc: { monthlyMinutesUsed: interview.durationMin } },
      { new: true },
    ).lean();
    if (!reserved) {
      activeSessionSlots.delete(ctx);
      sendError(ws, "QUOTA_EXCEEDED", "Your monthly interview-minute quota is exhausted");
      ws.close(1008, "Quota exceeded");
      return;
    }
    if (ctx.closed || ws.readyState !== WebSocket.OPEN) {
      activeSessionSlots.delete(ctx);
      return;
    }

    ctx.interviewId = String(interview._id);
    ctx.userId = jwt.sub;
    ctx.interviewer = msg.interviewer ?? "panel";
    ctx.voiceName = ctx.interviewer === "female" ? "Aoede" : "Charon";
    ctx.durationMin = interview.durationMin;
    ctx.activeElapsedMs = 0;
    ctx.lastLimitTickAt = Date.now();
    ctx.lastTimeCheckAt = Date.now();
    ctx.timeUpSent = false;
    ctx.lastLimitTickAt = Date.now();
    ctx.lastActivityAt = Date.now();
    ctx.resumptionHandle = interview.geminiResumptionHandle || undefined;
    activeUsers.set(jwt.sub, { ws, ctx });

    const [techNames, existingTurns] = [
      user.technologies.map((technology) => technology.name),
      await Transcript.find({ interviewId: interview._id }).sort({ seq: -1 }).limit(1).lean(),
    ];
    if (ctx.closed || ws.readyState !== WebSocket.OPEN) return;
    ctx.transcriptSeq = existingTurns[0]?.seq ?? 0;

    const [progressSummary, weakProgress, sessionCount, ragEnabled] = await Promise.all([
      buildTechProgressSummary(jwt.sub, techNames),
      TechProgress.find({ userId: jwt.sub, techName: { $in: techNames } }).select("weakTopics").lean(),
      Interview.countDocuments({ userId: jwt.sub, status: "completed" }),
      AppConfig.findOne({ key: "mentorRagEnabled" }).lean(),
    ]);
    if (ctx.closed || ws.readyState !== WebSocket.OPEN) return;
    const materialChunks = ragEnabled?.value === true
      ? await MaterialChunk.find({ technology: { $in: techNames } }).sort({ chunkIndex: 1 }).limit(8).lean()
      : [];
    if (ctx.closed || ws.readyState !== WebSocket.OPEN) return;
    const materialContext = materialChunks.map((chunk) => `[${chunk.technology}] ${chunk.text}`).join("\n").slice(0, 9000) || "No additional study material loaded.";
    const weakTopics = Array.from(new Set(weakProgress.flatMap((item) => item.weakTopics))).slice(0, 8).join(", ") || "None recorded";

    ctx.promptTemplate = bharathPrompt
      .replaceAll("{{name}}", user.name)
      .replaceAll("{{selected_techs_with_levels}}", user.technologies.map((technology) => `${technology.name} (${technology.selfLevel})`).join(", "))
      .replaceAll("{{time_split}}", JSON.stringify(interview.timeSplit))
      .replaceAll("{{mode}}", interview.mode)
      .replaceAll("{{difficulty}}", interview.difficulty)
      .replaceAll("{{duration_minutes}}", String(interview.durationMin))
      .replaceAll("{{plan}}", JSON.stringify(interview.plan ?? {}))
      .replaceAll("{{tech_progress_summary}}", progressSummary)
      .replaceAll("{{weak_topics}}", weakTopics)
      .replaceAll("{{session_count}}", String(sessionCount))
      .replaceAll("{{material_context}}", materialContext);
    ctx.systemInstruction = applyInterviewerPersona(ctx.promptTemplate, ctx.interviewer);

    const isResuming = Boolean(ctx.resumptionHandle) || ctx.transcriptSeq > 0;
    // Re-read admin settings so dashboard changes apply to the next session.
    await loadRuntimeAiSettings();
    const primaryProvider = getRuntimePrimaryProvider();
    // Only Gemini supports native live voice; every other provider runs in
    // chat mode with the device reading replies aloud.
    const preferChat = primaryProvider !== "gemini" || !getGeminiClient() || !isProviderConfigured("gemini");

    if (preferChat && hasAnyChatProvider()) {
      ctx.providerMode = "chat_tts";
    } else {
      try {
        const session = await openGeminiSession(ws, ctx);
        if (ctx.closed || ws.readyState !== WebSocket.OPEN) {
          try {
            session.close();
          } catch {
            /* ignore */
          }
          return;
        }
        ctx.geminiSession = session;
        ctx.providerMode = "live_audio";
      } catch (liveErr) {
        if (!hasAnyChatProvider()) throw liveErr;
        console.warn("[AI Failover] Gemini Live failed on start; falling back to chat providers:", liveErr);
        ctx.providerMode = "chat_tts";
      }
    }

    await Interview.updateOne(
      { _id: interview._id },
      { status: "live", startedAt: interview.startedAt ?? new Date() },
    );

    ctx.flushTimer = setInterval(() => void flushTranscript(ctx), 30_000);
    ctx.limitTimer = setInterval(() => {
      if (!ctx.durationMin || ctx.closed) return;
      const now = Date.now();
      const active = ctx.providerMode === "chat_tts" || (Boolean(ctx.geminiSession) && !ctx.isReconnectingGemini);
      if (active) {
        ctx.activeElapsedMs += Math.max(0, now - ctx.lastLimitTickAt);
      }
      ctx.lastLimitTickAt = now;
      const elapsed = ctx.activeElapsedMs / 60_000;
      // Hard stop 90s after time is up, in case the closing summary never finishes.
      if (elapsed >= ctx.durationMin + 1.5) {
        ctx.endRequested = true;
        void cleanup(ws, ctx);
        return;
      }
      if (elapsed >= ctx.durationMin && !ctx.timeUpSent) {
        ctx.timeUpSent = true;
        void requestClosingSummary(ws, ctx);
        return;
      }
      if (!ctx.warnedAt80 && elapsed >= ctx.durationMin * 0.8) {
        ctx.warnedAt80 = true;
        sendJson(ws, { type: "TIME_WARNING", minutesRemaining: Math.ceil(ctx.durationMin - elapsed) });
      }
      if (ctx.lastActivityAt && now - ctx.lastActivityAt > 10 * 60_000) {
        sendError(ws, "IDLE_TIMEOUT", "The session ended after 10 minutes without activity");
        ctx.endRequested = true;
        void cleanup(ws, ctx);
      }
    }, 10_000);

    if (ctx.providerMode === "live_audio" && ctx.geminiSession) {
      sendJson(ws, { type: "PROVIDER_STATUS", provider: "gemini", mode: "live_audio" });
      if (!isResuming) {
        const speakerName = ctx.interviewer === "female" ? "Arvi" : "Avik";
        const openingPrompt =
          interview.mode === "communication"
            ? `Begin the communication coaching session now in English only. ${openingGreeting(speakerName, user.name)} Then explain that you will help them improve spoken clarity, confidence, and phrasing, and invite them to introduce themselves or pick a communication topic.`
            : `Begin the session now in English only. ${openingGreeting(speakerName, user.name)} Then mention the topics configured for today, and invite them to either tell you which concept they want to focus on or answer your quick warm-up question.`;
        ctx.geminiSession.sendClientContent({
          turns: [{
            role: "user",
            parts: [{ text: openingPrompt }],
          }],
          turnComplete: true,
        });
      } else if (!ctx.resumptionHandle) {
        const recentTurns = await Transcript.find({ interviewId: interview._id }).sort({ seq: -1 }).limit(8).lean();
        const summaryLines = recentTurns.reverse().map((turn) => `${turn.speaker === "bharath" ? "Avik" : "Candidate"}: ${turn.text}`).join("\n");
        ctx.geminiSession.sendClientContent({
          turns: [{
            role: "user",
            parts: [{ text: `We reconnected after a brief network drop. Continue smoothly without re-introducing yourself. Recent conversation:\n${summaryLines}` }],
          }],
          turnComplete: true,
        });
      }
      sendJson(ws, { type: "SESSION_READY", sessionId: msg.sessionId, resumed: isResuming });
    } else {
      sendJson(ws, {
        type: "PROVIDER_STATUS",
        provider: primaryProvider,
        mode: "chat_tts",
        message: preferChat ? `Running on ${PROVIDERS[primaryProvider].label} (chat + device voice)` : "Gemini Live unavailable — running in chat fallback mode",
      });
      sendJson(ws, { type: "SESSION_READY", sessionId: msg.sessionId, resumed: isResuming });
      if (!isResuming) {
        ctx.chatHistory.push({
          role: "user",
          text: `Begin the session now. ${openingGreeting(ctx.interviewer === "female" ? "Arvi" : "Avik", user.name)} Then mention the topics configured for today, and invite them to choose a concept or answer your warm-up question.`,
        });
        await runFallbackChatTurn(ws, ctx);
      } else {
        const recentTurns = await Transcript.find({ interviewId: interview._id }).sort({ seq: -1 }).limit(8).lean();
        for (const turn of recentTurns.reverse()) {
          ctx.chatHistory.push({ role: turn.speaker === "bharath" ? "assistant" : "user", text: turn.text });
        }
      }
    }
  } catch (error) {
    activeSessionSlots.delete(ctx);
    console.error("[SessionStart] Failed:", error);
    sendError(ws, "SESSION_START_FAILED", error instanceof Error ? error.message : "Could not start live session");
    ws.close(1011, "Session start failed");
  }
}

async function openGeminiSession(ws: WebSocket, ctx: WsClientContext): Promise<Session> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error("GEMINI_API_KEY is not configured");
  }
  if (ctx.proactiveRotateTimer) {
    clearTimeout(ctx.proactiveRotateTimer);
    ctx.proactiveRotateTimer = undefined;
  }
  ctx.setupCompleteReceived = false;

  let sessionRef: Session | null = null;
  const session = await ai.live.connect({
    model: getGeminiLiveModel(),
    config: {
      responseModalities: [Modality.AUDIO],
      systemInstruction: ctx.systemInstruction,
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: ctx.voiceName } }, languageCode: "en-US" },
      enableAffectiveDialog: true,
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      realtimeInputConfig: {
        automaticActivityDetection: {
          silenceDurationMs: 500,
          prefixPaddingMs: 150,
        },
      },
      sessionResumption: ctx.resumptionHandle ? { handle: ctx.resumptionHandle } : {},
      contextWindowCompression: { slidingWindow: {} },
      tools: [{ functionDeclarations: toolDeclarations }],
    },
    callbacks: {
      onopen: () => {
        console.info("[GeminiLive] onopen", { interviewId: ctx.interviewId, resumed: Boolean(ctx.resumptionHandle) });
      },
      onmessage: (message) => {
        // Voice and barge-in flushes go out immediately; only transcript /
        // bookkeeping work is serialised (it may await a translation call).
        forwardRealtimeAudio(ws, message);
        ctx.msgQueue = ctx.msgQueue
          .then(() => handleGeminiMessage(ws, ctx, message))
          .catch((err) => console.error("[GeminiLive] message handler error:", err));
      },
      onerror: (event) => {
        console.error("[GeminiLive] onerror:", {
          interviewId: ctx.interviewId,
          message: event?.message ?? "Unknown error",
          error: event?.error,
        });
      },
      onclose: (event) => {
        console.warn("[GeminiLive] onclose:", {
          interviewId: ctx.interviewId,
          code: event?.code ?? null,
          reason: event?.reason ?? "",
          wasClean: event?.wasClean ?? false,
        });
        // Ignore close events for old/swapped sessions or intentionally ended sessions.
        if (ctx.closed || ctx.endRequested || ctx.superseded || !sessionRef || ctx.geminiSession !== sessionRef) {
          return;
        }
        // Clear stale/invalid resumption handles so reconnect starts fresh instead of looping on 1007.
        if (!ctx.setupCompleteReceived || event?.code === 1007 || /handle/i.test(event?.reason ?? "")) {
          ctx.resumptionHandle = undefined;
          if (ctx.interviewId) {
            void Interview.updateOne({ _id: ctx.interviewId }, { $unset: { geminiResumptionHandle: 1 } }).catch(() => undefined);
          }
        }
        ctx.geminiSession = null;
        scheduleGeminiReconnect(ws, ctx, event?.reason || `Connection closed (${event?.code ?? "unknown"})`);
      },
    },
  });

  sessionRef = session;
  return session;
}

function scheduleProactiveRotate(ws: WebSocket, ctx: WsClientContext): void {
  if (ctx.proactiveRotateTimer) clearTimeout(ctx.proactiveRotateTimer);
  ctx.proactiveRotateTimer = setTimeout(() => {
    void proactiveReconnectGemini(ws, ctx, "Refreshing live connection before session limit");
  }, PROACTIVE_ROTATE_MS);
}

async function proactiveReconnectGemini(ws: WebSocket, ctx: WsClientContext, reason: string): Promise<void> {
  if (ctx.closed || ctx.endRequested || ctx.superseded || ctx.isReconnectingGemini) return;
  ctx.isReconnectingGemini = true;
  if (ctx.proactiveRotateTimer) {
    clearTimeout(ctx.proactiveRotateTimer);
    ctx.proactiveRotateTimer = undefined;
  }

  sendJson(ws, { type: "RECONNECTING", attempt: 1, maxAttempts: MAX_GEMINI_RECONNECT_ATTEMPTS, reason });
  const oldSession = ctx.geminiSession;
  try {
    const newSession = await openGeminiSession(ws, ctx);
    ctx.geminiSession = newSession;
    ctx.isReconnectingGemini = false;
    try {
      oldSession?.close();
    } catch {
      /* ignore old session close errors */
    }
    if (ctx.interviewId) {
      sendJson(ws, { type: "SESSION_RESUMED", sessionId: ctx.interviewId });
    }
  } catch (error) {
    console.error("[GeminiLive] Proactive reconnect failed:", error);
    ctx.isReconnectingGemini = false;
    ctx.geminiSession = null;
    try {
      oldSession?.close();
    } catch {
      /* ignore */
    }
    scheduleGeminiReconnect(ws, ctx, error instanceof Error ? error.message : "Reconnect failed");
  }
}

function scheduleGeminiReconnect(ws: WebSocket, ctx: WsClientContext, reason: string): void {
  if (ctx.closed || ctx.endRequested || ctx.superseded || ctx.isReconnectingGemini) return;
  if (ctx.geminiReconnectAttempt >= MAX_GEMINI_RECONNECT_ATTEMPTS) {
    if (hasAnyChatProvider()) {
      void switchToChatFallback(ws, ctx, `Gemini Live disconnected (${reason}) — switched to chat fallback`);
      return;
    }
    sendError(ws, "GEMINI_CLOSED", `Gemini Live disconnected and could not reconnect after ${MAX_GEMINI_RECONNECT_ATTEMPTS} attempts (${reason}).`);
    return;
  }

  ctx.isReconnectingGemini = true;
  const attempt = ++ctx.geminiReconnectAttempt;
  const delayMs = Math.min(RECONNECT_BASE_DELAY_MS * 2 ** (attempt - 1), RECONNECT_MAX_DELAY_MS);
  console.info("[GeminiLive] Scheduling reconnect", { interviewId: ctx.interviewId, attempt, delayMs, hasHandle: Boolean(ctx.resumptionHandle) });
  sendJson(ws, { type: "RECONNECTING", attempt, maxAttempts: MAX_GEMINI_RECONNECT_ATTEMPTS, reason });

  if (ctx.geminiReconnectTimer) clearTimeout(ctx.geminiReconnectTimer);
  ctx.geminiReconnectTimer = setTimeout(() => {
    void (async () => {
      if (ctx.closed || ctx.endRequested || ctx.superseded) {
        ctx.isReconnectingGemini = false;
        return;
      }
      try {
        const newSession = await openGeminiSession(ws, ctx);
        ctx.geminiSession = newSession;
        ctx.isReconnectingGemini = false;
        if (ctx.interviewId) {
          sendJson(ws, { type: "SESSION_RESUMED", sessionId: ctx.interviewId });
        }
      } catch (error) {
        console.error("[GeminiLive] Reconnect attempt failed:", { attempt, error });
        ctx.isReconnectingGemini = false;
        scheduleGeminiReconnect(ws, ctx, error instanceof Error ? error.message : "Reconnect failed");
      }
    })();
  }, delayMs);
}

/**
 * Forward interviewer audio and interruption flushes to the browser as soon as
 * Gemini sends them. Kept out of the ordered message queue so a slow transcript
 * translation (normalizeToEnglish) can never delay the voice.
 */
function forwardRealtimeAudio(ws: WebSocket, message: LiveServerMessage): void {
  const content = message.serverContent;
  if (!content) return;
  if (content.interrupted) sendJson(ws, { type: "AUDIO_FLUSH" });
  for (const part of content.modelTurn?.parts ?? []) {
    if (part.inlineData?.data && (!part.inlineData.mimeType || part.inlineData.mimeType.startsWith("audio/"))) {
      const rateMatch = part.inlineData.mimeType?.match(/rate=(\d+)/);
      const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
      sendJson(ws, { type: "AUDIO_RESPONSE", audioBase64: part.inlineData.data, sampleRate });
    }
  }
}

async function handleGeminiMessage(ws: WebSocket, ctx: WsClientContext, message: LiveServerMessage): Promise<void> {
  if (message.setupComplete) {
    ctx.setupCompleteReceived = true;
    ctx.geminiReconnectAttempt = 0;
    scheduleProactiveRotate(ws, ctx);
  }

  const content = message.serverContent;

  if (content?.interrupted) {
    commitActiveTranscript(ctx); // AUDIO_FLUSH already sent by forwardRealtimeAudio
  }

  if (content?.inputTranscription?.text) {
    const rawText = content.inputTranscription.text;
    const text = await normalizeToEnglish(rawText);
    const isFinal = Boolean(content.inputTranscription.finished);
    appendStreamingTranscript(ctx, "student", text, isFinal);
    sendJson(ws, { type: "TRANSCRIPT_CHUNK", role: "user", text, isFinal });
  }

  if (content?.outputTranscription?.text) {
    const rawText = content.outputTranscription.text;
    const text = await normalizeToEnglish(rawText);
    const isFinal = Boolean(content.outputTranscription.finished);
    appendStreamingTranscript(ctx, "bharath", text, isFinal);
    sendJson(ws, { type: "TRANSCRIPT_CHUNK", role: "assistant", text, isFinal });
  }

  if (content?.turnComplete || content?.generationComplete) {
    commitActiveTranscript(ctx);
    const lastTurn = ctx.chatHistory[ctx.chatHistory.length - 1];
    if (content?.turnComplete && !ctx.endAfterTurn && lastTurn?.role === "assistant" && studentAskedToEnd(ctx)) {
      ctx.endAfterTurn = true;
    }
    if (content?.turnComplete && ctx.geminiSession && !ctx.endAfterTurn && ctx.durationMin && Date.now() - (ctx.lastTimeCheckAt ?? 0) > 120_000) {
      ctx.lastTimeCheckAt = Date.now();
      try {
        ctx.geminiSession.sendClientContent({ turns: [{ role: "user", parts: [{ text: timeContextLine(ctx) }] }], turnComplete: false });
      } catch {
        /* best effort */
      }
    }
    if (ctx.endAfterTurn && !ctx.closed) {
      ctx.endAfterTurn = false;
      ctx.endRequested = true;
      await cleanup(ws, ctx);
      if (ws.readyState === WebSocket.OPEN) ws.close(1000, "Interview completed");
      return;
    }
  }

  if (message.sessionResumptionUpdate?.newHandle && message.sessionResumptionUpdate.resumable !== false) {
    ctx.resumptionHandle = message.sessionResumptionUpdate.newHandle;
    if (ctx.interviewId) {
      await Interview.updateOne({ _id: ctx.interviewId }, { geminiResumptionHandle: ctx.resumptionHandle }).catch(() => undefined);
    }
  }

  if (message.goAway) {
    console.warn("[GeminiLive] GoAway received:", { interviewId: ctx.interviewId, timeLeft: message.goAway.timeLeft });
    void proactiveReconnectGemini(ws, ctx, `Refreshing session before server limit (${message.goAway.timeLeft ?? "soon"})`);
  }

  if (message.toolCall?.functionCalls) {
    const blockedEndIds = new Set<string>();
    for (const call of message.toolCall.functionCalls) {
      if (!call.name) continue;
      if (call.name === "end_interview" && !mayEndNow(ctx)) {
        blockedEndIds.add(call.id ?? "end_interview");
        console.info("[Session clock] Blocked early end_interview", { interviewId: ctx.interviewId, ...sessionTime(ctx) });
        continue;
      }
      sendJson(ws, { type: "UI_EVENT", name: call.name, args: (call.args ?? {}) as Record<string, unknown> });
      if (call.name === "end_interview") {
        ctx.endAfterTurn = true;
        if (ctx.endAfterTurnTimer) clearTimeout(ctx.endAfterTurnTimer);
        ctx.endAfterTurnTimer = setTimeout(() => {
          if (!ctx.closed && ctx.endAfterTurn) {
            ctx.endRequested = true;
            void cleanup(ws, ctx).then(() => {
              if (ws.readyState === WebSocket.OPEN) ws.close(1000, "Interview completed");
            });
          }
        }, 6_000);
      }
    }
    ctx.geminiSession?.sendToolResponse({
      functionResponses: message.toolCall.functionCalls.map((call) => ({
        id: call.id ?? "",
        name: call.name ?? "",
        response: blockedEndIds.has(call.id ?? "end_interview") && call.name === "end_interview"
          ? { ok: false, error: `Not ended. ${timeContextLine(ctx)} Continue with the next question.` }
          : { ok: true },
      })),
    });
  }
}

function appendStreamingTranscript(ctx: WsClientContext, speaker: "bharath" | "student", text: string, isFinal: boolean): void {
  if (!text) return;
  if (ctx.activeSpeaker && ctx.activeSpeaker !== speaker) {
    commitActiveTranscript(ctx);
  }
  ctx.activeSpeaker = speaker;
  ctx.activeText = `${ctx.activeText}${text}`;
  if (isFinal) commitActiveTranscript(ctx);
}

function commitActiveTranscript(ctx: WsClientContext): void {
  if (!ctx.activeSpeaker || !ctx.activeText.trim()) {
    ctx.activeSpeaker = null;
    ctx.activeText = "";
    return;
  }
  const clean = ctx.activeText.trim();
  ctx.pendingTranscript.push({
    seq: ++ctx.transcriptSeq,
    speaker: ctx.activeSpeaker,
    text: clean,
  });
  ctx.chatHistory.push({
    role: ctx.activeSpeaker === "bharath" ? "assistant" : "user",
    text: clean,
  });
  if (ctx.chatHistory.length > 40) {
    ctx.chatHistory = ctx.chatHistory.slice(-40);
  }
  ctx.activeSpeaker = null;
  ctx.activeText = "";
  if (ctx.pendingTranscript.length >= 10) void flushTranscript(ctx);
}

async function switchToChatFallback(ws: WebSocket, ctx: WsClientContext, reason: string): Promise<void> {
  if (ctx.closed || ctx.endRequested) return;
  ctx.isReconnectingGemini = false;
  ctx.providerMode = "chat_tts";
  const oldSession = ctx.geminiSession;
  ctx.geminiSession = null;
  try {
    oldSession?.close();
  } catch {
    /* ignore */
  }
  sendJson(ws, { type: "PROVIDER_STATUS", provider: getRuntimePrimaryProvider(), mode: "chat_tts", message: reason });
  if (ctx.interviewId) {
    sendJson(ws, { type: "SESSION_RESUMED", sessionId: ctx.interviewId });
  }
}

async function runFallbackChatTurn(ws: WebSocket, ctx: WsClientContext): Promise<void> {
  if (ctx.closed || ctx.endRequested) return;
  try {
    commitActiveTranscript(ctx);
    const result = await generateChatReply({
      systemInstruction: `${ctx.systemInstruction}\n\n${timeContextLine(ctx)}`,
      history: ctx.chatHistory,
      tools: toolDeclarations,
      preferredProvider: getRuntimePrimaryProvider(),
    });

    sendJson(ws, {
      type: "PROVIDER_STATUS",
      provider: result.provider,
      mode: "chat_tts",
    });

    for (const call of result.toolCalls) {
      if (call.name === "end_interview" && !mayEndNow(ctx)) {
        console.info("[Session clock] Ignored early end_interview (chat)", { interviewId: ctx.interviewId, ...sessionTime(ctx) });
        continue;
      }
      sendJson(ws, { type: "UI_EVENT", name: call.name, args: call.args });
      if (call.name === "end_interview") {
        ctx.endRequested = true;
      }
    }

    // The student explicitly asked to stop: honour it after this reply even if the
    // model forgot to call end_interview.
    if (!ctx.endRequested && studentAskedToEnd(ctx)) ctx.endRequested = true;

    appendStreamingTranscript(ctx, "bharath", result.text, true);
    sendJson(ws, { type: "TRANSCRIPT_CHUNK", role: "assistant", text: result.text, isFinal: true });
    sendJson(ws, { type: "SPEAK_TEXT", text: result.text });

    if (ctx.endRequested) {
      setTimeout(() => {
        if (!ctx.closed) {
          void cleanup(ws, ctx).then(() => {
            if (ws.readyState === WebSocket.OPEN) ws.close(1000, "Interview completed");
          });
        }
      }, 3000);
    }
  } catch (error) {
    console.error("[AI Chat Fallback] Failed:", error);
    sendError(ws, "AI_PROVIDER_FAILED", error instanceof Error ? error.message : "All configured AI providers failed to respond");
  }
}

/** Time is up: ask the mentor for a closing summary, then end after that turn. */
async function requestClosingSummary(ws: WebSocket, ctx: WsClientContext): Promise<void> {
  if (ctx.closed || ctx.endRequested) return;
  const instruction = "[Session clock — system note] The scheduled time is up. In 3-4 short spoken sentences, summarise the student's strengths, the main areas to improve, and 3 things to study next. Then call end_interview.";
  sendJson(ws, { type: "TIME_WARNING", minutesRemaining: 0 });
  if (ctx.providerMode === "live_audio" && ctx.geminiSession) {
    ctx.endAfterTurn = true;
    try {
      ctx.geminiSession.sendClientContent({ turns: [{ role: "user", parts: [{ text: instruction }] }], turnComplete: true });
    } catch {
      ctx.endRequested = true;
      await cleanup(ws, ctx);
    }
    return;
  }
  ctx.chatHistory.push({ role: "user", text: instruction });
  await runFallbackChatTurn(ws, ctx);
  if (!ctx.closed) {
    ctx.endRequested = true;
    setTimeout(() => {
      void cleanup(ws, ctx).then(() => {
        if (ws.readyState === WebSocket.OPEN) ws.close(1000, "Interview completed");
      });
    }, 4000);
  }
}

async function flushTranscript(ctx: WsClientContext): Promise<void> {
  commitActiveTranscript(ctx);
  if (!ctx.interviewId || !ctx.pendingTranscript.length) return;
  const turns = ctx.pendingTranscript.splice(0);
  await appendTranscript(ctx.interviewId, turns).catch(() => {
    ctx.pendingTranscript.unshift(...turns);
  });
}

async function cleanup(ws: WebSocket, ctx: WsClientContext): Promise<void> {
  if (ctx.closed) return;
  ctx.closed = true;
  activeSessionSlots.delete(ctx);

  // Remove from activeUsers synchronously so fast StrictMode remounts or refreshes are never blocked.
  if (ctx.userId && activeUsers.get(ctx.userId)?.ws === ws) {
    activeUsers.delete(ctx.userId);
  }

  if (ctx.flushTimer) clearInterval(ctx.flushTimer);
  if (ctx.limitTimer) clearInterval(ctx.limitTimer);
  if (ctx.geminiReconnectTimer) clearTimeout(ctx.geminiReconnectTimer);
  if (ctx.proactiveRotateTimer) clearTimeout(ctx.proactiveRotateTimer);
  if (ctx.endAfterTurnTimer) clearTimeout(ctx.endAfterTurnTimer);

  const session = ctx.geminiSession;
  ctx.geminiSession = null;
  try {
    session?.close();
  } catch {
    /* ignore close error */
  }

  await flushTranscript(ctx);

  if (ctx.interviewId && ctx.endRequested) {
    await Interview.updateOne({ _id: ctx.interviewId, status: "live" }, { status: "completed", endedAt: new Date() });
  }
  if (ws.readyState === WebSocket.OPEN && ctx.endRequested) {
    sendJson(ws, { type: "SESSION_ENDED", sessionId: ctx.interviewId ?? "" });
  }
}

function sendError(ws: WebSocket, code: string, message: string): void {
  sendJson(ws, { type: "ERROR", code, message });
}
