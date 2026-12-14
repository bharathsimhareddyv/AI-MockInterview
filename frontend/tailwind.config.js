/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      // ── "Warm paper" palette — one theme for the whole app ───────────
      colors: {
        paper: {
          DEFAULT: "#F4F1EC", // page background
          50: "#FBFAF7",
          100: "#F7F4EF", // sidebar / subtle fill
          200: "#EFEBE4", // hover fill
          300: "#E6E0D7", // borders
          400: "#D6CEC2",
        },
        ink: {
          DEFAULT: "#1E1C1A", // primary text + primary buttons
          700: "#2E2B28",
          600: "#4A4540",
          500: "#6B655E", // secondary text
          400: "#948D84", // muted text
          300: "#B9B2A8",
        },
        clay: { 50: "#FBEDE7", 100: "#F6DCD1", 400: "#D9805F", 500: "#C4623F", 700: "#8F3F22" },
        moss: { 50: "#E9F3EC", 100: "#D5EADB", 300: "#9CCBA9", 500: "#2F7D4F", 700: "#1F5A37" },
        sand: { 100: "#EAD9C6", 200: "#DCCDBE", 300: "#CBB8A3" },
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular"],
      },
      boxShadow: {
        card: "0 1px 0 rgba(30,28,26,0.03), 0 1px 2px rgba(30,28,26,0.04)",
        lift: "0 1px 2px rgba(30,28,26,0.05), 0 12px 32px -12px rgba(30,28,26,0.18)",
      },
      keyframes: {
        "fade-in-up": {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-8px)" },
        },
        wave: {
          "0%, 100%": { transform: "scaleY(0.4)" },
          "50%": { transform: "scaleY(1)" },
        },
      },
      animation: {
        "fade-in-up": "fade-in-up 0.5s ease-out both",
        float: "float 6s ease-in-out infinite",
        wave: "wave 1.2s ease-in-out infinite",
      },
      borderRadius: {
        "2xl": "1rem",
        "3xl": "1.5rem",
      },
    },
  },
  plugins: [],
};
