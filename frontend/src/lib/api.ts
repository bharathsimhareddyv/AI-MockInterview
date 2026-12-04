/**
 * @file frontend/src/lib/api.ts
 * Thin API client for the backend REST endpoints.
 * All calls go through this module so the base URL is configured once.
 */

import { API_BASE_URL } from "./config";

type FetchOptions = Omit<RequestInit, "body"> & {
  body?: unknown;
  token?: string;
};

/** Generic typed fetch helper. Throws on non-2xx responses. */
export async function apiFetch<T>(
  path: string,
  options: FetchOptions = {}
): Promise<T> {
  const { body, token, ...rest } = options;

  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(rest.headers ?? {}),
  };

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers,
    credentials: "include",
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    let errorMsg = `API error ${res.status}`;
    try {
      const json = (await res.json()) as { error?: string };
      if (json.error) errorMsg = json.error;
    } catch {
      // ignore JSON parse errors on error responses
    }
    throw new Error(errorMsg);
  }

  return res.json() as Promise<T>;
}

/** Check backend health */
export async function checkHealth(): Promise<{
  status: string;
  timestamp: string;
  database: string;
}> {
  return apiFetch("/health");
}

export interface DashboardData {
  user: {
    name: string;
    email: string;
    monthlyMinutesUsed: number;
    monthlyMinutesQuota: number;
    technologies: Array<{ techId: string; name: string; selfLevel: "beginner" | "intermediate" | "advanced"; goal?: string; addedAt: string }>;
  };
  recentInterviews: Array<{ _id: string; mode: "interview" | "mentor_class" | "mixed" | "communication"; difficulty: string; durationMin: number; status: string; createdAt: string }>;
  techProgress: Array<{ _id: string; techName: string; avgScore: number; sessions: number; weakTopics: string[]; lastPracticedAt: string }>;
}

export function getDashboard(token: string): Promise<DashboardData> {
  return apiFetch<DashboardData>("/api/dashboard", { token });
}

export interface TechnologyOption {
  _id: string;
  name: string;
  category: "programming" | "aptitude" | "database" | "soft-skill" | "other";
  status: "active" | "pending";
}

export type UserTechnology = {
  techId: string;
  name: string;
  selfLevel: "beginner" | "intermediate" | "advanced";
  goal?: string;
  addedAt: string;
};

export function getTechnologyCatalogue(token: string) {
  return apiFetch<{ technologies: TechnologyOption[] }>("/api/technologies", { token });
}

export function updateProfileTechnologies(token: string, technologies: UserTechnology[]) {
  return apiFetch<{ user: { technologies: UserTechnology[] } }>("/api/profile", {
    method: "PATCH", token, body: { technologies },
  });
}

export function addCustomTechnology(token: string, input: { name: string; category: TechnologyOption["category"]; selfLevel: UserTechnology["selfLevel"]; goal?: string }) {
  return apiFetch<{ technologies: UserTechnology[] }>("/api/profile/technologies/custom", {
    method: "POST", token, body: input,
  });
}

export interface InterviewSetupInput {
  mode: "interview" | "mentor_class" | "mixed" | "communication";
  difficulty: "beginner" | "intermediate" | "advanced";
  durationMin: number;
  timeSplit: Array<{ techName: string; minutes: number }>;
  recordingConsent: boolean;
}

export function createInterview(token: string, input: InterviewSetupInput) {
  return apiFetch<{ interview: { _id: string; plan?: unknown } }>("/api/interviews", { method: "POST", token, body: input });
}

export function getInterview(token: string, interviewId: string) {
  return apiFetch<{
    interview: {
      _id: string;
      recordingConsent: boolean;
      status: string;
      durationMin: number;
      mode?: "interview" | "mentor_class" | "mixed" | "communication";
      timeSplit?: Array<{ techName: string; minutes: number }>;
    };
  }>(`/api/interviews/${interviewId}`, { token });
}

export async function uploadInterviewRecording(token: string, interviewId: string, blob: Blob) {
  const signed = await apiFetch<UploadSignature>("/api/uploads/sign", { method: "POST", token, body: { kind: "recording", interviewId } });
  const form = new FormData();
  form.append("file", blob, `interview-${interviewId}.webm`);
  form.append("api_key", signed.apiKey);
  form.append("signature", signed.signature);
  Object.entries(signed.params).forEach(([key, value]) => form.append(key, String(value)));
  const uploadedResponse = await fetch(signed.uploadUrl, { method: "POST", body: form });
  if (!uploadedResponse.ok) throw new Error("Interview recording upload failed");
  const uploaded = await uploadedResponse.json() as { public_id: string; resource_type: "video"; bytes: number };
  return apiFetch<{ asset: { publicId: string } }>("/api/uploads/confirm", { method: "POST", token, body: { kind: "recording", interviewId, publicId: uploaded.public_id, resourceType: uploaded.resource_type, bytes: uploaded.bytes } });
}

export interface InterviewReport {
  _id: string;
  interviewId: string;
  overallScore: number;
  pdfUrl?: string;
  report: {
    overall_score: number;
    topic_scores: Array<{ topic: string; score: number; comments: string; assessed?: boolean }>;
    summary?: string;
    communication_feedback?: string;
    question_breakdown?: Array<{ question: string; topic?: string; answer_summary: string; verdict: "correct" | "partially_correct" | "incorrect" | "not_answered"; score: number; feedback: string }>;
    session_stats?: { minutes_scheduled: number; minutes_used: number; questions_asked: number; student_responses: number; avg_answer_words: number; score_adjusted?: boolean };
    communication: number;
    problem_solving: number;
    strengths: string[];
    weaknesses: string[];
    mistakes_to_fix: Array<{ question: string; student_answer: string; correct_answer: string }>;
    study_plan: Array<{ topic: string; resources: string[]; days: number }>;
    recommendation: string;
  };
}

export function evaluateInterview(token: string, interviewId: string) {
  return apiFetch<{ evaluation: InterviewReport["report"] }>(`/api/interviews/${interviewId}/evaluate`, { method: "POST", token });
}

export function getInterviewReport(token: string, interviewId: string) {
  return apiFetch<{ report: InterviewReport; transcript: Array<{ speaker: string; text: string; seq: number }> }>(`/api/reports/interview/${interviewId}`, { token });
}

export interface AdminReport {
  _id: string;
  studentName: string;
  studentEmail: string;
  mode: string;
  technology: string;
  difficulty: string;
  overallScore: number;
  communicationScore: number | "";
  problemSolvingScore: number | "";
  recommendation: string;
  createdAt: string;
}

export function getAdminReports(token: string, filters: { technology?: string; mode?: string } = {}) {
  const params = new URLSearchParams();
  if (filters.technology && filters.technology !== "all") params.set("technology", filters.technology);
  if (filters.mode && filters.mode !== "all") params.set("mode", filters.mode);
  return apiFetch<{ reports: AdminReport[] }>(`/api/admin/reports${params.toString() ? `?${params}` : ""}`, { token });
}

export type AiProviderId = "gemini" | "nvidia" | "mistral" | "xai" | "groq" | "openrouter" | "cloudflare" | "cohere";

export interface AiProviderStatus {
  id: AiProviderId;
  label: string;
  company: string;
  description: string;
  keyPrefix: string;
  keyHelpUrl: string;
  needsAccountId: boolean;
  supportsLiveVoice: boolean;
  configured: boolean;
  keySource: "none" | "environment" | "dashboard";
  keyHint: string;
  model: string;
  liveModel: string;
  baseUrl: string;
  accountId: string;
  suggestedModels: string[];
  suggestedLiveModels: string[];
  savedModels: string[];
}

export interface AiVaultStatus {
  configured: boolean;
  lockedUntil: string | null;
  attemptsLeft: number;
  updatedAt: string | null;
}

export interface AiProvidersOverview {
  primary: AiProviderId;
  providers: AiProviderStatus[];
  vault: AiVaultStatus;
  audit: Array<{ at: string; by: string; action: string }>;
}

export interface AiProviderSettingsInput {
  apiKey?: string;
  model?: string;
  liveModel?: string;
  baseUrl?: string;
  accountId?: string;
}

export interface AiProviderTestResult {
  ok: boolean;
  latencyMs: number;
  model: string;
  sample?: string;
  error?: string;
  warning?: string;
  live?: { ok: boolean; model: string; error?: string };
}

export interface VaultSession { vaultToken: string; expiresAt: string }

const vaultHeaders = (vaultToken: string) => ({ "X-AI-Vault-Token": vaultToken });

export function getAiProviders(token: string) {
  return apiFetch<AiProvidersOverview>("/api/admin/ai/providers", { token });
}

export function setupAiVault(token: string, password: string) {
  return apiFetch<VaultSession>("/api/admin/ai/vault/setup", { method: "POST", token, body: { password } });
}

export function unlockAiVault(token: string, password: string) {
  return apiFetch<VaultSession>("/api/admin/ai/vault/unlock", { method: "POST", token, body: { password } });
}

export function changeAiVaultPassword(token: string, currentPassword: string, newPassword: string) {
  return apiFetch<VaultSession>("/api/admin/ai/vault/change", { method: "POST", token, body: { currentPassword, newPassword } });
}

export function resetAiVaultPassword(token: string, accountPassword: string, newPassword: string) {
  return apiFetch<VaultSession>("/api/admin/ai/vault/reset", { method: "POST", token, body: { accountPassword, newPassword } });
}

export function testAiProvider(token: string, vaultToken: string, id: AiProviderId, settings: AiProviderSettingsInput) {
  return apiFetch<{ result: AiProviderTestResult }>(`/api/admin/ai/providers/${id}/test`, { method: "POST", token, headers: vaultHeaders(vaultToken), body: settings });
}

export function loadAiProviderModels(token: string, vaultToken: string, id: AiProviderId, settings: AiProviderSettingsInput) {
  return apiFetch<{ models: string[]; liveModels?: string[] }>(`/api/admin/ai/providers/${id}/models`, { method: "POST", token, headers: vaultHeaders(vaultToken), body: settings });
}

export function saveAiProvider(token: string, vaultToken: string, id: AiProviderId, settings: AiProviderSettingsInput & { force?: boolean }) {
  return apiFetch<{ providers: AiProviderStatus[]; primary: AiProviderId }>(`/api/admin/ai/providers/${id}`, { method: "PUT", token, headers: vaultHeaders(vaultToken), body: settings });
}

export function saveAiProviderModels(token: string, vaultToken: string, id: AiProviderId, models: string[]) {
  return apiFetch<{ providers: AiProviderStatus[]; primary: AiProviderId }>(`/api/admin/ai/providers/${id}/models`, { method: "PUT", token, headers: vaultHeaders(vaultToken), body: { models } });
}

export function removeAiProviderKey(token: string, vaultToken: string, id: AiProviderId) {
  return apiFetch<{ providers: AiProviderStatus[]; primary: AiProviderId }>(`/api/admin/ai/providers/${id}/key`, { method: "DELETE", token, headers: vaultHeaders(vaultToken) });
}

export function setAiPrimaryProvider(token: string, vaultToken: string, provider: AiProviderId) {
  return apiFetch<{ primary: AiProviderId; providers: AiProviderStatus[] }>("/api/admin/ai/primary", { method: "PUT", token, headers: vaultHeaders(vaultToken), body: { provider } });
}

export async function downloadAdminReports(token: string, filters: { technology?: string; mode?: string } = {}) {
  const params = new URLSearchParams();
  if (filters.technology && filters.technology !== "all") params.set("technology", filters.technology);
  if (filters.mode && filters.mode !== "all") params.set("mode", filters.mode);
  const res = await fetch(`${API_BASE_URL}/api/admin/reports/export${params.toString() ? `?${params}` : ""}`, {
    headers: { Authorization: `Bearer ${token}` },
    credentials: "include",
  });
  if (!res.ok) throw new Error("Could not export student reports");
  return res.blob();
}

interface UploadSignature {
  timestamp: number;
  signature: string;
  params: Record<string, string | number>;
  apiKey: string;
  cloudName: string;
  resourceType: "image" | "video" | "raw" | "auto";
  deliveryType: "upload" | "authenticated";
  maxBytes: number;
  allowedFormats: string[];
  uploadUrl: string;
}

export async function uploadProfilePhoto(token: string, file: File): Promise<{ asset: { url: string; publicId: string } }> {
  if (!file.type.match(/^image\/(jpeg|png|webp)$/i)) throw new Error("Choose a JPG, PNG, or WebP image");
  if (file.size > 5 * 1024 * 1024) throw new Error("Profile photos must be 5 MB or smaller");

  const signed = await apiFetch<UploadSignature>("/api/uploads/sign", { method: "POST", token, body: { kind: "profile" } });
  const form = new FormData();
  form.append("file", file);
  form.append("api_key", signed.apiKey);
  form.append("signature", signed.signature);
  Object.entries(signed.params).forEach(([key, value]) => form.append(key, String(value)));

  const uploadResponse = await fetch(signed.uploadUrl, { method: "POST", body: form });
  if (!uploadResponse.ok) throw new Error("Cloudinary upload failed");
  const uploaded = (await uploadResponse.json()) as { public_id: string; resource_type: "image" | "video" | "raw"; bytes: number };
  return apiFetch("/api/uploads/confirm", { method: "POST", token, body: { kind: "profile", publicId: uploaded.public_id, resourceType: uploaded.resource_type, bytes: uploaded.bytes } });
}
