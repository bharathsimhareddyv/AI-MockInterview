/**
 * @file shared/src/types/session.ts
 * Interview session types shared between frontend and backend.
 */

export type Difficulty = "easy" | "medium" | "hard";
export type SessionMode = "interview" | "mentor";
export type SessionStatus = "pending" | "active" | "completed" | "cancelled";

export interface SessionConfig {
  topics: string[];        // e.g. ["arrays", "dynamic-programming"]
  difficulty: Difficulty;
  durationMinutes: number; // 15 | 30 | 45 | 60
  mode: SessionMode;
  language?: string;       // coding language for code editor
}

export interface InterviewSession {
  id: string;
  userId: string;
  config: SessionConfig;
  status: SessionStatus;
  startedAt?: string;      // ISO-8601
  endedAt?: string;        // ISO-8601
  transcript: TranscriptEntry[];
  reportId?: string;
}

export interface TranscriptEntry {
  role: "user" | "assistant";
  text: string;
  timestampMs: number;     // milliseconds since session start
}
