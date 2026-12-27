/**
 * The generator 11 baseline (S16b-63 in planning/sprint-16b.md; `fixtureKit.ts`), recorded at sprint
 * 16c's step 8 (planning/sprint-16c.md), after part 1's tuning: every fixture seed, companions and
 * evolved stars included, gives the same system, summary and history as recorded, worlds' traits,
 * surface age and processes going on today with them. A failure names the parts that moved. If the
 * change was meant to move them, compare the versions first, then write the fixture again
 * (`node scripts/systems/fixture.mjs`) and say in the sprint's notes what moved (part 2's steps
 * will, by their events).
 *
 * Skipped since sprint 16c's step 9: part 2 moves every seed (giants without the tuning, ages from
 * 0.3 Gyr) and raised `GENERATOR_VERSION` to 12. `fixtures/generator12.json` is recorded at step 15,
 * after part 2's tuning, and this file is replaced then. The hashing test still runs.
 */

import { describe, expect, it } from 'vitest';
import { J2000_JD } from '../../foundation/math/time';
import { canonicalJson, FIXTURE_SEEDS, fixtureEntry, hashText, type Fixture } from './fixtureKit';
import fixture from './fixtures/generator11.json';
import { generateSystem } from './generate';
import { GENERATOR_VERSION } from './types';

const recorded = fixture as Fixture;

describe('the generator 11 baseline', () => {
  it.skip('records this generator over the fixture seeds (until step 15)', () => {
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

  it.skip('every seed is as recorded, whole (until step 15)', () => {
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
