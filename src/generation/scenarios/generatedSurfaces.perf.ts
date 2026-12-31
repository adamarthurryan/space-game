/**
 * How long a whole generated system's maps take (S16d-6 in planning/sprint-16d.md): `npm run perf`, not part
 * of `npm test`. Every world of a kind drawn so far, at levels 0 and 1, for a few systems. The game asks
 * only for the worlds on screen, so this is the most it can be. Wall-clock timing is the point here, so
 * the determinism rule is lifted.
 */

/* eslint-disable no-restricted-properties */

import { describe, expect, it } from 'vitest';
import { J2000_JD } from '../../foundation/math/time';
import { surfaceFeatures } from '../../model/surface/features';
import { surfaceInputOf } from '../../model/surface/input';
import { familyOf, surfaceLayers } from '../../model/surface/layers';
import { makeupOf } from '../../model/surface/makeup';
import { paint } from '../../model/surface/paint';
import { generateSystem } from '../systems/generate';

/** Systems with 8 to 14 worlds of the families drawn. */
const SEEDS = ['seed-3', 'seed-4', 'seed-9', 'seed-25'];

describe('the time to make a system’s maps', () => {
  it.each(SEEDS)('%s', (seed) => {
    const { system } = generateSystem({ seed, epochJd: J2000_JD });
    const worlds = Object.keys(system.bodies)
      .map((id) => surfaceInputOf(system, id))
      .filter((i) => i !== null);
    const drawn = worlds.filter((i) => familyOf(i.world));
    const times = [128, 1024].map((width) => {
      const t0 = performance.now();
      for (const input of drawn) {
        const spec = { width, height: width / 2 };
        paint(
          surfaceLayers(input, surfaceFeatures(input), spec, 0, spec.height),
          makeupOf(input),
          'visible',
        );
      }
      return performance.now() - t0;
    });
    console.log(
      `${seed}: ${drawn.length} of ${worlds.length} worlds drawn so far; level 0 ${times[0]!.toFixed(0)} ms, level 1 ${(times[1]! / 1000).toFixed(1)} s (${(times[1]! / drawn.length).toFixed(0)} ms each)`,
    );
    expect(times[1]! / drawn.length).toBeLessThan(1700);
  });
});
