/**
 * @file backend/src/models/MaterialChunk.ts
 * Text chunks extracted from study material PDFs for optional RAG retrieval.
 */

import mongoose, { Document, Model, Schema } from "mongoose";

export interface IMaterialChunk extends Document {
  technology: string;
  assetId: mongoose.Types.ObjectId;
  text: string;
  chunkIndex: number;
  createdAt: Date;
}

const MaterialChunkSchema = new Schema<IMaterialChunk>(
  {
    technology: { type: String, required: true, index: true },
    assetId: { type: Schema.Types.ObjectId, ref: "Asset", required: true },
    text: { type: String, required: true },
    chunkIndex: { type: Number, required: true, min: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

MaterialChunkSchema.index({ technology: 1, assetId: 1, chunkIndex: 1 });

export const MaterialChunk: Model<IMaterialChunk> =
  mongoose.models.MaterialChunk ??
  mongoose.model<IMaterialChunk>("MaterialChunk", MaterialChunkSchema);
