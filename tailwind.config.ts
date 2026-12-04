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
        navy: {
          DEFAULT: "#132033",
          light: "#1E304A",
          dark: "#0B1420",
        },
        copper: {
          DEFAULT: "#BC866E",
          light: "#D1A18C",
          dark: "#9A6650",
        },
        ivory: {
          DEFAULT: "#F5F1ED",
          paper: "#FAF8F5",
        },
        taupe: {
          DEFAULT: "#D6C5B9",
          soft: "#EAE1D8",
          tint: "#EFE8E1",
        },
        slatebrand: {
          DEFAULT: "#667586",
          light: "#8695A6",
        },
        charcoal: {
          DEFAULT: "#252A32",
        },
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "system-ui", "-apple-system", "sans-serif"],
        display: ["var(--font-geist-sans)", "system-ui", "-apple-system", "sans-serif"],
        heading: ["var(--font-geist-sans)", "system-ui", "-apple-system", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"],
        card: ["var(--font-victory)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
