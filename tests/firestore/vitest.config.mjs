import { defineConfig } from 'vitest/config';
// Firestore rules tests; run inside the emulator (npm run test:rules).
export default defineConfig({
  test: { include: ['tests/firestore/**/*.test.mjs'], testTimeout: 20000, hookTimeout: 60000 },
});
