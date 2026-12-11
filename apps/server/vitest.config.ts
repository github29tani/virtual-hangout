import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/tests/**/*.test.ts'],
    environment: 'node',
    hookTimeout: 60000,
    testTimeout: 30000,
    fileParallelism: false,
    setupFiles: ['src/tests/setup.ts'],
  },
});
