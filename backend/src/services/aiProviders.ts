/**
 * @file backend/src/services/aiProviders.ts
 * Catalogue of every AI provider the admin can configure.
 *
 * Gemini uses Google's native SDK (it is the only provider with native live
 * voice). Every other provider speaks the OpenAI-compatible
 * `/chat/completions` protocol, so one adapter serves them all.
 *
 * Suggested models are presets. Gemini and NVIDIA presets were verified with
 * live calls on 2026-12-04 (slow or overloaded models left out); presets for the
 * other providers use their stable "-latest"/documented ids and should be
 * confirmed with "Load models" once a key is added. — providers rename models often,
 * so the admin dashboard can also load the live model list from each provider.
 */

export const PROVIDER_IDS = ["gemini", "nvidia", "mistral", "xai", "groq", "openrouter", "cloudflare", "cohere"] as const;
export type AiProviderName = (typeof PROVIDER_IDS)[number];

export interface ProviderMeta {
  id: AiProviderName;
  label: string;
  company: string;
  kind: "gemini" | "openai";
  description: string;
  keyPrefix?: string;
  keyHelpUrl: string;
  defaultBaseUrl: string;
  defaultModel: string;
  suggestedModels: string[];
  /** Cloudflare needs an account id inside the URL. */
  needsAccountId?: boolean;
  /** Only Gemini can run native live (speech-to-speech) sessions. */
  supportsLiveVoice?: boolean;
  defaultLiveModel?: string;
  suggestedLiveModels?: string[];
  extraHeaders?: Record<string, string>;
}

export const PROVIDERS: Record<AiProviderName, ProviderMeta> = {
  gemini: {
    id: "gemini",
    label: "Google Gemini",
    company: "Google AI Studio",
    kind: "gemini",
    description: "Native live voice interviews + text. Best overall experience.",
    keyPrefix: "AIza",
    keyHelpUrl: "https://aistudio.google.com/apikey",
    defaultBaseUrl: "",
    defaultModel: "gemini-3.5-flash-lite",
    suggestedModels: ["gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-3.6-flash", "gemini-3.5-flash"],
    supportsLiveVoice: true,
    defaultLiveModel: "gemini-2.5-flash-native-audio-preview-12-2025",
    suggestedLiveModels: ["gemini-2.5-flash-native-audio-preview-12-2025", "gemini-2.5-flash-native-audio-latest", "gemini-3.1-flash-live-preview", "gemini-3.8-live", "gemini-4-live"],
  },
  nvidia: {
    id: "nvidia",
    label: "NVIDIA NIM",
    company: "NVIDIA build.nvidia.com",
    kind: "openai",
    description: "Hosted open models (Llama, Nemotron, Mistral) on NVIDIA.",
    keyPrefix: "nvapi-",
    keyHelpUrl: "https://build.nvidia.com/settings/api-keys",
    defaultBaseUrl: "https://integrate.api.nvidia.com/v1",
    defaultModel: "nvidia/nemotron-3.5-bolt-e4b",
    suggestedModels: ["nvidia/nemotron-3.5-bolt-e4b", "nvidia/nemotron-3.5-lightning-30b-a3b", "nvidia/nemotron-3-ultra-550b-a55b", "stepfun-ai/step-5-preview", "minimaxai/minimax-m3.1-flash"],
  },
  mistral: {
    id: "mistral",
    label: "Mistral AI",
    company: "Mistral (console.mistral.ai)",
    kind: "openai",
    description: "Mistral Small, Medium and Large — fast European models with tool calling.",
    keyHelpUrl: "https://console.mistral.ai/api-keys",
    defaultBaseUrl: "https://api.mistral.ai/v1",
    defaultModel: "mistral-small-latest",
    suggestedModels: ["mistral-small-latest", "mistral-medium-latest", "mistral-large-latest", "ministral-8b-latest"],
  },
  xai: {
    id: "xai",
    label: "xAI Grok",
    company: "xAI (console.x.ai)",
    kind: "openai",
    description: "Grok models from xAI. Keys start with xai-.",
    keyPrefix: "xai-",
    keyHelpUrl: "https://console.x.ai",
    defaultBaseUrl: "https://api.x.ai/v1",
    defaultModel: "grok-3-mini",
    suggestedModels: ["grok-3-mini", "grok-3", "grok-4"],
  },
  groq: {
    id: "groq",
    label: "Groq",
    company: "Groq Cloud (console.groq.com)",
    kind: "openai",
    description: "Very fast inference for open models. Keys start with gsk_.",
    keyPrefix: "gsk_",
    keyHelpUrl: "https://console.groq.com/keys",
    defaultBaseUrl: "https://api.groq.com/openai/v1",
    defaultModel: "llama-3.3-70b-versatile",
    suggestedModels: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "openai/gpt-oss-120b"],
  },
  openrouter: {
    id: "openrouter",
    label: "OpenRouter",
    company: "OpenRouter (openrouter.ai)",
    kind: "openai",
    description: "One key for hundreds of models (OpenAI, Anthropic, Meta, …).",
    keyPrefix: "sk-or-",
    keyHelpUrl: "https://openrouter.ai/settings/keys",
    defaultBaseUrl: "https://openrouter.ai/api/v1",
    defaultModel: "openai/gpt-4o-mini",
    suggestedModels: ["openai/gpt-4o-mini", "meta-llama/llama-3.3-70b-instruct", "google/gemini-2.5-flash", "openrouter/auto"],
    extraHeaders: { "X-Title": "AI Mentor Studio" },
  },
  cloudflare: {
    id: "cloudflare",
    label: "Cloudflare Workers AI",
    company: "Cloudflare dashboard → AI",
    kind: "openai",
    description: "Workers AI models. Needs an API token and your account ID.",
    keyHelpUrl: "https://dash.cloudflare.com/profile/api-tokens",
    defaultBaseUrl: "https://api.cloudflare.com/client/v4/accounts/{accountId}/ai/v1",
    defaultModel: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
    suggestedModels: ["@cf/meta/llama-3.3-70b-instruct-fp8-fast", "@cf/meta/llama-3.1-8b-instruct", "@cf/mistralai/mistral-small-3.1-24b-instruct"],
    needsAccountId: true,
  },
  cohere: {
    id: "cohere",
    label: "Cohere",
    company: "Cohere dashboard",
    kind: "openai",
    description: "Command models via Cohere's OpenAI-compatible API.",
    keyHelpUrl: "https://dashboard.cohere.com/api-keys",
    defaultBaseUrl: "https://api.cohere.ai/compatibility/v1",
    defaultModel: "command-a-03-2025",
    suggestedModels: ["command-a-03-2025", "command-r-plus-08-2024", "command-r-08-2024"],
  },
};

export function isProviderId(value: unknown): value is AiProviderName {
  return typeof value === "string" && (PROVIDER_IDS as readonly string[]).includes(value);
}
