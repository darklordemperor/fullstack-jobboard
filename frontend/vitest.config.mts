import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    maxWorkers: 4,
    environment: "node",
    setupFiles: ["./tests/thaiMessages.setup.ts"],
    include: ["{src,tests}/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["**/*.test.*", "src/infrastructure/http/generated/**", "**/*.d.ts"],
      reporter: ["text-summary", "json-summary", "lcov"],
      thresholds: {
        lines: 90,
        branches: 85,
      },
    },
  },
});
