/**
 * Evidence-based interview evaluation with automatic provider failover.
 *
 * The model is asked to analyse every question/answer pair FIRST
 * (question_breakdown is the first schema property, so it is generated before
 * any score), then score against a mode-specific rubric. Objective session
 * stats are measured on the server, and the overall score is cross-checked
 * against the per-question scores so a single optimistic number cannot drift
 * far from the evidence.
 */

import { z } from "zod";
import { Interview, Report, Transcript } from "../models";
import { generateStructuredJson } from "./aiProvider";
import { saveReport, updateTechProgress } from "./interviewService";
import { generateAndStoreReportPdf } from "./reportPdf";

const verdicts = ["correct", "partially_correct", "incorrect", "not_answered"] as const;

const evaluationJsonSchema = {
  type: "object",
  properties: {
    question_breakdown: {
      type: "array",
      items: {
        type: "object",
        properties: {
          question: { type: "string" },
          topic: { type: "string" },
          answer_summary: { type: "string" },
          verdict: { type: "string", enum: verdicts },
          score: { type: "integer", minimum: 0, maximum: 10 },
          feedback: { type: "string" },
        },
        required: ["question", "topic", "answer_summary", "verdict", "score", "feedback"],
        additionalProperties: false,
      },
    },
    summary: { type: "string" },
    topic_scores: {
      type: "array",
      items: {
        type: "object",
        properties: { topic: { type: "string" }, assessed: { type: "boolean" }, score: { type: "integer", minimum: 0, maximum: 10 }, comments: { type: "string" } },
        required: ["topic", "assessed", "score", "comments"],
        additionalProperties: false,
      },
    },
    communication: { type: "integer", minimum: 0, maximum: 10 },
    communication_feedback: { type: "string" },
    problem_solving: { type: "integer", minimum: 0, maximum: 10 },
    strengths: { type: "array", items: { type: "string" } },
    weaknesses: { type: "array", items: { type: "string" } },
    mistakes_to_fix: { type: "array", items: { type: "object", properties: { question: { type: "string" }, student_answer: { type: "string" }, correct_answer: { type: "string" } }, required: ["question", "student_answer", "correct_answer"], additionalProperties: false } },
    study_plan: { type: "array", items: { type: "object", properties: { topic: { type: "string" }, resources: { type: "array", items: { type: "string" } }, days: { type: "integer", minimum: 1 } }, required: ["topic", "resources", "days"], additionalProperties: false } },
    overall_score: { type: "integer", minimum: 0, maximum: 100 },
    recommendation: { type: "string", enum: ["Ready", "Needs practice", "Not ready"] },
  },
  required: ["question_breakdown", "summary", "topic_scores", "communication", "communication_feedback", "problem_solving", "strengths", "weaknesses", "mistakes_to_fix", "study_plan", "overall_score", "recommendation"],
  additionalProperties: false,
} as const;

const int = (min: number, max: number) => z.coerce.number().transform((value) => Math.round(Math.min(max, Math.max(min, value))));

const evaluationSchema = z.object({
  question_breakdown: z.array(z.object({
    question: z.string(),
    topic: z.string().default(""),
    answer_summary: z.string(),
    verdict: z.enum(verdicts).catch("partially_correct"),
    score: int(0, 10),
    feedback: z.string(),
  })).default([]),
  summary: z.string().default(""),
  topic_scores: z.array(z.object({ topic: z.string(), assessed: z.boolean().default(true), score: int(0, 10), comments: z.string() })),
  communication: int(0, 10),
  communication_feedback: z.string().default(""),
  problem_solving: int(0, 10),
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  mistakes_to_fix: z.array(z.object({ question: z.string(), student_answer: z.string(), correct_answer: z.string() })),
  study_plan: z.array(z.object({ topic: z.string(), resources: z.array(z.string()), days: int(1, 60) })),
  overall_score: int(0, 100),
  recommendation: z.enum(["Ready", "Needs practice", "Not ready"]),
});

export interface SessionStats {
  minutes_scheduled: number;
  minutes_used: number;
  questions_asked: number;
  student_responses: number;
  avg_answer_words: number;
  score_adjusted: boolean;
}

export type Evaluation = z.infer<typeof evaluationSchema> & { session_stats: SessionStats };

const rubrics: Record<string, string> = {
  interview: `Interview rubric (overall_score weights): technical correctness 50%, problem solving & reasoning 25%, communication 25%.
- correct (8-10): accurate, complete, with reasoning or an example.
- partially_correct (4-7): right idea but missing key parts, imprecise terms, or needed hints.
- incorrect (1-3): wrong concept or major misconception.
- not_answered (0): skipped, "I don't know", or the mentor gave the answer before the student tried.
Recommendation: "Ready" only if overall >= 75 AND no major misconceptions; "Not ready" if overall < 45.`,
  mentor_class: `Mentor-class rubric: this was a teaching session. Score how well the student understood and applied the concepts in check questions (60%), engagement and quality of their questions (20%), and communication (20%). Questions the mentor asked to check understanding go in question_breakdown.`,
  communication: `Communication rubric: score clarity, structure (e.g. STAR), fluency, grammar, vocabulary, confidence and conciseness. Technical topics are secondary. communication carries 60% of overall, problem_solving reflects how logically they structured answers (20%), topic scores reflect content (20%). In communication_feedback quote 1-2 phrases the student used and suggest better phrasing.`,
  mixed: `Mixed rubric: technical correctness 40%, problem solving 30%, communication 30%. Use the interview verdict scale for technical questions.`,
};

function countWords(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export async function evaluateInterview(interviewId: string, userId: string): Promise<Evaluation> {
  const interview = await Interview.findOne({ _id: interviewId, userId }).lean();
  if (!interview) throw new Error("Interview not found");

  const turns = await Transcript.find({ interviewId }).sort({ seq: 1 }).lean();
  if (!turns.length) throw new Error("There is no transcript to evaluate");
  const studentTurns = turns.filter((turn) => turn.speaker !== "bharath");
  if (!studentTurns.length) throw new Error("The student did not answer anything in this session, so there is nothing to evaluate yet.");

  // ── Objective, server-measured stats
  const mentorTurns = turns.filter((turn) => turn.speaker === "bharath");
  const questionsAsked = mentorTurns.reduce((count, turn) => count + (turn.text.match(/\?/g)?.length ? 1 : 0), 0);
  const avgWords = Math.round(studentTurns.reduce((sum, turn) => sum + countWords(turn.text), 0) / studentTurns.length);
  const startedAt = interview.startedAt ? new Date(interview.startedAt).getTime() : NaN;
  const endedAt = interview.endedAt ? new Date(interview.endedAt).getTime() : Date.now();
  const minutesUsed = Number.isFinite(startedAt) ? Math.max(0, Math.round((endedAt - startedAt) / 6000) / 10) : 0;

  const transcript = turns
    .map((turn, index) => `[${index + 1}] ${turn.speaker === "bharath" ? "Mentor" : "Student"}: ${turn.text}`)
    .join("\n");
  const topics = interview.timeSplit.map((item) => item.techName);
  const mode = interview.mode ?? "interview";
  const rubric = rubrics[mode] ?? rubrics.interview;
  const shortSession = studentTurns.length < 3;

  const prompt = `You are a strict but fair senior interviewer writing an evidence-based feedback report for a student.

SESSION
- Mode: ${mode}
- Configured topics: ${topics.join(", ") || "general"}
- Difficulty: ${interview.difficulty}
- Scheduled: ${interview.durationMin} min · Actually used: ${minutesUsed || "unknown"} min
- Mentor turns that asked a question: ${questionsAsked} · Student responses: ${studentTurns.length} · Average answer length: ${avgWords} words

HOW TO ANALYSE (do these in order)
1. question_breakdown: go through the transcript and list EVERY question or task the mentor gave. For each, summarise what the student actually said (paraphrase or short quote — never invent an answer), choose a verdict, give a 0-10 score, and one or two sentences of specific feedback (what was right, what was missing, the correct idea).
   - If the mentor explained the answer before the student attempted, verdict is "not_answered".
   - Greetings, small talk, "[Session clock]" system notes, and comprehension checks like "Does that make sense?" or "Shall we continue?" are NOT questions — leave them out.
   - "question" must be the mentor's question text, never the student's answer. Merge follow-ups/hints about the same question into one entry.
2. topic_scores: one entry per configured topic (${topics.join(", ") || "use the topics that came up"}). Set assessed=false and score=0 with comment "Not covered in this session" if no question touched it. Score assessed topics from the breakdown evidence only, and make each comment specific (name what the student showed and what was missing — never a generic note like "scored from evidence").
3. communication (0-10) and communication_feedback: clarity, structure, confidence, vocabulary, use of examples — cite something the student said.
4. problem_solving (0-10): reasoning, approach to unfamiliar problems, use of hints, debugging/coding attempts.
5. strengths / weaknesses: specific and evidence-based (e.g. "Explained JOIN types correctly with an example"), not generic ("good knowledge").
6. mistakes_to_fix: each real mistake with the student's answer and the correct answer.
7. study_plan: 2-5 items targeting the weaknesses, with concrete resources (official docs sections, specific practice problem types) and realistic days.
8. summary: 3-4 sentences a student can act on: overall level, biggest strength, biggest gap, next step.
9. overall_score (0-100) and recommendation, following the rubric.

${rubric}

RULES
- Judge only what is in the transcript. Do not reward the mentor's explanations as the student's knowledge.
- Be encouraging in tone but honest in scores; do not inflate.
${shortSession ? "- This session is very short (fewer than 3 student responses). Say in the summary that the evidence is limited, keep scores conservative, and recommend 'Needs practice' unless answers were clearly excellent.\n" : ""}- Return JSON only.

TRANSCRIPT
${transcript}`;

  const { data } = await generateStructuredJson<z.output<typeof evaluationSchema>>({
    prompt,
    schemaName: "interview_evaluation",
    jsonSchema: evaluationJsonSchema as unknown as Record<string, unknown>,
    zodSchema: evaluationSchema,
    temperature: 0.15,
  });

  // ── Cross-check the overall score against the per-question evidence.
  let overall = data.overall_score;
  let adjusted = false;
  const answered = data.question_breakdown.filter((item) => item.verdict !== "not_answered" || item.score > 0);
  if (data.question_breakdown.length >= 2) {
    const evidenceScore = Math.round((data.question_breakdown.reduce((sum, item) => sum + item.score, 0) / data.question_breakdown.length) * 10);
    if (Math.abs(evidenceScore - overall) > 20) {
      overall = Math.round(overall * 0.5 + evidenceScore * 0.5);
      adjusted = true;
    }
  }
  let recommendation = data.recommendation;
  if (overall < 45 && recommendation === "Ready") recommendation = "Needs practice";
  if (shortSession && recommendation === "Ready" && overall < 85) recommendation = "Needs practice";
  if (!answered.length && recommendation !== "Not ready") recommendation = "Not ready";

  const evaluation: Evaluation = {
    ...data,
    overall_score: overall,
    recommendation,
    session_stats: {
      minutes_scheduled: interview.durationMin,
      minutes_used: minutesUsed,
      questions_asked: data.question_breakdown.length || questionsAsked,
      student_responses: studentTurns.length,
      avg_answer_words: avgWords,
      score_adjusted: adjusted,
    },
  };

  await saveReport({ interviewId, userId, overallScore: evaluation.overall_score, report: evaluation, topicScores: evaluation.topic_scores });
  // Only topics that were actually assessed update the student's progress.
  await Promise.all(interview.timeSplit.map(async ({ techName }) => {
    const topic = evaluation.topic_scores.find((item) => item.topic.toLowerCase() === techName.toLowerCase());
    if (topic && !topic.assessed) return;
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
