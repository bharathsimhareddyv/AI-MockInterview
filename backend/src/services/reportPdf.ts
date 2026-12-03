import PDFDocument from "pdfkit";
import { Asset, Report } from "../models";
import { cloudinary, getPrivateAssetUrl } from "./cloudinary";

function createReportPdf(input: { overall: number; recommendation: string; strengths: string[]; weaknesses: string[]; studyPlan: Array<{ topic: string; days: number }> }): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const document = new PDFDocument({ margin: 48 });
    const chunks: Buffer[] = [];
    document.on("data", (chunk: Buffer) => chunks.push(chunk));
    document.on("end", () => resolve(Buffer.concat(chunks)));
    document.on("error", reject);
    document.fontSize(22).text("AI Interview with Bharath", { align: "center" });
    document.moveDown().fontSize(18).text("Interview report");
    document.moveDown().fontSize(32).text(`${input.overall}/100`);
    document.fontSize(12).text(`Recommendation: ${input.recommendation}`);
    document.moveDown().fontSize(14).text("Strengths");
    input.strengths.forEach((item) => document.fontSize(11).text(`• ${item}`));
    document.moveDown().fontSize(14).text("Areas to improve");
    input.weaknesses.forEach((item) => document.fontSize(11).text(`• ${item}`));
    document.moveDown().fontSize(14).text("Study plan");
    input.studyPlan.forEach((item) => document.fontSize(11).text(`• ${item.topic} — ${item.days} days`));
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

export async function generateAndStoreReportPdf(reportId: string, userId: string, evaluation: { overall_score: number; recommendation: string; strengths: string[]; weaknesses: string[]; study_plan: Array<{ topic: string; days: number }> }, interviewId: string): Promise<void> {
  const pdf = await createReportPdf({ overall: evaluation.overall_score, recommendation: evaluation.recommendation, strengths: evaluation.strengths, weaknesses: evaluation.weaknesses, studyPlan: evaluation.study_plan });
  const uploaded = await uploadPdf(pdf, `students/${userId}/reports/${interviewId}`);
  const url = getPrivateAssetUrl(uploaded.public_id, "raw");
  await Promise.all([
    Report.updateOne({ _id: reportId }, { pdfUrl: url, pdfPublicId: uploaded.public_id }),
    Asset.findOneAndUpdate({ publicId: uploaded.public_id }, { ownerId: userId, kind: "report", publicId: uploaded.public_id, url, resourceType: "raw", bytes: pdf.length, interviewId }, { upsert: true, new: true }),
  ]);
}
