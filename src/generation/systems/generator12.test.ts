/**
 * The generator 12 baseline (S16b-63 in planning/sprint-16b.md; `fixtureKit.ts`), recorded at sprint
 * 16c's step 15 (planning/sprint-16c.md), after part 2: every fixture seed, companions and evolved
 * stars included, gives the same system, summary and history as recorded, worlds' traits, surface
 * age and processes going on today with them. A failure names the parts that moved. If the change
 * was meant to move them, compare the versions first, then write the fixture again
 * (`node scripts/systems/fixture.mjs`) and say in the sprint's notes what moved.
 */

import { describe, expect, it } from 'vitest';
import { J2000_JD } from '../../foundation/math/time';
import { testWorlds } from '../../model/system/testSystem';
import {
  canonicalJson,
  FIXTURE_SEEDS,
  fixtureEntry,
  hashText,
  withoutSurfaceFacts,
  type Fixture,
} from './fixtureKit';
import fixture from './fixtures/generator12.json';
import { generateSystem } from './generate';
import { GENERATOR_VERSION } from './types';

const recorded = fixture as Fixture;

describe('the generator 12 baseline', () => {
  it('records this generator over the fixture seeds', () => {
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

  // S16D-PLACEHOLDER: goes with `withoutSurfaceFacts` in sprint 16d's step 2.
  it('sets aside the surface facts of sprint 16d on worlds, and nothing else', () => {
    const { mars } = testWorlds();
    const { seed, dried, ice, cratering, ...rest } = mars;
    const { capEdge, ...oldIce } = ice;
    const { dated, lavaCover, ...oldCratering } = cratering!;
    expect([seed, dried, capEdge, dated, lavaCover]).not.toContain(undefined);
    const old = { ...rest, ice: oldIce, cratering: oldCratering };
    const outside = { seed: 1, water: 2, dried: 3, history: [{ capEdge: 4 }] };
    const text = (world: unknown) => canonicalJson([{ ...outside, world }]);
    expect(canonicalJson(withoutSurfaceFacts([{ ...outside, world: mars }]))).toBe(text(old));
    expect(canonicalJson(withoutSurfaceFacts([{ ...outside, world: old }]))).toBe(text(old));
  });

  it('every seed is as recorded, but for the surface facts of sprint 16d', () => {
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
