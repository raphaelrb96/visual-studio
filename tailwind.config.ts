import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        gold: {
          50: "#fdfaf0",
          100: "#faf2d6",
          200: "#f4e1a3",
          300: "#edd070",
          400: "#e5be45",
          500: "#d4af37",
          600: "#b88e23",
          700: "#946d1b",
          800: "#78571b",
          900: "#63481a",
          950: "#38260b",
        },
        studio: {
          dark: "#050505",
          surface: "#0a0a0a",
          card: "#111111",
          border: "#27272a",
          accent: "#d4af37",
          gold: "#d4af37",
          goldLight: "#f4e1a3",
          grey: "#71717a",
          silver: "#a1a1aa",
        }
      },
      fontFamily: {
        sans: ["var(--font-space-grotesk)", "system-ui", "sans-serif"],
        display: ["var(--font-space-grotesk)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "monospace"],
      },
      animation: {
        "pulse-glow": "pulseGlow 2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "scale-in": "scaleIn 0.5s ease-out forwards",
        "float": "float 4s ease-in-out infinite",
      },
      keyframes: {
        pulseGlow: {
          "0%, 100%": { opacity: "1", filter: "drop-shadow(0 0 15px rgba(212,175,55,0.55))" },
          "50%": { opacity: "0.75", filter: "drop-shadow(0 0 5px rgba(212,175,55,0.2))" },
        },
        scaleIn: {
          "0%": { opacity: "0", transform: "scale(0.92)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-6px)" },
        }
      }
    },
  },
  plugins: [],
};
export default config;
