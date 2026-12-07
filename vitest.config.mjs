import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/**/*.test.{js,mjs,ts,tsx}"],
    exclude: ["node_modules", ".next", "tests/e2e/**"],
    clearMocks: true,
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "json-summary"],
      reportsDirectory: "./coverage",
      include: [
        "lib/helpers.ts",
        "lib/utils.ts",
        "lib/auth.ts",
        "actions/test-drive.ts",
        "actions/car-listing.ts",
        "app/api/**/*.ts",
      ],
      exclude: ["lib/generated/**", "node_modules/**", ".next/**"],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 80,
        statements: 80,
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(process.cwd(), "."),
    },
  },
});

