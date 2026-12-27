import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: { environment: 'node', testTimeout: 30000, hookTimeout: 60000,
    env: { SIMULATOR_ENABLED: 'false', JWT_SECRET: 'test-secret', GROQ_API_KEY: '', GEMINI_API_KEY: '' } },
});
