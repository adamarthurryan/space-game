// The headless performance budgets (S10-19 in planning/archive/sprint-10.md): `npm run perf`. Kept out
// of `npm test`, so a slow machine doesn't fail the main suite.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.perf.ts'],
    environment: 'node',
    // One file at a time, nothing else running beside it.
    fileParallelism: false,
    testTimeout: 600_000,
    // The report is the point: print it even when the budgets hold.
    silent: false,
    reporters: ['verbose'],
  },
});
