import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    // Rules tests share one emulator instance; running files in parallel makes
    // them clear each other's seeded data mid-assertion.
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 30000,
    // src/services/firebase/app.ts initialises at import time and warns when
    // it finds no project. The service tests inject their own Firestore, so
    // these values are never dialled — they exist so importing the module
    // under test does not print a warning about configuration the test is not
    // using.
    env: {
      VITE_FIREBASE_API_KEY: 'test-api-key',
      VITE_FIREBASE_PROJECT_ID: 'keja-hunt-rules-test',
    },
  },
});
