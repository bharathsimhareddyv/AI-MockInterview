/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      // ── Brand palette ───────────────────────────────────────────────
      colors: {
        // Deep navy background (interview room feel)
        navy: {
          950: "#05080f",
          900: "#0a1020",
          800: "#0f1a35",
          700: "#182448",
        },
        // Electric violet – AI accent
        violet: {
          400: "#a78bfa",
          500: "#8b5cf6",
          600: "#7c3aed",
        },
        // Cyan glow – live / active states
        cyan: {
          400: "#22d3ee",
          500: "#06b6d4",
        },
        // Amber – warnings / scoring highlights
        amber: {
          400: "#fbbf24",
          500: "#f59e0b",
        },
      },
      // ── Custom gradients via bg-gradient-* ──────────────────────────
      backgroundImage: {
        "hero-gradient":
          "radial-gradient(ellipse at 50% 0%, rgba(139,92,246,0.25) 0%, rgba(5,8,15,0) 70%)",
        "card-glass":
          "linear-gradient(135deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.01) 100%)",
      },
      // ── Fonts ────────────────────────────────────────────────────────
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular"],
      },
      // ── Animation ────────────────────────────────────────────────────
      keyframes: {
        "pulse-glow": {
          "0%, 100%": { boxShadow: "0 0 12px rgba(139,92,246,0.4)" },
          "50%": { boxShadow: "0 0 32px rgba(139,92,246,0.9)" },
        },
        "fade-in-up": {
          "0%": { opacity: "0", transform: "translateY(16px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "pulse-glow": "pulse-glow 2s ease-in-out infinite",
        "fade-in-up": "fade-in-up 0.4s ease-out both",
      },
      // ── Border radius ────────────────────────────────────────────────
      borderRadius: {
        "2xl": "1rem",
        "3xl": "1.5rem",
      },
    },
  },
  plugins: [],
};
