import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  // The job worker (store/jobWorker.ts) is a module worker (S8-19).
  worker: { format: 'es' },
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'test/**/*.test.ts'],
    // UI tests opt in to the DOM with a `// @vitest-environment jsdom` comment.
    environment: 'node',
    // Node 25 turns on its own Web Storage, whose `localStorage` shadows jsdom's (and warns in
    // every worker without --localstorage-file). The tests want jsdom's.
    execArgv: ['--no-experimental-webstorage'],
    // The slowest UI tests take ~6 s on an idle machine; 5 s (the default) fails them under load.
    testTimeout: 30_000,
  },
});
