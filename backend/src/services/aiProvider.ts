/**
 * @file backend/src/services/aiProvider.ts
 * Multi-provider AI service with automatic failover.
 *
 * Providers: Gemini (native SDK, live voice) plus NVIDIA, xAI Grok, Groq,
 * OpenRouter, Cloudflare Workers AI and Cohere (OpenAI-compatible).
 * Keys/models are managed from the admin dashboard, stored AES-256-GCM
 * encrypted in MongoDB, and fall back to environment variables.
 */

import { GoogleGenAI, Modality, type FunctionDeclaration } from "@google/genai";
import { z } from "zod";
import crypto from "crypto";
import { AppConfig } from "../models";
import { env } from "../lib/env";
import { PROVIDERS, PROVIDER_IDS, isProviderId, type AiProviderName } from "./aiProviders";

export type { AiProviderName } from "./aiProviders";

export interface ProviderConfig {
  apiKey: string;
  model: string;
  liveModel: string;
  baseUrl: string;
  accountId: string;
  /** Extra model ids the admin saved for this provider (shown as quick picks). */
  models: string[];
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

export interface ProviderTestResult {
  ok: boolean;
  latencyMs: number;
  model: string;
  sample?: string;
  error?: string;
  warning?: string;
  live?: { ok: boolean; model: string; error?: string };
}

const AI_SETTINGS_KEY = "aiProviderSettings";
const PRIMARY_KEY = "aiPrimaryProvider";
const encryptionKey = crypto.createHash("sha256").update(env.JWT_SECRET).digest();

const envKeys: Record<AiProviderName, string> = {
  gemini: env.GEMINI_API_KEY?.trim() ?? "",
  nvidia: env.NVIDIA_API_KEY?.trim() ?? "",
  mistral: env.MISTRAL_API_KEY?.trim() ?? "",
  xai: env.XAI_API_KEY?.trim() ?? "",
  groq: env.GROQ_API_KEY?.trim() ?? "",
  openrouter: env.OPENROUTER_API_KEY?.trim() ?? "",
  cloudflare: env.CLOUDFLARE_API_TOKEN?.trim() ?? "",
  cohere: env.COHERE_API_KEY?.trim() ?? "",
};

function defaultConfig(id: AiProviderName): ProviderConfig {
  const meta = PROVIDERS[id];
  return {
    apiKey: envKeys[id],
    model: id === "gemini" ? env.GEMINI_TEXT_MODEL : id === "nvidia" ? env.NVIDIA_TEXT_MODEL : meta.defaultModel,
    liveModel: id === "gemini" ? env.GEMINI_LIVE_MODEL : "",
    baseUrl: id === "nvidia" ? env.NVIDIA_BASE_URL : "",
    accountId: id === "cloudflare" ? env.CLOUDFLARE_ACCOUNT_ID?.trim() ?? "" : "",
    models: [],
  };
}

function cleanModelList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter((item) => item && item.length <= 200))].slice(0, 50);
}

const defaults = Object.fromEntries(PROVIDER_IDS.map((id) => [id, defaultConfig(id)])) as Record<AiProviderName, ProviderConfig>;
let runtime: Record<AiProviderName, ProviderConfig> = structuredClone(defaults);
let runtimePrimaryProvider: AiProviderName | null = null;
let geminiClient: GoogleGenAI | null = runtime.gemini.apiKey ? new GoogleGenAI({ apiKey: runtime.gemini.apiKey }) : null;

// ───────────────────────── encryption ─────────────────────────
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

const str = (value: unknown) => (typeof value === "string" ? value.trim() : "");

// ───────────────────────── persistence ─────────────────────────
function applyRuntime(next: Record<AiProviderName, ProviderConfig>): void {
  const keyChanged = next.gemini.apiKey !== runtime.gemini.apiKey;
  runtime = next;
  if (keyChanged || (!geminiClient && runtime.gemini.apiKey)) {
    geminiClient = runtime.gemini.apiKey ? new GoogleGenAI({ apiKey: runtime.gemini.apiKey }) : null;
  }
}

/** Reads v2 settings, or migrates the original flat Gemini/NVIDIA format. */
function parseStored(value: Record<string, unknown>): Record<AiProviderName, ProviderConfig> {
  const next = structuredClone(defaults);
  const providers = value.providers as Record<string, Record<string, unknown>> | undefined;
  if (providers && typeof providers === "object") {
    for (const id of PROVIDER_IDS) {
      const saved = providers[id];
      if (!saved || typeof saved !== "object") continue;
      next[id] = {
        apiKey: saved.keyRemoved === true ? "" : decryptSecret(saved.apiKey) || defaults[id].apiKey,
        model: str(saved.model) || defaults[id].model,
        liveModel: str(saved.liveModel) || defaults[id].liveModel,
        baseUrl: str(saved.baseUrl) || defaults[id].baseUrl,
        accountId: str(saved.accountId) || defaults[id].accountId,
        models: cleanModelList(saved.models),
      };
    }
    return next;
  }
  next.gemini = {
    ...next.gemini,
    apiKey: decryptSecret(value.geminiApiKey) || defaults.gemini.apiKey,
    model: str(value.geminiTextModel) || defaults.gemini.model,
    liveModel: str(value.geminiLiveModel) || defaults.gemini.liveModel,
  };
  next.nvidia = {
    ...next.nvidia,
    apiKey: decryptSecret(value.nvidiaApiKey) || defaults.nvidia.apiKey,
    model: str(value.nvidiaTextModel) || defaults.nvidia.model,
    baseUrl: str(value.nvidiaBaseUrl) || defaults.nvidia.baseUrl,
  };
  return next;
}

async function persist(next: Record<AiProviderName, ProviderConfig>, removedKeys: Set<AiProviderName>): Promise<void> {
  const providers: Record<string, unknown> = {};
  for (const id of PROVIDER_IDS) {
    const cfg = next[id];
    providers[id] = {
      apiKey: cfg.apiKey ? encryptSecret(cfg.apiKey) : "",
      keyRemoved: removedKeys.has(id) || undefined,
      model: cfg.model,
      liveModel: cfg.liveModel,
      baseUrl: cfg.baseUrl,
      accountId: cfg.accountId,
      models: cfg.models,
    };
  }
  await AppConfig.findOneAndUpdate({ key: AI_SETTINGS_KEY }, { value: { version: 2, providers } }, { upsert: true, new: true });
}

let removedKeyFlags = new Set<AiProviderName>();

export async function loadRuntimeAiSettings(): Promise<void> {
  const [saved, savedPrimary] = await Promise.all([
    AppConfig.findOne({ key: AI_SETTINGS_KEY }).lean(),
    AppConfig.findOne({ key: PRIMARY_KEY }).lean(),
  ]);
  const primary = String(savedPrimary?.value ?? "");
  if (isProviderId(primary)) runtimePrimaryProvider = primary;
  if (saved?.value && typeof saved.value === "object") {
    const value = saved.value as Record<string, unknown>;
    const providers = value.providers as Record<string, Record<string, unknown>> | undefined;
    removedKeyFlags = new Set(PROVIDER_IDS.filter((id) => providers?.[id]?.keyRemoved === true));
    applyRuntime(parseStored(value));
  }
}

/**
 * Updates one provider. `apiKey: ""`/undefined keeps the current key,
 * `apiKey: null` removes it (an env key is then ignored too).
 */
export async function updateProviderConfig(
  id: AiProviderName,
  patch: { apiKey?: string | null; model?: string; liveModel?: string; baseUrl?: string; accountId?: string; models?: string[] },
): Promise<ProviderConfig> {
  const next = structuredClone(runtime);
  const current = next[id];
  if (patch.apiKey === null) {
    current.apiKey = "";
    removedKeyFlags.add(id);
  } else if (patch.apiKey?.trim()) {
    current.apiKey = patch.apiKey.trim();
    removedKeyFlags.delete(id);
  }
  if (patch.model?.trim()) current.model = patch.model.trim();
  if (patch.liveModel?.trim()) current.liveModel = patch.liveModel.trim();
  if (patch.baseUrl !== undefined) current.baseUrl = patch.baseUrl.trim() || defaults[id].baseUrl;
  if (patch.accountId !== undefined) current.accountId = patch.accountId.trim();
  if (patch.models !== undefined) current.models = cleanModelList(patch.models);
  await persist(next, removedKeyFlags);
  applyRuntime(next);
  return { ...next[id] };
}

export async function setPrimaryProvider(provider: AiProviderName): Promise<void> {
  await AppConfig.findOneAndUpdate({ key: PRIMARY_KEY }, { value: provider }, { upsert: true, new: true });
  runtimePrimaryProvider = provider;
}

export function setRuntimePrimaryProvider(provider: AiProviderName): void {
  runtimePrimaryProvider = provider;
}

export function getRuntimePrimaryProvider(): AiProviderName {
  return runtimePrimaryProvider ?? env.AI_PRIMARY_PROVIDER;
}

export function getProviderConfig(id: AiProviderName): ProviderConfig {
  return { ...runtime[id] };
}

export function isProviderConfigured(id: AiProviderName, cfg: ProviderConfig = runtime[id]): boolean {
  if (!cfg.apiKey) return false;
  if (PROVIDERS[id].needsAccountId && !cfg.accountId) return false;
  return true;
}

export function hasAnyChatProvider(): boolean {
  return PROVIDER_IDS.some((id) => isProviderConfigured(id));
}

export function getGeminiClient(): GoogleGenAI | null {
  return geminiClient;
}

export function getGeminiLiveModel(): string {
  return runtime.gemini.liveModel;
}

/** Primary first, then every other configured provider in catalogue order. */
export function getProviderOrder(preferred?: AiProviderName): AiProviderName[] {
  const first = preferred ?? getRuntimePrimaryProvider();
  return [first, ...PROVIDER_IDS.filter((id) => id !== first)].filter((id) => isProviderConfigured(id));
}

export function maskKey(key: string): string {
  return key ? `••••${key.slice(-4)}` : "";
}

// ───────────────────────── OpenAI-compatible adapter ─────────────────────────
function resolveBaseUrl(id: AiProviderName, cfg: ProviderConfig): string {
  const base = (cfg.baseUrl || PROVIDERS[id].defaultBaseUrl).replace(/\/+$/, "");
  return base.replace("{accountId}", encodeURIComponent(cfg.accountId));
}

function providerHeaders(id: AiProviderName, cfg: ProviderConfig): Record<string, string> {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${cfg.apiKey}`,
    ...(PROVIDERS[id].extraHeaders ?? {}),
    ...(id === "openrouter" ? { "HTTP-Referer": env.WEB_ORIGIN } : {}),
  };
}

async function postChat(id: AiProviderName, cfg: ProviderConfig, body: Record<string, unknown>, timeoutMs = 45_000): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${resolveBaseUrl(id, cfg)}/chat/completions`, {
      method: "POST",
      headers: providerHeaders(id, cfg),
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      const error = new Error(`${PROVIDERS[id].label} API ${response.status}: ${errText.slice(0, 300) || response.statusText}`) as Error & { status?: number };
      error.status = response.status;
      throw error;
    }
    return await response.json();
  } catch (error) {
    if ((error as Error).name === "AbortError") throw new Error(`${PROVIDERS[id].label} timed out after ${Math.round(timeoutMs / 1000)}s`);
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Calls /chat/completions. If a model rejects tool calling (400/422), retries
 * without a forced tool_choice, then without tools, so every provider works.
 */
async function callOpenAiChat(id: AiProviderName, body: Record<string, unknown>, cfg: ProviderConfig = runtime[id]): Promise<any> {
  if (!isProviderConfigured(id, cfg)) throw new Error(`${PROVIDERS[id].label} is not configured`);
  const model = String(body.model ?? cfg.model);
  const attempts: Record<string, unknown>[] = [{ ...body, model }];
  if (body.tools) {
    if (body.tool_choice && body.tool_choice !== "auto") attempts.push({ ...body, model, tool_choice: "auto" });
    const { tools: _tools, tool_choice: _choice, ...withoutTools } = body;
    attempts.push({ ...withoutTools, model });
  }
  let lastError: unknown;
  for (const attempt of attempts) {
    try {
      return await postChat(id, cfg, attempt);
    } catch (error) {
      lastError = error;
      const status = (error as { status?: number }).status;
      if (status !== 400 && status !== 422) throw error;
    }
  }
  throw lastError;
}

// ───────────────────────── tool-call parsing ─────────────────────────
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

function parseLooseToolCalls(content: string): ChatToolCall[] {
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

function parseOpenAiToolCalls(message: any): ChatToolCall[] {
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
  // Some open models emit tool calls as text instead of the tool_calls field.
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
      // Normal text, not tool JSON.
    }
  }
  parsed.push(...parseLooseToolCalls(content));
  return parsed.filter((call, index, all) => all.findIndex((item) => item.name === call.name && JSON.stringify(item.args) === JSON.stringify(call.args)) === index);
}

function isExplicitCodingRequest(text: string): boolean {
  return /\b(?:coding problem|coding task|code editor|programming problem|algorithm problem|leetcode|write (?:the )?(?:code|solution)|give me (?:a )?code)\b/i.test(text);
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  }
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace > 0 && lastBrace > firstBrace) return trimmed.slice(firstBrace, lastBrace + 1);
  return trimmed;
}

function messageText(payload: any): string {
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) return content.map((part: any) => part?.text ?? "").join("");
  return "";
}

// ───────────────────────── public generation API ─────────────────────────
export async function generateStructuredJson<T>(options: {
  prompt: string;
  schemaName: string;
  jsonSchema: Record<string, unknown>;
  zodSchema: z.ZodType<T, z.ZodTypeDef, unknown>;
  temperature?: number;
}): Promise<{ data: T; provider: AiProviderName }> {
  const providers = getProviderOrder();
  if (providers.length === 0) {
    throw new Error("No AI provider API key is configured. Add one in the admin dashboard → AI providers.");
  }
  const errors: string[] = [];
  const temperature = options.temperature ?? 0.2;

  for (const provider of providers) {
    try {
      if (provider === "gemini") {
        if (!geminiClient) throw new Error("Gemini client not initialized");
        const response = await geminiClient.models.generateContent({
          model: runtime.gemini.model,
          contents: options.prompt,
          config: { responseMimeType: "application/json", responseJsonSchema: options.jsonSchema, temperature },
        });
        if (!response.text) throw new Error("Gemini returned an empty response");
        return { data: options.zodSchema.parse(JSON.parse(stripJsonFences(response.text))), provider };
      }

      let payload: any;
      try {
        payload = await callOpenAiChat(provider, {
          messages: [
            { role: "system", content: "Return strictly valid JSON matching the requested schema. Do not include markdown or extra text." },
            { role: "user", content: options.prompt },
          ],
          temperature,
          response_format: { type: "json_schema", json_schema: { name: options.schemaName, schema: options.jsonSchema } },
        });
      } catch (schemaError) {
        console.warn(`[AI] ${provider} json_schema failed, retrying with plain JSON instructions:`, schemaError instanceof Error ? schemaError.message : schemaError);
        payload = await callOpenAiChat(provider, {
          messages: [
            { role: "system", content: `Return strictly valid JSON only (no markdown) matching this JSON schema: ${JSON.stringify(options.jsonSchema)}` },
            { role: "user", content: options.prompt },
          ],
          temperature,
        });
      }
      const content = messageText(payload);
      if (!content.trim()) throw new Error(`${PROVIDERS[provider].label} returned an empty response`);
      return { data: options.zodSchema.parse(JSON.parse(stripJsonFences(content))), provider };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      errors.push(`${provider}: ${msg}`);
      console.warn(`[AI Failover] ${provider} failed for ${options.schemaName}, trying fallback if available:`, msg);
    }
  }
  throw new Error(`All AI providers failed (${errors.join(" | ")})`);
}

const NON_ENGLISH_SCRIPT_RE = /[؀-ۿऀ-෿一-鿿぀-ヿ가-힯]/;

/** Ensures transcript fragments are English Latin text (fast path when already English). */
export async function normalizeToEnglish(text: string): Promise<string> {
  if (!text || !NON_ENGLISH_SCRIPT_RE.test(text)) return text;
  const leadingSpace = /^\s*/.exec(text)?.[0] ?? "";
  const trailingSpace = /\s*$/.exec(text)?.[0] ?? "";
  const prompt = `Convert or translate this spoken-audio transcript fragment into natural English (Latin alphabet only). Keep it concise and preserve the speaker's intended English words if it was phonetic Indian-English (for example "गुड मॉर्निंग भारत" -> "Good morning Bharath"). Return ONLY the English text:\n${text.trim()}`;

  for (const provider of getProviderOrder()) {
    try {
      let out = "";
      if (provider === "gemini") {
        if (!geminiClient) continue;
        const res = await geminiClient.models.generateContent({ model: runtime.gemini.model, contents: prompt, config: { temperature: 0 } });
        out = res.text?.trim() ?? "";
      } else {
        out = messageText(await callOpenAiChat(provider, { messages: [{ role: "user", content: prompt }], temperature: 0, max_tokens: 120 })).trim();
      }
      if (out) return `${leadingSpace}${out}${trailingSpace}`;
    } catch (err) {
      console.warn(`[normalizeToEnglish] ${provider} failed:`, err instanceof Error ? err.message : err);
    }
  }
  const stripped = text.replace(NON_ENGLISH_SCRIPT_RE, "").trim();
  return stripped ? `${leadingSpace}${stripped}${trailingSpace}` : " ";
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
      if (provider === "gemini") {
        if (!geminiClient) throw new Error("Gemini client not initialized");
        const contents = options.history.slice(-20).map((turn) => ({
          role: turn.role === "assistant" ? "model" : "user",
          parts: [{ text: turn.text }],
        }));
        const response = await geminiClient.models.generateContent({
          model: runtime.gemini.model,
          contents,
          config: {
            systemInstruction: `${options.systemInstruction}\n\nKeep your reply conversational and concise (2-4 short sentences) without markdown formatting.`,
            temperature: 0.6,
            ...(options.tools?.length ? { tools: [{ functionDeclarations: options.tools }] } : {}),
          },
        });
        const toolCalls: ChatToolCall[] = (response.functionCalls ?? [])
          .filter((call) => Boolean(call.name))
          .map((call) => ({ name: call.name!, args: (call.args ?? {}) as Record<string, unknown> }));
        const text = response.text?.trim() || (toolCalls.length > 0 ? "Got it — let's continue with that." : "");
        if (!text) throw new Error("Gemini returned an empty chat reply");
        return { provider, text, toolCalls };
      }

      const messages = [
        {
          role: "system",
          content: `${options.systemInstruction}\n\nIMPORTANT: Keep your spoken response natural, warm, and concise (2-4 short sentences) without markdown formatting or bullet symbols so it reads clearly aloud. When the student asks for a coding problem or coding task, you MUST call show_code_problem with title, description, language, and starter_code. Whenever you give a key teaching point, correction, mistake-to-fix, or phrasing tip, you MUST call add_class_note with a concise note. Tool calls must use the exact names and JSON arguments from the tool definitions.`,
        },
        ...options.history.slice(-20).map((turn) => ({ role: turn.role, content: turn.text })),
      ];
      const openAiTools = options.tools?.map((tool) => ({
        type: "function",
        function: { name: tool.name, description: tool.description ?? "", parameters: tool.parameters ?? { type: "object", properties: {} } },
      }));
      const lastUserMessage = [...options.history].reverse().find((turn) => turn.role === "user")?.text ?? "";
      const codingToolRequested = Boolean(openAiTools?.some((tool) => tool.function.name === "show_code_problem") && isExplicitCodingRequest(lastUserMessage));

      const payload = await callOpenAiChat(provider, {
        messages,
        temperature: 0.6,
        ...(openAiTools?.length
          ? { tools: openAiTools, tool_choice: codingToolRequested ? { type: "function", function: { name: "show_code_problem" } } : "auto" }
          : {}),
      });
      const choice = payload?.choices?.[0]?.message;
      const toolCalls = parseOpenAiToolCalls(choice);
      const rawText = messageText(payload).trim();
      // Some models write argument-less tools as plain words ("… snippets. end_interview").
      // Treat those as real calls and never let a tool name be read aloud.
      for (const bare of ["end_interview", "next_topic"]) {
        if (new RegExp(`\\b${bare}\\b`).test(rawText) && !toolCalls.some((call) => call.name === bare)) {
          if (bare === "end_interview") toolCalls.push({ name: bare, args: {} });
        }
      }
      const cleanedText = rawText
        .replace(/\b(?:show_code_problem|add_class_note)\s*\{[\s\S]*?\}/i, "")
        .replace(/<tool_call>[\s\S]*?<\/tool_call>/gi, "")
        .replace(/<think>[\s\S]*?<\/think>/gi, "")
        .replace(/\(?\b(?:end_interview|next_topic|save_evaluation|add_class_note|show_code_problem|request_add_technology)\b(?:\(\))?\)?\.?/g, "")
        .replace(/\s{2,}/g, " ")
        .trim();
      const isToolPayloadText = /<tool_call>|<\|tool_call\|>/i.test(rawText) || (rawText.startsWith("{") && toolCalls.length > 0);
      let text = isToolPayloadText ? "" : cleanedText;
      if (!text && toolCalls.length > 0) text = "Got it — let's continue with that.";
      if (!text) throw new Error(`${PROVIDERS[provider].label} returned an empty chat reply`);
      return { provider, text, toolCalls };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      errors.push(`${provider}: ${msg}`);
      console.warn(`[AI Chat Failover] ${provider} failed, trying fallback if available:`, msg);
    }
  }
  throw new Error(`All AI providers failed (${errors.join(" | ")})`);
}

// ───────────────────────── admin: test + model discovery ─────────────────────────
function mergedConfig(id: AiProviderName, override: Partial<ProviderConfig> = {}): ProviderConfig {
  const current = runtime[id];
  return {
    apiKey: override.apiKey?.trim() || current.apiKey,
    model: override.model?.trim() || current.model,
    liveModel: override.liveModel?.trim() || current.liveModel,
    baseUrl: override.baseUrl !== undefined ? override.baseUrl.trim() || defaults[id].baseUrl : current.baseUrl,
    accountId: override.accountId !== undefined ? override.accountId.trim() : current.accountId,
    models: current.models,
  };
}

function shortError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  const status = raw.match(/^(.*? API \d{3}):/)?.[1];
  const json = raw.match(/"(?:message|error|detail)"\s*:\s*"([^"]+)"/);
  const text = json ? json[1] : raw.replace(/^.*? API \d{3}:\s*/, "");
  return (status ? `${status}: ${text}` : text).slice(0, 240);
}

async function testGeminiLive(client: GoogleGenAI, model: string): Promise<{ ok: boolean; error?: string }> {
  return new Promise((resolve) => {
    let settled = false;
    let session: { close: () => void } | null = null;
    const done = (result: { ok: boolean; error?: string }) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { session?.close(); } catch { /* ignore */ }
      resolve(result);
    };
    const timer = setTimeout(() => done({ ok: false, error: "Timed out connecting to the live model" }), 15_000);
    client.live.connect({
      model,
      config: { responseModalities: [Modality.AUDIO] },
      callbacks: {
        onopen: () => setTimeout(() => done({ ok: true }), 1200),
        onmessage: () => undefined,
        onerror: (event: unknown) => done({ ok: false, error: shortError((event as { message?: string })?.message ?? event) }),
        onclose: (event: unknown) => {
          const code = (event as { code?: number })?.code;
          if (code && code !== 1000) done({ ok: false, error: `Closed ${code} ${(event as { reason?: string })?.reason ?? ""}`.trim() });
        },
      },
    }).then((s) => { session = s; if (settled) { try { s.close(); } catch { /* ignore */ } } }).catch((error: unknown) => done({ ok: false, error: shortError(error) }));
  });
}

const TRANSIENT_ERROR = /\b(429|500|502|503|504)\b|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded|rate.?limit|try again later|timed out/i;

/**
 * Sends a tiny prompt with the given (or saved) settings. Never stores anything.
 * Busy/rate-limited responses are retried once; if still busy the key is
 * treated as valid (the provider authenticated it) with a warning.
 */
export async function testProvider(id: AiProviderName, override: Partial<ProviderConfig> = {}): Promise<ProviderTestResult> {
  const first = await testProviderOnce(id, override);
  if (first.ok || !first.error || !TRANSIENT_ERROR.test(first.error)) return first;
  await new Promise((resolve) => setTimeout(resolve, 2000));
  const second = await testProviderOnce(id, override);
  if (second.ok || !second.error || !TRANSIENT_ERROR.test(second.error)) return second;
  return { ...second, ok: true, warning: `Key accepted, but the model is busy right now (${second.error}). It should work once demand drops.` };
}

async function testProviderOnce(id: AiProviderName, override: Partial<ProviderConfig> = {}): Promise<ProviderTestResult> {
  const cfg = mergedConfig(id, override);
  const started = Date.now();
  if (!cfg.apiKey) return { ok: false, latencyMs: 0, model: cfg.model, error: "No API key entered or saved" };
  if (PROVIDERS[id].needsAccountId && !cfg.accountId) return { ok: false, latencyMs: 0, model: cfg.model, error: "Cloudflare account ID is required" };
  const prompt = "Reply with exactly: Connection OK";
  try {
    if (id === "gemini") {
      const client = new GoogleGenAI({ apiKey: cfg.apiKey });
      const response = await client.models.generateContent({ model: cfg.model, contents: prompt, config: { temperature: 0, maxOutputTokens: 20 } });
      const latencyMs = Date.now() - started;
      const live = cfg.liveModel ? { model: cfg.liveModel, ...(await testGeminiLive(client, cfg.liveModel)) } : undefined;
      return { ok: true, latencyMs, model: cfg.model, sample: (response.text ?? "").trim().slice(0, 120), live };
    }
    const payload = await callOpenAiChat(id, { model: cfg.model, messages: [{ role: "user", content: prompt }], temperature: 0, max_tokens: 20 }, cfg);
    return { ok: true, latencyMs: Date.now() - started, model: cfg.model, sample: messageText(payload).replace(/<think>[\s\S]*?<\/think>/gi, "").trim().slice(0, 120) };
  } catch (error) {
    return { ok: false, latencyMs: Date.now() - started, model: cfg.model, error: shortError(error) };
  }
}

/** Fetches the provider's current model list so the admin can pick valid ids. */
export async function listProviderModels(id: AiProviderName, override: Partial<ProviderConfig> = {}): Promise<{ models: string[]; liveModels?: string[] }> {
  const cfg = mergedConfig(id, override);
  if (!cfg.apiKey) throw new Error("Enter or save an API key first");
  const unique = (items: string[]) => [...new Set(items.filter(Boolean))].sort((a, b) => a.localeCompare(b));

  if (id === "gemini") {
    const client = new GoogleGenAI({ apiKey: cfg.apiKey });
    const models: string[] = [];
    const liveModels: string[] = [];
    const pager = await client.models.list({ config: { pageSize: 200 } });
    for await (const model of pager) {
      const name = (model.name ?? "").replace(/^models\//, "");
      const actions = model.supportedActions ?? [];
      // Keep chat-capable models only (skip speech, image, embedding and robotics variants).
      if (actions.includes("generateContent") && /gemini/.test(name) && !/tts|image|embedding|robotics|computer-use|transcribe|banana/.test(name)) models.push(name);
      if (actions.includes("bidiGenerateContent") && !/translate|transcribe|robotics/.test(name)) liveModels.push(name);
    }
    return { models: unique(models), liveModels: unique(liveModels) };
  }

  if (id === "cloudflare") {
    if (!cfg.accountId) throw new Error("Enter your Cloudflare account ID first");
    const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfg.accountId)}/ai/models/search?task=Text%20Generation&per_page=200`, {
      headers: { Authorization: `Bearer ${cfg.apiKey}` },
    });
    if (!response.ok) throw new Error(`Cloudflare API ${response.status}: ${(await response.text()).slice(0, 200)}`);
    const json = await response.json() as { result?: Array<{ name?: string }> };
    return { models: unique((json.result ?? []).map((model) => model.name ?? "")) };
  }

  if (id === "cohere") {
    const response = await fetch("https://api.cohere.com/v1/models?endpoint=chat&page_size=100", { headers: { Authorization: `Bearer ${cfg.apiKey}` } });
    if (!response.ok) throw new Error(`Cohere API ${response.status}: ${(await response.text()).slice(0, 200)}`);
    const json = await response.json() as { models?: Array<{ name?: string }> };
    return { models: unique((json.models ?? []).map((model) => model.name ?? "")) };
  }

  const response = await fetch(`${resolveBaseUrl(id, cfg)}/models`, { headers: providerHeaders(id, cfg) });
  if (!response.ok) throw new Error(`${PROVIDERS[id].label} API ${response.status}: ${(await response.text()).slice(0, 200)}`);
  const json = await response.json() as { data?: Array<{ id?: string }> };
  return { models: unique((json.data ?? []).map((model) => model.id ?? "")) };
}

/** Safe summary for the admin dashboard (keys are masked). */
export function getProviderStatusList() {
  return PROVIDER_IDS.map((id) => {
    const cfg = runtime[id];
    const meta = PROVIDERS[id];
    return {
      id,
      label: meta.label,
      company: meta.company,
      description: meta.description,
      keyPrefix: meta.keyPrefix ?? "",
      keyHelpUrl: meta.keyHelpUrl,
      needsAccountId: Boolean(meta.needsAccountId),
      supportsLiveVoice: Boolean(meta.supportsLiveVoice),
      configured: isProviderConfigured(id),
      keySource: !cfg.apiKey ? "none" : cfg.apiKey === envKeys[id] ? "environment" : "dashboard",
      keyHint: maskKey(cfg.apiKey),
      model: cfg.model,
      liveModel: cfg.liveModel,
      baseUrl: cfg.baseUrl || meta.defaultBaseUrl,
      accountId: cfg.accountId,
      suggestedModels: meta.suggestedModels,
      suggestedLiveModels: meta.suggestedLiveModels ?? [],
      savedModels: cfg.models,
    };
  });
}
