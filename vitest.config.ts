import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/tests/setup.ts"],
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    exclude: ["node_modules", ".next", "playwright-tests"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      reportsDirectory: "./coverage",
      include: ["src/services/**", "src/lib/**", "src/app/**/actions/**"],
      exclude: ["src/**/*.test.ts", "src/**/*.test.tsx", "src/types/**"],
      // Ratchet floor just under measured coverage (13.4% lines, 13.9% functions,
      // 13.2% statements, 9.3% branches as of Dec 2026). Raise as tests are added;
      // the long-term target is 70/70/60/70.
      thresholds: {
        lines: 13,
        functions: 13,
        branches: 9,
        statements: 13,
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
