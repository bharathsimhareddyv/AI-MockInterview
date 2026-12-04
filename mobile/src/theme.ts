/**
 * AI Mentor Studio theme — "midnight studio": deep indigo surfaces with a
 * violet → cyan brand gradient. Bharath is tinted blue, Bhargavi rose.
 * Legacy keys (copper, gold, green, ink) are kept so every screen picks up
 * the new palette without per-screen rewrites.
 */
export const colors = {
  background: "#0B1020",
  backgroundDeep: "#070B17",
  surface: "#131A2E",
  surfaceRaised: "#1B2440",
  surfaceGlass: "#1B244099",
  border: "#273256",
  borderStrong: "#3A4775",
  text: "#EEF2FF",
  muted: "#9AA6C8",
  faint: "#6B7699",

  primary: "#8B5CF6",
  primarySoft: "#8B5CF633",
  accent: "#22D3EE",
  accentSoft: "#22D3EE26",
  bharath: "#60A5FA",
  bhargavi: "#F472B6",
  success: "#34D399",
  warning: "#FBBF24",
  danger: "#F87171",

  // Legacy aliases used across existing screens.
  copper: "#A78BFA",
  gold: "#FBBF24",
  green: "#34D399",
  red: "#F87171",
  ink: "#0B1020",
};

export const gradients = {
  brand: ["#8B5CF6", "#6366F1", "#22D3EE"] as const,
  brandSoft: ["#8B5CF62E", "#22D3EE1A"] as const,
  stage: ["#1A1F45", "#0F1430", "#0B1020"] as const,
  bharath: ["#3B82F6", "#22D3EE"] as const,
  bhargavi: ["#EC4899", "#A855F7"] as const,
  danger: ["#F87171", "#E11D48"] as const,
};

export const page = {
  flex: 1,
  backgroundColor: colors.background,
} as const;

export const APP_NAME = "AI Mentor Studio";
