import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        cd: {
          black: "#030509",
          midnight: "#080F1D",
          surface: "#101827",
          ivory: "#F4F3EF",
          muted: "#929CAB",
          silver: "#D9E0E8",
          platinum: "#AAB7C8",
          gold: "#C8A96B",
          blue: "#315D91",
          violet: "#6550A0",
          border: "#252F3D",
        },
      },
      fontFamily: {
        heading: ["var(--font-heading)", "Georgia", "serif"],
        display: ["var(--font-display)", "Georgia", "serif"],
        body: ["var(--font-body)", "system-ui", "sans-serif"],
        nav: ["var(--font-nav)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: {
        cd: "14px",
      },
      boxShadow: {
        cd: "0 20px 60px #00000055",
      },
      maxWidth: {
        container: "1440px",
      },
    },
  },
  plugins: [],
};
export default config;
