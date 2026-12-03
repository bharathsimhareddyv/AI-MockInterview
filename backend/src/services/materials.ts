import pdfParse from "pdf-parse";
import { Asset, MaterialChunk } from "../models";
import { getPrivateAssetUrl } from "./cloudinary";

/** Downloads a confirmed private PDF and stores small retrieval chunks. */
export async function extractMaterialChunks(assetId: string, technology: string): Promise<number> {
  const asset = await Asset.findOne({ _id: assetId, kind: "material", resourceType: "raw" });
  if (!asset) throw new Error("Study material asset not found");
  const response = await fetch(getPrivateAssetUrl(asset.publicId, "raw"));
  if (!response.ok) throw new Error("Could not download the study material");
  const parsed = await pdfParse(Buffer.from(await response.arrayBuffer()));
  const text = parsed.text.replace(/\s+/g, " ").trim();
  const size = 1200;
  const chunks = Array.from({ length: Math.ceil(text.length / size) }, (_, index) => ({
    technology,
    assetId: asset._id,
    text: text.slice(index * size, (index + 1) * size),
    chunkIndex: index,
  })).filter((chunk) => chunk.text.length > 0);
  await MaterialChunk.deleteMany({ assetId: asset._id });
  if (chunks.length) await MaterialChunk.insertMany(chunks);
  await Asset.updateOne({ _id: asset._id }, { technology });
  return chunks.length;
}
