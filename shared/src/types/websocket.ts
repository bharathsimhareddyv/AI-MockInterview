/**
 * @file shared/src/types/websocket.ts
 * Typed WebSocket message contracts between browser and backend.
 * Both sides MUST use these message shapes; never send raw untyped blobs.
 */

// ─── Client → Server ────────────────────────────────────────────────────────

export interface WsStartSession {
  type: "START_SESSION";
  sessionId: string;
  token: string; // JWT – validated server-side; never log this
  interviewer?: "panel" | "male" | "female";
}

export interface WsSetInterviewer {
  type: "SET_INTERVIEWER";
  interviewer: "panel" | "male" | "female";
}

export interface WsAudioChunk {
  type: "AUDIO_CHUNK";
  /** Raw PCM-16 audio encoded as base64 */
  audioBase64: string;
  sampleRate: number;
}

export interface WsEndSession {
  type: "END_SESSION";
  sessionId: string;
}

export interface WsTextTurn {
  type: "TEXT_TURN";
  text: string;
}

export type ClientWsMessage = WsStartSession | WsAudioChunk | WsEndSession | WsTextTurn | WsSetInterviewer;

// ─── Server → Client ────────────────────────────────────────────────────────

export interface WsSessionReady {
  type: "SESSION_READY";
  sessionId: string;
  resumed?: boolean;
}

export interface WsSessionResumed {
  type: "SESSION_RESUMED";
  sessionId: string;
}

export interface WsReconnecting {
  type: "RECONNECTING";
  attempt?: number;
  maxAttempts?: number;
  timeLeft?: string;
  reason?: string;
}

export interface WsAudioFlush {
  type: "AUDIO_FLUSH";
}

export interface WsUiEvent {
  type: "UI_EVENT";
  name: string;
  args: Record<string, unknown>;
}

export interface WsTimeWarning {
  type: "TIME_WARNING";
  minutesRemaining: number;
}

export interface WsProviderStatus {
  type: "PROVIDER_STATUS";
  provider: "gemini" | "nvidia" | "mistral" | "xai" | "groq" | "openrouter" | "cloudflare" | "cohere";
  mode: "live_audio" | "chat_tts";
  message?: string;
}

export interface WsSpeakText {
  type: "SPEAK_TEXT";
  text: string;
}

export interface WsTranscriptChunk {
  type: "TRANSCRIPT_CHUNK";
  role: "user" | "assistant";
  text: string;
  isFinal: boolean;
}

export interface WsAudioResponse {
  type: "AUDIO_RESPONSE";
  /** PCM-16 audio from Gemini, base64-encoded */
  audioBase64: string;
  sampleRate: number;
}

export interface WsLipSyncCue {
  type: "LIP_SYNC_CUE";
  /** Phoneme or viseme string for the avatar engine */
  viseme: string;
  durationMs: number;
}

export interface WsError {
  type: "ERROR";
  code: string;
  message: string;
}

export interface WsSessionEnded {
  type: "SESSION_ENDED";
  sessionId: string;
  reportId?: string;
}

export type ServerWsMessage =
  | WsSessionReady
  | WsSessionResumed
  | WsReconnecting
  | WsAudioFlush
  | WsUiEvent
  | WsTimeWarning
  | WsProviderStatus
  | WsSpeakText
  | WsTranscriptChunk
  | WsAudioResponse
  | WsLipSyncCue
  | WsError
  | WsSessionEnded;
