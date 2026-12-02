/**
 * @file frontend/src/lib/api.ts
 * Thin API client for the backend REST endpoints.
 * All calls go through this module so the base URL is configured once.
 */

const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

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

  const res = await fetch(`${BASE_URL}${path}`, {
    ...rest,
    headers,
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
