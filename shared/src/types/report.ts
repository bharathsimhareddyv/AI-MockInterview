/**
 * @file shared/src/types/report.ts
 * Final interview report types.
 */

export interface SkillScore {
  skill: string;
  score: number;    // 0–100
  feedback: string;
}

export interface InterviewReport {
  id: string;
  sessionId: string;
  userId: string;
  overallScore: number;    // 0–100
  skills: SkillScore[];
  strengths: string[];
  improvements: string[];
  summary: string;
  transcript: string;      // full plain-text transcript
  pdfUrl?: string;         // Cloudinary URL after PDF export
  createdAt: string;       // ISO-8601
}
