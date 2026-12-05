/**
 * AI Mentor Studio theme — "Atelier": architectural beige & charcoal, the
 * same system as the web app.
 *   canvas #F5F1EC · 3D stage #DDD0C8 · cards #FFFFFF + 1px rgba(50,50,50,.10)
 *   ink #323232 (text, primary buttons with #F5F1EC text) · taupe #6E6A66
 *   clay #C86D51 (AI accent) · moss #2E6F40 (positive / online)
 * No heavy shadows, no neon. Legacy keys (copper, gold, green, red, ink,
 * primary, accent…) are kept so every screen picks up the palette.
 */
export const colors = {
  background: "#F5F1EC",
  backgroundDeep: "#EEE7E0",
  surface: "#FFFFFF",
  surfaceRaised: "#FAF7F3",
  surfaceGlass: "#FFFFFFD9",
  border: "#3232321A",
  borderStrong: "#32323238",
  text: "#323232",
  muted: "#6E6A66",
  faint: "#9C968F",

  stage: "#DDD0C8",
  stageFloor: "#CFC0B6",
  onInk: "#F5F1EC",

  primary: "#323232",
  primarySoft: "#3232320F",
  accent: "#C86D51",
  accentSoft: "#C86D511F",
  avik: "#3E5C6B",
  arvi: "#C86D51",
  success: "#2E6F40",
  successSoft: "#E1ECE3",
  warning: "#A66A12",
  danger: "#B3412F",

  // Legacy aliases used across existing screens.
  copper: "#C86D51",
  gold: "#A66A12",
  green: "#2E6F40",
  red: "#B3412F",
  ink: "#323232",
};

/** Flat fills expressed as 2-stop "gradients" so existing LinearGradient call sites stay valid. */
export const gradients = {
  brand: ["#323232", "#323232"] as const,
  brandSoft: ["#C86D511A", "#C86D510D"] as const,
  stage: ["#E3D8D1", "#DDD0C8", "#D5C7BD"] as const,
  avik: ["#3E5C6B", "#3E5C6B"] as const,
  arvi: ["#C86D51", "#C86D51"] as const,
  progress: ["#323232", "#323232"] as const,
  danger: ["#B3412F", "#B3412F"] as const,
};

/** Font families (loaded in app/_layout.tsx). Android ignores fontWeight for custom fonts, so each weight is its own family. */
export const fonts = {
  heading: "PlusJakartaSans_700Bold",
  headingHeavy: "PlusJakartaSans_800ExtraBold",
  headingMedium: "PlusJakartaSans_600SemiBold",
  body: "Inter_400Regular",
  bodyMedium: "Inter_500Medium",
  bodySemibold: "Inter_600SemiBold",
  bodyBold: "Inter_700Bold",
  mono: "JetBrainsMono_500Medium",
  monoBold: "JetBrainsMono_700Bold",
};

export const page = {
  flex: 1,
  backgroundColor: colors.background,
} as const;

export const APP_NAME = "AI Mentor Studio";
