import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    // Lifecycle tests make one git commit per stage; under a parallel run they exceed the 5 s default.
    testTimeout: 30_000,
  },
});
