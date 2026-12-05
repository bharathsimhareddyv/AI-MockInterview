export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "https://ai-mockinterview-nf0a.onrender.com"
).replace(/\/$/, "");

export type TechnologyLevel = "beginner" | "intermediate" | "advanced";
export type InterviewMode = "interview" | "mentor_class" | "mixed" | "communication";

export interface UserTechnology {
  techId: string;
  name: string;
  selfLevel: TechnologyLevel;
  goal?: string;
  addedAt: string;
}

export interface User {
  id: string;
  _id?: string;
  name: string;
  email: string;
  role: "student" | "admin";
  avatarUrl?: string;
  monthlyMinutesUsed?: number;
  monthlyMinutesQuota?: number;
  technologies: UserTechnology[];
}

export interface DashboardData {
  user: {
    name: string;
    monthlyMinutesUsed: number;
    monthlyMinutesQuota: number;
    technologies: UserTechnology[];
  };
  recentInterviews: Array<{
    _id: string;
    mode: InterviewMode;
    difficulty: string;
    durationMin: number;
    status: string;
    createdAt: string;
    score?: number | null;
  }>;
  stats?: { completedSessions: number; scoredSessions: number; readinessScore: number | null; readinessDelta: number | null };
  techProgress: Array<{
    _id: string;
    techName: string;
    avgScore: number;
    sessions: number;
    weakTopics: string[];
    lastPracticedAt: string;
  }>;
}

export interface Interview {
  _id: string;
  mode: InterviewMode;
  difficulty: TechnologyLevel;
  durationMin: number;
  status: string;
  createdAt: string;
  timeSplit?: Array<{ techName: string; minutes: number }>;
}

export interface InterviewReport {
  _id: string;
  overallScore: number;
  report: {
    overall_score: number;
    topic_scores: Array<{ topic: string; score: number; comments: string; assessed?: boolean }>;
    summary?: string;
    communication_feedback?: string;
    question_breakdown?: Array<{
      question: string;
      topic?: string;
      answer_summary: string;
      verdict: "correct" | "partially_correct" | "incorrect" | "not_answered";
      score: number;
      feedback: string;
    }>;
    session_stats?: {
      minutes_scheduled: number;
      minutes_used: number;
      questions_asked: number;
      student_responses: number;
      avg_answer_words: number;
      score_adjusted?: boolean;
    };
    communication: number;
    problem_solving: number;
    strengths: string[];
    weaknesses: string[];
    mistakes_to_fix: Array<{
      question: string;
      student_answer: string;
      correct_answer: string;
    }>;
    study_plan: Array<{ topic: string; resources: string[]; days: number }>;
    recommendation: string;
  };
}

export interface TranscriptLine {
  speaker: string;
  text: string;
  seq: number;
}

export interface TechnologyOption {
  _id: string;
  name: string;
  category: "programming" | "aptitude" | "database" | "soft-skill" | "other";
  status: "active" | "pending";
}

type RequestOptions = Omit<RequestInit, "body"> & {
  token?: string;
  body?: unknown;
};

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { token, body, headers, ...rest } = options;
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    credentials: "include",
    headers: {
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const data = (await response.json()) as { error?: string; errors?: Record<string, string[]> };
      message =
        data.error ??
        Object.values(data.errors ?? {}).flat()[0] ??
        message;
    } catch {
      // Some server errors do not include a JSON body.
    }
    throw new Error(message);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export function normalizeUser(value: Partial<User> & { _id?: string }): User {
  return {
    id: value.id ?? value._id ?? "",
    name: value.name ?? "",
    email: value.email ?? "",
    role: value.role ?? "student",
    avatarUrl: value.avatarUrl,
    monthlyMinutesUsed: value.monthlyMinutesUsed,
    monthlyMinutesQuota: value.monthlyMinutesQuota,
    technologies: value.technologies ?? [],
  };
}

export function getDashboard(token: string) {
  return apiFetch<DashboardData>("/api/dashboard", { token });
}

export function getInterviews(token: string) {
  return apiFetch<{ interviews: Interview[] }>("/api/interviews", { token });
}

export function getTechnologies(token: string) {
  return apiFetch<{ technologies: TechnologyOption[] }>("/api/technologies", { token });
}

export function saveTechnologies(token: string, technologies: UserTechnology[]) {
  return apiFetch<{ user: User }>("/api/profile", {
    method: "PATCH",
    token,
    body: { technologies },
  });
}

export function addCustomTechnology(
  token: string,
  input: {
    name: string;
    category: TechnologyOption["category"];
    selfLevel: TechnologyLevel;
    goal?: string;
  },
) {
  return apiFetch<{ technologies: UserTechnology[] }>("/api/profile/technologies/custom", {
    method: "POST",
    token,
    body: input,
  });
}

export function createInterview(
  token: string,
  input: {
    mode: InterviewMode;
    difficulty: TechnologyLevel;
    durationMin: number;
    timeSplit: Array<{ techName: string; minutes: number }>;
    recordingConsent: boolean;
  },
) {
  return apiFetch<{ interview: { _id: string } }>("/api/interviews", {
    method: "POST",
    token,
    body: input,
  });
}

export function getInterviewReport(token: string, id: string) {
  return apiFetch<{ report: InterviewReport; transcript: TranscriptLine[] }>(
    `/api/reports/interview/${encodeURIComponent(id)}`,
    { token },
  );
}

export function evaluateInterview(token: string, id: string) {
  return apiFetch<{ evaluation: InterviewReport["report"] }>(
    `/api/interviews/${encodeURIComponent(id)}/evaluate`,
    { method: "POST", token },
  );
}

export async function uploadProfilePhoto(token: string, uri: string, mimeType: string) {
  if (!/^image\/(jpeg|png|webp)$/i.test(mimeType)) {
    throw new Error("Choose a JPG, PNG, or WebP image.");
  }
  const signed = await apiFetch<{
    signature: string;
    params: Record<string, string | number>;
    apiKey: string;
    uploadUrl: string;
  }>("/api/uploads/sign", { method: "POST", token, body: { kind: "profile" } });
  const image = await fetch(uri);
  if (!image.ok) throw new Error("Could not read the selected photo.");
  const file = await image.blob();
  if (file.size > 5 * 1024 * 1024) throw new Error("Profile photos must be 5 MB or smaller.");

  const form = new FormData();
  form.append("file", file, `profile.${mimeType.split("/")[1]}`);
  form.append("api_key", signed.apiKey);
  form.append("signature", signed.signature);
  Object.entries(signed.params).forEach(([key, value]) => form.append(key, String(value)));
  const response = await fetch(signed.uploadUrl, { method: "POST", body: form });
  if (!response.ok) throw new Error("Profile photo upload failed.");
  const uploaded = await response.json() as { public_id: string; resource_type: "image" | "video" | "raw"; bytes: number };
  return apiFetch<{ asset: { url: string; publicId: string } }>("/api/uploads/confirm", {
    method: "POST",
    token,
    body: { kind: "profile", publicId: uploaded.public_id, resourceType: uploaded.resource_type, bytes: uploaded.bytes },
  });
}
