import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    testTimeout: 30000,
    hookTimeout: 30000,
    // Emulator-backed suites share one emulator process; run files one at a time.
    fileParallelism: false,
  },
});
