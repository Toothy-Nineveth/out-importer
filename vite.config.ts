import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@specs": resolve(__dirname, "specs"),
      "@core": resolve(__dirname, "src/core"),
      "@converters": resolve(__dirname, "src/converters"),
      "@store": resolve(__dirname, "src/store"),
      "@hooks": resolve(__dirname, "src/hooks"),
      "@lib": resolve(__dirname, "src/lib"),
      "@ui": resolve(__dirname, "src/ui"),
      "@": resolve(__dirname, "src"),
    },
  },
  build: {
    target: "es2020",
    rollupOptions: {
      output: {
        manualChunks: {
          // Keep the large Radix UI bundle separate for caching
          "radix-ui": [
            "@radix-ui/react-dialog",
            "@radix-ui/react-select",
            "@radix-ui/react-checkbox",
            "@radix-ui/react-tabs",
            "@radix-ui/react-scroll-area",
            "@radix-ui/react-popover",
            "@radix-ui/react-toast",
          ],
          // Keep converter logic separate (no React dependency)
          "converters": [
            "./src/converters/index.ts",
          ],
        },
      },
    },
  },
  test: {
    environment: "node",          // converters are pure, no DOM needed
    include: ["tests/**/*.test.ts"],
    coverage: {
      include: ["src/converters/**", "src/core/**"],
      reporter: ["text", "html"],
    },
  },
});
