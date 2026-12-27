/**
 * The generator 10 baseline (S16b-63 in planning/sprint-16b.md; `fixtureKit.ts`): every fixture seed,
 * companions and evolved stars included, gives the same system, summary and history as recorded.
 * A failure names the parts that moved. If the change was meant to move them, compare the versions
 * first, then write the fixture again (`node scripts/systems/fixture.mjs`).
 *
 * Retired by sprint 16c's step 2 (planning/sprint-16c.md: the climate fixes, S16c-9 to S16c-11, move
 * every seed; generator 11): the comparisons with the recording are skipped until step 8 records
 * `generator11.json`. The hashing itself is still checked.
 */

import { describe, expect, it } from 'vitest';
import { J2000_JD } from '../../foundation/math/time';
import { canonicalJson, FIXTURE_SEEDS, fixtureEntry, hashText, type Fixture } from './fixtureKit';
import fixture from './fixtures/generator10.json';
import { generateSystem } from './generate';
import { GENERATOR_VERSION } from './types';

const recorded = fixture as Fixture;

describe('the generator 10 baseline', () => {
  // Retired with generator 10 (S16c, step 2).
  it.skip('records this generator over the fixture seeds', () => {
    expect(recorded.generator).toBe(GENERATOR_VERSION);
    expect(Object.keys(recorded.seeds)).toEqual([...FIXTURE_SEEDS]);
  });

  it('hashes canonically: key order makes no difference, any value does', () => {
    const a = { b: 1, a: [{ y: 2, x: -0.5 }] };
    const b = { a: [{ x: -0.5, y: 2 }], b: 1 };
    expect(canonicalJson(a)).toBe(canonicalJson(b));
    expect(canonicalJson({ ...a, b: 1 + 1e-12 })).not.toBe(canonicalJson(a));
    expect(hashText('a')).not.toBe(hashText('b'));
    expect(hashText('')).toMatch(/^[0-9a-f]{16}$/);
  });

  // Retired with generator 10 (S16c, step 2).
  it.skip('every seed is as recorded, whole', () => {
    let companions = 0;
    let evolved = 0;
    for (const seed of FIXTURE_SEEDS) {
      const g = generateSystem({ seed, epochJd: J2000_JD });
      expect(fixtureEntry(g), seed).toEqual(recorded.seeds[seed]);
      if (g.summary.star.companion) companions++;
      if (g.summary.star.late) evolved++;
    }
    // The seeds cover both of the rarer kinds of system.
    expect(companions).toBeGreaterThan(30);
    expect(evolved).toBeGreaterThan(2);
  });
});
