/** Structured interview evaluation using Gemini <-> NVIDIA automatic failover. */

import { z } from "zod";
import { Interview, Report, Transcript } from "../models";
import { generateStructuredJson } from "./aiProvider";
import { saveReport, updateTechProgress } from "./interviewService";
import { generateAndStoreReportPdf } from "./reportPdf";

const evaluationJsonSchema = {
  type: "object",
  properties: {
    overall_score: { type: "integer", minimum: 0, maximum: 100 },
    topic_scores: { type: "array", items: { type: "object", properties: { topic: { type: "string" }, score: { type: "integer", minimum: 0, maximum: 10 }, comments: { type: "string" } }, required: ["topic", "score", "comments"], additionalProperties: false } },
    communication: { type: "integer", minimum: 0, maximum: 10 },
    problem_solving: { type: "integer", minimum: 0, maximum: 10 },
    strengths: { type: "array", items: { type: "string" } },
    weaknesses: { type: "array", items: { type: "string" } },
    mistakes_to_fix: { type: "array", items: { type: "object", properties: { question: { type: "string" }, student_answer: { type: "string" }, correct_answer: { type: "string" } }, required: ["question", "student_answer", "correct_answer"], additionalProperties: false } },
    study_plan: { type: "array", items: { type: "object", properties: { topic: { type: "string" }, resources: { type: "array", items: { type: "string" } }, days: { type: "integer", minimum: 1 } }, required: ["topic", "resources", "days"], additionalProperties: false } },
    recommendation: { type: "string", enum: ["Ready", "Needs practice", "Not ready"] },
  },
  required: ["overall_score", "topic_scores", "communication", "problem_solving", "strengths", "weaknesses", "mistakes_to_fix", "study_plan", "recommendation"],
  additionalProperties: false,
} as const;

const evaluationSchema = z.object({
  overall_score: z.number().int().min(0).max(100),
  topic_scores: z.array(z.object({ topic: z.string(), score: z.number().int().min(0).max(10), comments: z.string() })),
  communication: z.number().int().min(0).max(10),
  problem_solving: z.number().int().min(0).max(10),
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  mistakes_to_fix: z.array(z.object({ question: z.string(), student_answer: z.string(), correct_answer: z.string() })),
  study_plan: z.array(z.object({ topic: z.string(), resources: z.array(z.string()), days: z.number().int().min(1) })),
  recommendation: z.enum(["Ready", "Needs practice", "Not ready"]),
});

export type Evaluation = z.infer<typeof evaluationSchema>;

export async function evaluateInterview(interviewId: string, userId: string): Promise<Evaluation> {
  const interview = await Interview.findOne({ _id: interviewId, userId }).lean();
  if (!interview) throw new Error("Interview not found");

  const turns = await Transcript.find({ interviewId }).sort({ seq: 1 }).lean();
  if (!turns.length) throw new Error("There is no transcript to evaluate");

  const transcript = turns.map((turn) => `${turn.speaker === "bharath" ? "Bharath" : "Student"}: ${turn.text}`).join("\n");
  const topics = interview.timeSplit.map((item) => item.techName).join(", ");
  const { data: evaluation } = await generateStructuredJson({
    prompt: `Evaluate this ${interview.mode} session fairly and encouragingly. Topics: ${topics}. Difficulty: ${interview.difficulty}. Return JSON only. Score the student's demonstrated knowledge, communication, and problem solving from the transcript below.\n\n${transcript}`,
    schemaName: "interview_evaluation",
    jsonSchema: evaluationJsonSchema as unknown as Record<string, unknown>,
    zodSchema: evaluationSchema,
    temperature: 0.2,
  });

  await saveReport({ interviewId, userId, overallScore: evaluation.overall_score, report: evaluation, topicScores: evaluation.topic_scores });
  await Promise.all(interview.timeSplit.map(async ({ techName }) => {
    const topic = evaluation.topic_scores.find((item) => item.topic.toLowerCase() === techName.toLowerCase());
    const score = topic ? topic.score * 10 : evaluation.overall_score;
    await updateTechProgress(userId, techName, score, evaluation.weaknesses.slice(0, 5));
  }));
  const savedReport = await Report.findOne({ interviewId, userId }).lean();
  if (savedReport) await generateAndStoreReportPdf(String(savedReport._id), userId, evaluation, interviewId).catch(() => undefined);
  return evaluation;
}

export async function getReportForUser(reportId: string, userId: string) {
  return Report.findOne({ _id: reportId, userId }).lean();
}
