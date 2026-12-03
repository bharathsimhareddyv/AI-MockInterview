/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#141210",
          900: "#1b1815",
          800: "#24201b",
          700: "#302a23",
        },
        terracotta: "#AB8A73",
        sand: "#ABA673",
        sage: "#94AB73",
        violet: {
          300: "#d4bfb0",
          400: "#AB8A73",
          500: "#AB8A73",
          600: "#94735d",
        },
        cyan: {
          200: "#dce4cf",
          300: "#b8c7a3",
          400: "#94AB73",
          500: "#94AB73",
        },
        amber: {
          200: "#e6e2be",
          300: "#d4cf9b",
          400: "#ABA673",
          500: "#ABA673",
        },
        emerald: {
          300: "#c2d4a7",
          400: "#94AB73",
          500: "#94AB73",
        },
      },
      backgroundImage: {
        "hero-gradient":
          "radial-gradient(ellipse at 18% 0%, rgba(171,138,115,0.22) 0%, rgba(20,18,16,0) 58%), radial-gradient(ellipse at 85% 15%, rgba(148,171,115,0.16) 0%, rgba(20,18,16,0) 55%)",
        "card-glass":
          "linear-gradient(135deg, rgba(171,138,115,0.08) 0%, rgba(171,166,115,0.03) 100%)",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular"],
      },
      keyframes: {
        "pulse-glow": {
          "0%, 100%": { boxShadow: "0 0 12px rgba(171,138,115,0.35)" },
          "50%": { boxShadow: "0 0 28px rgba(148,171,115,0.65)" },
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
      borderRadius: {
        "2xl": "1rem",
        "3xl": "1.5rem",
      },
    },
  },
  plugins: [],
};
