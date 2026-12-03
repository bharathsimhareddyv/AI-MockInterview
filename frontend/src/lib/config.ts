/** Frontend API configuration. Public env values are baked in during build. */
export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ??
  "https://ai-mockinterview-nf0a.onrender.com"
).replace(/\/$/, "");
