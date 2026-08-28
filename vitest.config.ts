import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    // Rules tests share one emulator instance; running files in parallel makes
    // them clear each other's seeded data mid-assertion.
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 30000,
  },
});
