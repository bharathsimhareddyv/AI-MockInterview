/** @type {import('tailwindcss').Config} */
// AI Mentor Studio — "midnight studio" theme: deep indigo surfaces with a
// violet → cyan brand gradient (matches the mobile app). Bharath is blue,
// Bhargavi is rose. Legacy token names (terracotta/sand/sage) are remapped so
// older markup picks up the new palette.
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Atelier (light) design system — see src/components/atelier/README.md
        canvas: "#F5F1EC",
        stage: "#DDD0C8",
        ink: "#323232",
        taupe: "#6E6A66",
        clay: { DEFAULT: "#C86D51", soft: "#F3E3DC" },
        moss: { DEFAULT: "#2E6F40", soft: "#E1ECE3" },
        line: "rgba(50,50,50,0.10)",
        navy: {
          950: "#0B1020",
          900: "#0E1428",
          800: "#131A2E",
          700: "#1B2440",
        },
        terracotta: "#8B5CF6",
        sand: "#22D3EE",
        sage: "#34D399",
        bharath: "#60A5FA",
        bhargavi: "#F472B6",
        violet: {
          200: "#DDD6FE",
          300: "#C4B5FD",
          400: "#A78BFA",
          500: "#8B5CF6",
          600: "#7C3AED",
        },
        cyan: {
          200: "#A5F3FC",
          300: "#67E8F9",
          400: "#22D3EE",
          500: "#06B6D4",
        },
        amber: {
          200: "#FDE68A",
          300: "#FCD34D",
          400: "#FBBF24",
          500: "#F59E0B",
        },
        emerald: {
          300: "#6EE7B7",
          400: "#34D399",
          500: "#10B981",
        },
      },
      backgroundImage: {
        "hero-gradient":
          "radial-gradient(ellipse at 15% 0%, rgba(139,92,246,0.22) 0%, rgba(11,16,32,0) 55%), radial-gradient(ellipse at 90% 10%, rgba(34,211,238,0.14) 0%, rgba(11,16,32,0) 55%)",
        "card-glass":
          "linear-gradient(135deg, rgba(139,92,246,0.08) 0%, rgba(34,211,238,0.03) 100%)",
        "brand-gradient": "linear-gradient(120deg, #8B5CF6 0%, #6366F1 50%, #22D3EE 100%)",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui"],
        display: ["Outfit", "Inter", "ui-sans-serif", "system-ui"],
        jakarta: ["Plus Jakarta Sans", "Inter", "ui-sans-serif", "system-ui"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular"],
      },
      keyframes: {
        "pulse-glow": {
          "0%, 100%": { boxShadow: "0 0 12px rgba(139,92,246,0.35)" },
          "50%": { boxShadow: "0 0 28px rgba(34,211,238,0.55)" },
        },
        "fade-in-up": {
          "0%": { opacity: "0", transform: "translateY(16px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        aurora: {
          "0%, 100%": { transform: "translate3d(0,0,0) scale(1)" },
          "50%": { transform: "translate3d(4%, 6%, 0) scale(1.12)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-8px)" },
        },
        shine: {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(100%)" },
        },
      },
      animation: {
        "pulse-glow": "pulse-glow 2s ease-in-out infinite",
        "fade-in-up": "fade-in-up 0.5s ease-out both",
        aurora: "aurora 14s ease-in-out infinite",
        "aurora-slow": "aurora 20s ease-in-out infinite reverse",
        float: "float 4s ease-in-out infinite",
        shine: "shine 1.6s ease-in-out both",
      },
      borderRadius: {
        "2xl": "1rem",
        "3xl": "1.5rem",
      },
    },
  },
  plugins: [],
};
