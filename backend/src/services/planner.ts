/** Interview planner using Gemini <-> NVIDIA automatic failover. */

import { z } from "zod";
import { generateStructuredJson } from "./aiProvider";

const plannerJsonSchema = {
  type: "object",
  properties: {
    sections: {
      type: "array",
      items: {
        type: "object",
        properties: {
          topic: { type: "string" },
          minutes: { type: "integer" },
          question_types: { type: "array", items: { type: "string", enum: ["concept", "scenario", "coding", "aptitude"] } },
          sample_questions: { type: "array", items: { type: "string" } },
        },
        required: ["topic", "minutes", "question_types", "sample_questions"],
        additionalProperties: false,
      },
    },
    warmup: { type: "string" },
    closing: { type: "string" },
  },
  required: ["sections", "warmup", "closing"],
  additionalProperties: false,
} as const;

const plannerSchema = z.object({
  sections: z.array(z.object({ topic: z.string(), minutes: z.number().int().positive(), question_types: z.array(z.enum(["concept", "scenario", "coding", "aptitude"])), sample_questions: z.array(z.string()) })),
  warmup: z.string(),
  closing: z.string(),
});

export async function generateInterviewPlan(input: { topics: string[]; durationMin: number; difficulty: string; mode: string; timeSplit: Array<{ techName: string; minutes: number }> }) {
  const prompt = `You are an interview planner. Input: topics=${JSON.stringify(input.topics)}, duration in minutes=${input.durationMin}, difficulty=${input.difficulty}, mode=${input.mode}, requested time split=${JSON.stringify(input.timeSplit)}. Output JSON only matching this schema: {"sections":[{"topic":"","minutes":0,"question_types":["concept","scenario","coding","aptitude"],"sample_questions":["",""]}],"warmup":"","closing":""}. Allocate exactly the requested duration across sections, include real-world problems and aptitude puzzles, and scale the number of questions to the duration (about one question per 3 to 4 minutes).`;
  const { data: parsed } = await generateStructuredJson({
    prompt,
    schemaName: "interview_plan",
    jsonSchema: plannerJsonSchema as unknown as Record<string, unknown>,
    zodSchema: plannerSchema,
    temperature: 0.2,
  });
  const total = parsed.sections.reduce((sum, section) => sum + section.minutes, 0);
  if (total !== input.durationMin) throw new Error("Planner returned a plan with an invalid duration");
  return parsed;
}
