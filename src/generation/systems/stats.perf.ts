/**
 * The cost of comparing many systems (sprint 14's "Tests"): `npm run perf`, not part of
 * `npm test`. Wall-clock timing is the point here, so the determinism rule is lifted.
 */

/* eslint-disable no-restricted-properties */

import { describe, expect, it } from 'vitest';
import { seedsOf, systemRows } from './stats';

const ROWS = 500;
/** Loosened by the user, as this speed is not critical: from 3 ms to 5 in sprint 16b, and to 10 in sprint 16e. */
const MAX_MEAN_MS = 10;

describe('rows for the system browser (S14-30)', () => {
  it(`makes ${ROWS} in under ${MAX_MEAN_MS} ms each on average`, () => {
    const seeds = seedsOf({ prefix: 'seed-', from: 1, count: ROWS });
    // Without a warm-up, as the browser's first job has none.
    const t0 = performance.now();
    const rows = systemRows(seeds);
    const total = performance.now() - t0;
    console.log(`${ROWS} rows: ${total.toFixed(0)} ms, ${(total / ROWS).toFixed(2)} ms each`);
    expect(rows).toHaveLength(ROWS);
    expect(total / ROWS).toBeLessThan(MAX_MEAN_MS);
  });
});
