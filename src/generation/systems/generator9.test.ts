/**
 * The generator 9 fixture (step 1 of sprint 16b, planning/sprint-16b.md): every fixture seed with
 * no companion and a main-sequence star has, once rings, belts' populations and a star's phase are
 * set aside, the same body inputs and summary facts as under generator 9. This shows that sprint
 * 16b's new streams moved nothing else.
 */

import { describe, expect, it } from 'vitest';
import { J2000_JD } from '../../foundation/math/time';
import {
  canonicalJson,
  FIXTURE_SEEDS,
  fixtureApplies,
  fixtureEntry,
  hashText,
  type Fixture,
} from './fixtureKit';
import fixture from './fixtures/generator9.json';
import { generateSystem } from './generate';

const recorded = fixture as Fixture;

describe('the generator 9 fixture', () => {
  it('records generator 9 over the fixture seeds', () => {
    expect(recorded.generator).toBe(9);
    expect(Object.keys(recorded.seeds)).toEqual([...FIXTURE_SEEDS]);
  });

  it('hashes canonically: key order and set-aside keys make no difference', () => {
    const a = { b: 1, a: [{ y: 2, x: -0.5 }], rings: { inner: 1 } };
    const b = { a: [{ x: -0.5, y: 2 }], b: 1 };
    expect(canonicalJson(a)).toBe(canonicalJson(b));
    expect(hashText(canonicalJson(a))).toBe(hashText(canonicalJson(b)));
    expect(hashText('a')).not.toBe(hashText('b'));
    expect(hashText('')).toMatch(/^[0-9a-f]{16}$/);
  });

  it('every seed without a companion or an evolved star is as generator 9 made it', () => {
    let compared = 0;
    for (const seed of FIXTURE_SEEDS) {
      const g = generateSystem({ seed, epochJd: J2000_JD });
      if (!fixtureApplies(g)) continue;
      expect(fixtureEntry(g), seed).toEqual(recorded.seeds[seed]);
      compared++;
    }
    // About 20% have a companion and a few percent an evolved star (S16b-2, S16b-10).
    expect(compared).toBeGreaterThan(180);
  });
});
