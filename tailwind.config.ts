// tailwind.config.ts
import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}", "./specs/**/*.ts"],
  theme: {
    extend: {
      colors: {
        // Foundry/Plutonium-inspired amber accent
        "plut-gold": "#f0a000",
        "plut-red": "#9e0000",
        obsidian: "#100c0a",
      },
      fontFamily: {
        // Match the feel of the dnd5e system font stack
        sans: ["'Signika'", "system-ui", "sans-serif"],
        serif: ["'Palatino Linotype'", "Georgia", "serif"],
      },
    },
  },
  plugins: [],
} satisfies Config;
