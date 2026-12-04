import PDFDocument from "pdfkit";
import { Asset, Report } from "../models";
import { cloudinary, getPrivateAssetUrl } from "./cloudinary";

interface PdfEvaluation {
  overall_score: number;
  recommendation: string;
  strengths: string[];
  weaknesses: string[];
  study_plan: Array<{ topic: string; days: number; resources?: string[] }>;
  summary?: string;
  communication?: number;
  problem_solving?: number;
  communication_feedback?: string;
  topic_scores?: Array<{ topic: string; score: number; comments: string; assessed?: boolean }>;
  question_breakdown?: Array<{ question: string; answer_summary: string; verdict: string; score: number; feedback: string }>;
  mistakes_to_fix?: Array<{ question: string; student_answer: string; correct_answer: string }>;
  session_stats?: { minutes_scheduled: number; minutes_used: number; questions_asked: number; student_responses: number; avg_answer_words: number };
}

const verdictLabel: Record<string, string> = { correct: "Correct", partially_correct: "Partly correct", incorrect: "Incorrect", not_answered: "Not answered" };

function createReportPdf(input: PdfEvaluation): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const document = new PDFDocument({ margin: 48 });
    const chunks: Buffer[] = [];
    document.on("data", (chunk: Buffer) => chunks.push(chunk));
    document.on("end", () => resolve(Buffer.concat(chunks)));
    document.on("error", reject);
    const heading = (text: string) => document.moveDown().fontSize(14).fillColor("#4c1d95").text(text).fillColor("#111111");
    const bullet = (text: string) => document.fontSize(11).text(`• ${text}`, { indent: 6 });

    document.fontSize(22).fillColor("#4c1d95").text("AI Mentor Studio", { align: "center" });
    document.fontSize(12).fillColor("#555555").text("Interview feedback report", { align: "center" }).fillColor("#111111");
    document.moveDown().fontSize(32).text(`${input.overall_score}/100`);
    document.fontSize(12).text(`Recommendation: ${input.recommendation}`);
    if (input.communication !== undefined) document.text(`Communication: ${input.communication}/10 · Problem solving: ${input.problem_solving ?? "-"}/10`);
    const stats = input.session_stats;
    if (stats) document.fontSize(10).fillColor("#555555").text(`Session: ${stats.minutes_used} of ${stats.minutes_scheduled} min · ${stats.questions_asked} questions · ${stats.student_responses} responses · ~${stats.avg_answer_words} words per answer`).fillColor("#111111");
    if (input.summary) { heading("Summary"); document.fontSize(11).text(input.summary); }
    if (input.topic_scores?.length) {
      heading("Topic scores");
      input.topic_scores.forEach((topic) => bullet(`${topic.topic}: ${topic.assessed === false ? "not assessed" : `${topic.score}/10`} — ${topic.comments}`));
    }
    heading("Strengths");
    input.strengths.forEach(bullet);
    heading("Areas to improve");
    input.weaknesses.forEach(bullet);
    if (input.communication_feedback) { heading("Communication"); document.fontSize(11).text(input.communication_feedback); }
    if (input.question_breakdown?.length) {
      heading("Question-by-question analysis");
      input.question_breakdown.forEach((item, index) => {
        document.moveDown(0.4).fontSize(11).text(`${index + 1}. ${item.question}`, { continued: false });
        document.fontSize(10).fillColor("#444444").text(`Your answer: ${item.answer_summary}`, { indent: 12 });
        document.text(`${verdictLabel[item.verdict] ?? item.verdict} · ${item.score}/10 — ${item.feedback}`, { indent: 12 }).fillColor("#111111");
      });
    }
    if (input.mistakes_to_fix?.length) {
      heading("Mistakes to fix");
      input.mistakes_to_fix.forEach((item) => {
        document.moveDown(0.3).fontSize(11).text(item.question);
        document.fontSize(10).fillColor("#b91c1c").text(`You said: ${item.student_answer}`, { indent: 12 });
        document.fillColor("#047857").text(`Better answer: ${item.correct_answer}`, { indent: 12 }).fillColor("#111111");
      });
    }
    heading("Study plan");
    input.study_plan.forEach((item) => bullet(`${item.topic} — ${item.days} days${item.resources?.length ? ` (${item.resources.join(", ")})` : ""}`));
    document.end();
  });
}

function uploadPdf(buffer: Buffer, publicId: string): Promise<{ secure_url: string; public_id: string }> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({ resource_type: "raw", type: "authenticated", folder: publicId.split("/").slice(0, -1).join("/"), public_id: publicId.split("/").at(-1), format: "pdf" }, (error, result) => {
      if (error || !result) reject(error ?? new Error("Cloudinary PDF upload failed"));
      else resolve({ secure_url: result.secure_url, public_id: result.public_id });
    });
    stream.end(buffer);
  });
}

export async function generateAndStoreReportPdf(reportId: string, userId: string, evaluation: PdfEvaluation, interviewId: string): Promise<void> {
  const pdf = await createReportPdf(evaluation);
  const uploaded = await uploadPdf(pdf, `students/${userId}/reports/${interviewId}`);
  const url = getPrivateAssetUrl(uploaded.public_id, "raw");
  await Promise.all([
    Report.updateOne({ _id: reportId }, { pdfUrl: url, pdfPublicId: uploaded.public_id }),
    Asset.findOneAndUpdate({ publicId: uploaded.public_id }, { ownerId: userId, kind: "report", publicId: uploaded.public_id, url, resourceType: "raw", bytes: pdf.length, interviewId }, { upsert: true, new: true }),
  ]);
}
