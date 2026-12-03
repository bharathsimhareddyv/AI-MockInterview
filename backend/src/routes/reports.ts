import { Router } from "express";
import mongoose from "mongoose";
import { authenticate } from "../middleware/auth";
import { Report, Transcript } from "../models";
import { getPrivateAssetUrl } from "../services/cloudinary";

export const reportsRouter = Router();
reportsRouter.use(authenticate);

reportsRouter.get("/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) { res.status(400).json({ error: "Invalid report id" }); return; }
  const report = await Report.findOne({ _id: req.params.id, userId: req.user!.sub }).lean();
  if (!report) { res.status(404).json({ error: "Report not found" }); return; }
  const transcript = await Transcript.find({ interviewId: report.interviewId }).sort({ seq: 1 }).lean();
  res.json({ report: { ...report, pdfUrl: report.pdfPublicId ? getPrivateAssetUrl(report.pdfPublicId, "raw") : undefined }, transcript });
});

reportsRouter.get("/interview/:interviewId", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.interviewId)) { res.status(400).json({ error: "Invalid interview id" }); return; }
  const report = await Report.findOne({ interviewId: req.params.interviewId, userId: req.user!.sub }).lean();
  if (!report) { res.status(404).json({ error: "Report not found" }); return; }
  const transcript = await Transcript.find({ interviewId: report.interviewId }).sort({ seq: 1 }).lean();
  res.json({ report: { ...report, pdfUrl: report.pdfPublicId ? getPrivateAssetUrl(report.pdfPublicId, "raw") : undefined }, transcript });
});
