/**
 * @file backend/src/services/aiProvider.ts
 * Dual-provider AI service with automatic bidirectional failover:
 * Gemini <-> NVIDIA NIM (OpenAI-compatible API).
 */

import { GoogleGenAI, type FunctionDeclaration } from "@google/genai";
import { z } from "zod";
import crypto from "crypto";
import { AppConfig } from "../models";
import { env } from "../lib/env";

export type AiProviderName = "gemini" | "nvidia";

export interface RuntimeAiSettings {
  geminiApiKey: string;
  geminiTextModel: string;
  geminiLiveModel: string;
  nvidiaApiKey: string;
  nvidiaBaseUrl: string;
  nvidiaTextModel: string;
}

const AI_SETTINGS_KEY = "aiProviderSettings";
const encryptionKey = crypto.createHash("sha256").update(env.JWT_SECRET).digest();
const defaultRuntimeSettings: RuntimeAiSettings = {
  geminiApiKey: env.GEMINI_API_KEY?.trim() ?? "",
  geminiTextModel: env.GEMINI_TEXT_MODEL,
  geminiLiveModel: env.GEMINI_LIVE_MODEL,
  nvidiaApiKey: env.NVIDIA_API_KEY?.trim() ?? "",
  nvidiaBaseUrl: env.NVIDIA_BASE_URL,
  nvidiaTextModel: env.NVIDIA_TEXT_MODEL,
};
let runtimeSettings: RuntimeAiSettings = { ...defaultRuntimeSettings };

let runtimePrimaryProvider: AiProviderName | null = null;

export function setRuntimePrimaryProvider(provider: AiProviderName): void {
  runtimePrimaryProvider = provider;
}

export function getRuntimePrimaryProvider(): AiProviderName {
  return runtimePrimaryProvider ?? env.AI_PRIMARY_PROVIDER;
}

export interface ChatTurnMessage {
  role: "user" | "assistant";
  text: string;
}

export interface ChatToolCall {
  name: string;
  args: Record<string, unknown>;
}

export interface ChatReplyResult {
  provider: AiProviderName;
  text: string;
  toolCalls: ChatToolCall[];
}

let geminiClient = runtimeSettings.geminiApiKey ? new GoogleGenAI({ apiKey: runtimeSettings.geminiApiKey }) : null;

function encryptSecret(value: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey, iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return `v1:${iv.toString("base64url")}:${cipher.getAuthTag().toString("base64url")}:${encrypted.toString("base64url")}`;
}

function decryptSecret(value: unknown): string {
  if (typeof value !== "string" || !value) return "";
  if (!value.startsWith("v1:")) return value;
  try {
    const [, ivText, tagText, encryptedText] = value.split(":");
    const decipher = crypto.createDecipheriv("aes-256-gcm", encryptionKey, Buffer.from(ivText, "base64url"));
    decipher.setAuthTag(Buffer.from(tagText, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(encryptedText, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return "";
  }
}

function applyRuntimeSettings(next: RuntimeAiSettings): void {
  runtimeSettings = { ...next };
  geminiClient = runtimeSettings.geminiApiKey ? new GoogleGenAI({ apiKey: runtimeSettings.geminiApiKey }) : null;
}

export async function loadRuntimeAiSettings(): Promise<RuntimeAiSettings> {
  const saved = await AppConfig.findOne({ key: AI_SETTINGS_KEY }).lean();
  if (saved?.value && typeof saved.value === "object") {
    const value = saved.value as Record<string, unknown>;
    applyRuntimeSettings({
      geminiApiKey: decryptSecret(value.geminiApiKey) || defaultRuntimeSettings.geminiApiKey,
      geminiTextModel: typeof value.geminiTextModel === "string" && value.geminiTextModel ? value.geminiTextModel : defaultRuntimeSettings.geminiTextModel,
      geminiLiveModel: typeof value.geminiLiveModel === "string" && value.geminiLiveModel ? value.geminiLiveModel : defaultRuntimeSettings.geminiLiveModel,
      nvidiaApiKey: decryptSecret(value.nvidiaApiKey) || defaultRuntimeSettings.nvidiaApiKey,
      nvidiaBaseUrl: typeof value.nvidiaBaseUrl === "string" && value.nvidiaBaseUrl ? value.nvidiaBaseUrl : defaultRuntimeSettings.nvidiaBaseUrl,
      nvidiaTextModel: typeof value.nvidiaTextModel === "string" && value.nvidiaTextModel ? value.nvidiaTextModel : defaultRuntimeSettings.nvidiaTextModel,
    });
  }
  return { ...runtimeSettings };
}

export async function updateRuntimeAiSettings(input: Partial<RuntimeAiSettings>): Promise<RuntimeAiSettings> {
  const next = { ...runtimeSettings, ...input };
  await AppConfig.findOneAndUpdate(
    { key: AI_SETTINGS_KEY },
    {
      value: {
        geminiApiKey: next.geminiApiKey ? encryptSecret(next.geminiApiKey) : "",
        geminiTextModel: next.geminiTextModel,
        geminiLiveModel: next.geminiLiveModel,
        nvidiaApiKey: next.nvidiaApiKey ? encryptSecret(next.nvidiaApiKey) : "",
        nvidiaBaseUrl: next.nvidiaBaseUrl,
        nvidiaTextModel: next.nvidiaTextModel,
      },
    },
    { upsert: true, new: true },
  );
  applyRuntimeSettings(next);
  return { ...runtimeSettings };
}

export function getRuntimeAiSettings(): RuntimeAiSettings {
  return { ...runtimeSettings };
}

export function getGeminiClient(): GoogleGenAI | null {
  return geminiClient;
}

export function getGeminiLiveModel(): string {
  return runtimeSettings.geminiLiveModel;
}

export function getProviderOrder(preferred?: AiProviderName): AiProviderName[] {
  const first = preferred ?? getRuntimePrimaryProvider();
  const candidates: AiProviderName[] = first === "nvidia" ? ["nvidia", "gemini"] : ["gemini", "nvidia"];
  return candidates.filter((provider) =>
    provider === "gemini" ? Boolean(runtimeSettings.geminiApiKey) : Boolean(runtimeSettings.nvidiaApiKey),
  );
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  }
  return trimmed;
}

async function callNvidiaChat(body: Record<string, unknown>): Promise<any> {
  if (!runtimeSettings.nvidiaApiKey) {
    throw new Error("NVIDIA_API_KEY is not configured");
  }
  const baseUrl = runtimeSettings.nvidiaBaseUrl.replace(/\/+$/, "");
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${runtimeSettings.nvidiaApiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`NVIDIA API ${response.status}: ${errText.slice(0, 300) || response.statusText}`);
  }
  return response.json();
}

function parseToolArguments(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === "object") return raw as Record<string, unknown>;
  if (typeof raw !== "string") return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

function cleanLooseToolValue(value: string): string {
  return value
    .replace(/<\|[^>]*\|>/g, "")
    .replace(/^\s*[|:=-]+\s*/, "")
    .replace(/[}\s]+$/, "")
    .trim();
}

function parseLooseNvidiaToolCalls(content: string): ChatToolCall[] {
  const calls: ChatToolCall[] = [];
  const match = content.match(/\b(show_code_problem|add_class_note)\s*\{([\s\S]*?)\}/i);
  if (!match) return calls;

  const name = match[1];
  const body = match[2];
  if (name === "add_class_note") {
    const note = cleanLooseToolValue(body.replace(/^\s*note\s*:\s*/i, ""));
    if (note) calls.push({ name, args: { note } });
    return calls;
  }

  const args: Record<string, unknown> = {};
  const fields = /(?:^|\s)(title|description|language|starter_code|starterCode)\s*:\s*/gi;
  const matches = [...body.matchAll(fields)];
  for (let index = 0; index < matches.length; index += 1) {
    const field = matches[index][1];
    const start = (matches[index].index ?? 0) + matches[index][0].length;
    const end = index + 1 < matches.length ? (matches[index + 1].index ?? body.length) : body.length;
    args[field] = cleanLooseToolValue(body.slice(start, end));
  }
  if (Object.keys(args).length) calls.push({ name, args });
  return calls;
}

function parseNvidiaToolCalls(message: any): ChatToolCall[] {
  const calls = Array.isArray(message?.tool_calls)
    ? message.tool_calls
    : message?.function_call
      ? [{ function: message.function_call }]
      : [];
  const parsed: ChatToolCall[] = [];
  for (const call of calls) {
    const functionData = call?.function ?? call;
    const name = functionData?.name;
    if (typeof name === "string" && name) parsed.push({ name, args: parseToolArguments(functionData.arguments ?? functionData.args) });
  }

  // Some NVIDIA-compatible models emit the tool call as text instead of using
  // the OpenAI tool_calls field. Recover the common <tool_call>{...}</tool_call>
  // and plain JSON forms so UI actions are not lost.
  const content = typeof message?.content === "string" ? message.content : "";
  const taggedCandidates: string[] = [];
  for (const match of content.matchAll(/(?:<tool_call>|<\|tool_call\|>|\[TOOL_CALL\])\s*([\s\S]*?)\s*(?:<\/tool_call>|<\|tool_call\|>|\[\/TOOL_CALL\])/gi)) taggedCandidates.push(match[1]);
  const candidates = [...taggedCandidates, ...(content.trim().startsWith("{") ? [content.trim()] : [])];
  for (const candidate of candidates) {
    try {
      const parsedCall = JSON.parse(candidate) as any;
      const functionData = parsedCall.function ?? parsedCall;
      const name = parsedCall.name ?? functionData.name ?? parsedCall.tool;
      const args = parsedCall.arguments ?? parsedCall.args ?? parsedCall.parameters ?? functionData.arguments ?? functionData.args ?? functionData.parameters;
      if (typeof name === "string" && name) parsed.push({ name, args: parseToolArguments(args) });
    } catch {
      // Leave normal spoken text untouched when it is not valid tool JSON.
    }
  }
  parsed.push(...parseLooseNvidiaToolCalls(content));
  return parsed.filter((call, index, all) => all.findIndex((item) => item.name === call.name && JSON.stringify(item.args) === JSON.stringify(call.args)) === index);
}

function isExplicitCodingRequest(text: string): boolean {
  return /\b(?:coding problem|coding task|code editor|programming problem|algorithm problem|leetcode|write (?:the )?(?:code|solution)|give me (?:a )?code)\b/i.test(text);
}

export async function generateStructuredJson<T>(options: {
  prompt: string;
  schemaName: string;
  jsonSchema: Record<string, unknown>;
  zodSchema: z.ZodType<T>;
  temperature?: number;
}): Promise<{ data: T; provider: AiProviderName }> {
  const providers = getProviderOrder();
  if (providers.length === 0) {
    throw new Error("No AI provider API key is configured (set GEMINI_API_KEY or NVIDIA_API_KEY)");
  }

  const errors: string[] = [];
  const temperature = options.temperature ?? 0.2;

  for (const provider of providers) {
    try {
      if (provider === "gemini") {
        if (!geminiClient) throw new Error("Gemini client not initialized");
        const response = await geminiClient.models.generateContent({
          model: runtimeSettings.geminiTextModel,
          contents: options.prompt,
          config: {
            responseMimeType: "application/json",
            responseJsonSchema: options.jsonSchema,
            temperature,
          },
        });
        if (!response.text) throw new Error("Gemini returned an empty response");
        const parsed = options.zodSchema.parse(JSON.parse(stripJsonFences(response.text)));
        return { data: parsed, provider: "gemini" };
      }

      // NVIDIA NIM (OpenAI-compatible): try strict json_schema first, then fallback to json_object.
      let payload: any;
      try {
        payload = await callNvidiaChat({
          model: runtimeSettings.nvidiaTextModel,
          messages: [
            { role: "system", content: "Return strictly valid JSON matching the requested schema. Do not include markdown or extra text." },
            { role: "user", content: options.prompt },
          ],
          temperature,
          response_format: {
            type: "json_schema",
            json_schema: { name: options.schemaName, schema: options.jsonSchema },
          },
        });
      } catch (schemaError) {
        console.warn("[AI] NVIDIA json_schema failed, retrying with json_object:", schemaError instanceof Error ? schemaError.message : schemaError);
        payload = await callNvidiaChat({
          model: runtimeSettings.nvidiaTextModel,
          messages: [
            { role: "system", content: `Return strictly valid JSON only matching this schema: ${JSON.stringify(options.jsonSchema)}` },
            { role: "user", content: options.prompt },
          ],
          temperature,
          response_format: { type: "json_object" },
        });
      }

      const content = payload?.choices?.[0]?.message?.content;
      if (typeof content !== "string" || !content.trim()) {
        throw new Error("NVIDIA returned an empty response");
      }
      const parsed = options.zodSchema.parse(JSON.parse(stripJsonFences(content)));
      return { data: parsed, provider: "nvidia" };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      errors.push(`${provider}: ${msg}`);
      console.warn(`[AI Failover] ${provider} failed for ${options.schemaName}, trying fallback if available:`, msg);
    }
  }

  throw new Error(`All AI providers failed (${errors.join(" | ")})`);
}

const NON_ENGLISH_SCRIPT_RE = /[\u0600-\u06FF\u0900-\u0DFF\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]/;

/**
 * Ensures ASR/transcript fragments are always English Latin text.
 * Zero-cost fast path when text already contains only English/Latin characters.
 */
export async function normalizeToEnglish(text: string): Promise<string> {
  if (!text || !NON_ENGLISH_SCRIPT_RE.test(text)) return text;

  const leadingSpace = new RegExp("^\\s*").exec(text)?.[0] ?? "";
  const trailingSpace = /\s*$/.exec(text)?.[0] ?? "";
  const prompt = `Convert or translate this spoken-audio transcript fragment into natural English (Latin alphabet only). Keep it concise and preserve the speaker's intended English words if it was phonetic Indian-English (for example "गुड मॉर्निंग भारत" -> "Good morning Bharath"). Return ONLY the English text:\n${text.trim()}`;

  for (const provider of getProviderOrder()) {
    try {
      if (provider === "gemini" && geminiClient) {
        const res = await geminiClient.models.generateContent({
          model: runtimeSettings.geminiTextModel,
          contents: prompt,
          config: { temperature: 0 },
        });
        const out = res.text?.trim();
        if (out) return `${leadingSpace}${out}${trailingSpace}`;
      } else if (provider === "nvidia" && runtimeSettings.nvidiaApiKey) {
        const payload = await callNvidiaChat({
          model: runtimeSettings.nvidiaTextModel,
          messages: [{ role: "user", content: prompt }],
          temperature: 0,
          max_tokens: 120,
        });
        const out = payload?.choices?.[0]?.message?.content?.trim();
        if (out) return `${leadingSpace}${out}${trailingSpace}`;
      }
    } catch (err) {
      console.warn(`[normalizeToEnglish] ${provider} failed:`, err instanceof Error ? err.message : err);
    }
  }
  return text.replace(NON_ENGLISH_SCRIPT_RE, "").trim() ? `${leadingSpace}${text.replace(NON_ENGLISH_SCRIPT_RE, "").trim()}${trailingSpace}` : " ";
}

export async function generateChatReply(options: {
  systemInstruction: string;
  history: ChatTurnMessage[];
  tools?: FunctionDeclaration[];
  preferredProvider?: AiProviderName;
}): Promise<ChatReplyResult> {
  const providers = getProviderOrder(options.preferredProvider);
  if (providers.length === 0) {
    throw new Error("No AI provider API key is configured");
  }

  const errors: string[] = [];

  for (const provider of providers) {
    try {
      if (provider === "nvidia") {
        const messages = [
          {
            role: "system",
            content: `${options.systemInstruction}\n\nIMPORTANT: Keep your spoken response natural, warm, and concise (2-4 short sentences) without markdown formatting or bullet symbols so it reads clearly aloud. When the student asks for a coding problem or coding task, you MUST call show_code_problem with title, description, language, and starter_code. Do not merely say that you provided the code; use the tool so it appears in the student's editor. Whenever you give a key teaching point, correction, mistake-to-fix, or phrasing tip, you MUST call add_class_note with a concise note. Tool calls must use the exact names and JSON arguments from the tool definitions.`,
          },
          ...options.history.slice(-20).map((turn) => ({
            role: turn.role,
            content: turn.text,
          })),
        ];

        const openAiTools = options.tools?.map((tool) => ({
          type: "function",
          function: {
            name: tool.name,
            description: tool.description ?? "",
            parameters: tool.parameters ?? { type: "object", properties: {} },
          },
        }));

        const lastUserMessage = [...options.history].reverse().find((turn) => turn.role === "user")?.text ?? "";
        const codingToolRequested = Boolean(
          openAiTools?.some((tool) => tool.function.name === "show_code_problem") &&
          isExplicitCodingRequest(lastUserMessage),
        );

        const payload = await callNvidiaChat({
          model: runtimeSettings.nvidiaTextModel,
          messages,
          temperature: 0.6,
          ...(openAiTools?.length
            ? {
                tools: openAiTools,
                tool_choice: codingToolRequested
                  ? { type: "function", function: { name: "show_code_problem" } }
                  : "auto",
              }
            : {}),
        });

        const choice = payload?.choices?.[0]?.message;
        const toolCalls = parseNvidiaToolCalls(choice);

        const rawText = typeof choice?.content === "string" ? choice.content.trim() : "";
        const looseToolPattern = /\b(?:show_code_problem|add_class_note)\s*\{[\s\S]*?\}/i;
        const cleanedText = rawText.replace(looseToolPattern, "").replace(/<tool_call>[\s\S]*?<\/tool_call>/gi, "").trim();
        const isToolPayloadText = /<tool_call>|<\|tool_call\|>/i.test(rawText) || (rawText.startsWith("{") && toolCalls.length > 0);
        let text = isToolPayloadText ? "" : cleanedText;
        if (!text && toolCalls.length > 0) {
          text = "Got it — let's continue with that.";
        }
        if (!text) throw new Error("NVIDIA returned an empty chat reply");
        return { provider: "nvidia", text, toolCalls };
      }

      if (!geminiClient) throw new Error("Gemini client not initialized");
      const contents = options.history.slice(-20).map((turn) => ({
        role: turn.role === "assistant" ? "model" : "user",
        parts: [{ text: turn.text }],
      }));
      const response = await geminiClient.models.generateContent({
        model: runtimeSettings.geminiTextModel,
        contents,
        config: {
          systemInstruction: `${options.systemInstruction}\n\nKeep your reply conversational and concise (2-4 short sentences) without markdown formatting.`,
          temperature: 0.6,
          ...(options.tools?.length ? { tools: [{ functionDeclarations: options.tools }] } : {}),
        },
      });

      const toolCalls: ChatToolCall[] = (response.functionCalls ?? [])
        .filter((call) => Boolean(call.name))
        .map((call) => ({
          name: call.name!,
          args: (call.args ?? {}) as Record<string, unknown>,
        }));
      const text = response.text?.trim() || (toolCalls.length > 0 ? "Got it — let's continue with that." : "");
      if (!text) throw new Error("Gemini returned an empty chat reply");
      return { provider: "gemini", text, toolCalls };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      errors.push(`${provider}: ${msg}`);
      console.warn(`[AI Chat Failover] ${provider} failed, trying fallback if available:`, msg);
    }
  }

  throw new Error(`All AI providers failed (${errors.join(" | ")})`);
}

const NON_ENGLISH_SCRIPT_RE_DUPLICATE = /[\u0600-\u06FF\u0900-\u0DFF\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]/;
async function normalizeToEnglishDuplicate(text: string): Promise<string> {
  if (!text || !NON_ENGLISH_SCRIPT_RE.test(text)) return text;

  const leadingSpace = new RegExp("^\\s*").exec(text)?.[0] ?? "";
  const trailingSpace = /\s*$/.exec(text)?.[0] ?? "";
  const prompt = `Convert or translate this spoken-audio transcript fragment into natural English (Latin alphabet only). Keep it concise and preserve the speaker's intended English words if it was phonetic Indian-English (for example "गुड मॉर्निंग भारत" -> "Good morning Bharath"). Return ONLY the English text:\n${text.trim()}`;

  for (const provider of getProviderOrder()) {
    try {
      if (provider === "gemini" && geminiClient) {
        const res = await geminiClient.models.generateContent({
        model: runtimeSettings.geminiTextModel,
          contents: prompt,
          config: { temperature: 0 },
        });
        const out = res.text?.trim();
        if (out) return `${leadingSpace}${out}${trailingSpace}`;
      } else if (provider === "nvidia" && runtimeSettings.nvidiaApiKey) {
        const payload = await callNvidiaChat({
          model: runtimeSettings.nvidiaTextModel,
          messages: [{ role: "user", content: prompt }],
          temperature: 0,
          max_tokens: 120,
        });
        const out = payload?.choices?.[0]?.message?.content?.trim();
        if (out) return `${leadingSpace}${out}${trailingSpace}`;
      }
    } catch (err) {
      console.warn(`[normalizeToEnglish] ${provider} failed:`, err instanceof Error ? err.message : err);
    }
  }
  return text.replace(NON_ENGLISH_SCRIPT_RE, "").trim() ? `${leadingSpace}${text.replace(NON_ENGLISH_SCRIPT_RE, "").trim()}${trailingSpace}` : " ";
}
