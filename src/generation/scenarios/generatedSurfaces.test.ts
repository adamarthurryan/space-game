/**
 * Surfaces against the generator that makes their facts (sprint 16d): here, as neither `model/surface/`
 * nor `generation/systems/` may import the other.
 */

import { describe, expect, it } from 'vitest';
import { J2000_JD } from '../../foundation/math/time';
import { surfaceFeatures } from '../../model/surface/features';
import { surfaceInputOf, surfaceKey } from '../../model/surface/input';
import { familyOf, surfaceLayers } from '../../model/surface/layers';
import type { BodySystem } from '../../model/system/body';
import { generateSystem } from '../systems/generate';

const SEEDS = 250;
/** Of those, how many have their maps made too, small. Wet worlds are rarer: theirs are made in all… */
const DRAWN = 25;
/** …and so are molten and desert worlds: the first few of each. */
const FEW = 21;

/** The seeds go in parts, one after another, so that each part has a time limit of its own. */
const PART = 50;

describe('generated worlds’ surfaces', () => {
  /** Maps made so far, over all the parts. */
  const drawn = {
    'old-ice': 0,
    'fresh-ice': 0,
    'cratered-rock': 0,
    volcanic: 0,
    desert: 0,
    molten: 0,
    wet: 0,
    giant: 0,
    hycean: 0,
  };

  const check = (n: number) => {
    const {
      system,
      record: { summary },
    } = generateSystem({ seed: `seed-${n}`, epochJd: J2000_JD });
    for (const planet of summary.planets) {
      const input = surfaceInputOf(system, planet.id)!;
      const what = `seed-${n} ${planet.id}`;
      expect(input.frame.facing !== undefined, what).toBe(planet.locked);
      expect(input.frame.dayside ?? false, what).toBe(planet.locked);
    }
    for (const { id, origin } of summary.moons) {
      const input = surfaceInputOf(system, id);
      // Every moon made in place is locked to its planet; a captured one may not be.
      if (input && origin !== 'capture')
        expect(input.frame.facing, `seed-${n} ${id}`).toBeDefined();
    }
    for (const body of Object.values(system.bodies)) {
      const input = surfaceInputOf(system, body.id);
      expect(input !== null, `seed-${n} ${body.id}`).toBe(body.world !== undefined);
      if (!input) continue;
      const family = familyOf(input.world);
      if (!family || (n > DRAWN && family !== 'wet' && drawn[family] >= FEW)) continue;
      drawn[family]++;
      const spec = { width: 64, height: 32 };
      const layers = surfaceLayers(input, surfaceFeatures(input), spec, 0, 32);
      for (const values of [layers.elevation, layers.temperature]) {
        expect(values.every(Number.isFinite), `seed-${n} ${body.id}`).toBe(true);
      }
    }
  };

  const parts = Array.from({ length: Math.ceil(SEEDS / PART) }, (_, k) => k * PART + 1);
  it.each(parts)(
    'have a frame just where the generator locked the body, and maps of the facts (S16d-16): from seed-%i',
    (first) => {
      for (let n = first; n < first + PART && n <= SEEDS; n++) check(n);
    },
  );

  it('are the same after a save and load: all they are made from is in the save, and it loses none of it', () => {
    for (let n = 1; n <= DRAWN; n++) {
      const { system } = generateSystem({ seed: `seed-${n}`, epochJd: J2000_JD });
      const loaded = JSON.parse(JSON.stringify(system)) as BodySystem;
      for (const id of Object.keys(system.bodies)) {
        const input = surfaceInputOf(system, id);
        const again = surfaceInputOf(loaded, id);
        expect(again, `seed-${n} ${id}`).toEqual(input);
        if (input) expect(surfaceKey(again!), `seed-${n} ${id}`).toBe(surfaceKey(input));
      }
    }
  });

  it('were made for enough worlds of every kind, over all the parts above', () => {
    // Hycean worlds are one in thousands: a hand-made one is tried in `surface.test.ts`.
    const { hycean: _rare, ...others } = drawn;
    void _rare;
    expect(Math.min(...Object.values(others))).toBeGreaterThan(20);
  });
});
