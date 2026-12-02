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

export type ClientWsMessage = WsStartSession | WsAudioChunk | WsEndSession;

// ─── Server → Client ────────────────────────────────────────────────────────

export interface WsSessionReady {
  type: "SESSION_READY";
  sessionId: string;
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
  | WsTranscriptChunk
  | WsAudioResponse
  | WsLipSyncCue
  | WsError
  | WsSessionEnded;
