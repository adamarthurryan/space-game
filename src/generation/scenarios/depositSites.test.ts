/** Generated worlds' deposits lie on what holds them (S16d-4): here for the same reason as `generatedSurfaces.test.ts`. */

import { describe, expect, it } from 'vitest';
import { J2000_JD } from '../../foundation/math/time';
import { surfaceInputOf } from '../../model/surface/input';
import { familyOf } from '../../model/surface/layers';
import { surfaceSurvey } from '../../model/surface/sites';
import type { SurfaceUnit } from '../../model/surface/units';
import { generateSystem } from '../systems/generate';

/** What the ground must be, unless something newer has buried it. Rock and whole bodies' deposits may lie on any. */
const ON: Partial<Record<string, readonly SurfaceUnit[]>> = {
  polar: ['water-ice', 'volatile-ice', 'new-ice', 'snow', 'tholin', 'brine-ice'],
  'surface-ice': ['water-ice', 'volatile-ice', 'new-ice', 'snow', 'tholin', 'brine-ice', 'sea-ice'],
  'lava-plains': ['lava', 'new-lava'],
  ocean: ['water', 'plankton', 'sea-ice'],
};

describe('where generated worlds’ deposits lie', () => {
  it.each([1, 4, 7, 10])(
    'on what holds them, in seed-%i',
    (n) => {
      const { system } = generateSystem({ seed: `seed-${n}`, epochJd: J2000_JD });
      for (const { id } of Object.values(system.bodies)) {
        const input = surfaceInputOf(system, id);
        if (!input || !familyOf(input.world) || input.deposits.length === 0) continue;
        const { features, sites } = surfaceSurvey(input);
        expect(sites).toHaveLength(input.deposits.length);
        for (const s of sites) {
          const { setting, material } = input.deposits[s.deposit]!;
          const what = `seed-${n} ${id} ${setting} ${material}`;
          const units = ON[setting];
          if (units && !s.buried) expect(units, what).toContain(s.on);
          const held = features.find((f) => f.id === s.feature);
          if (s.feature !== null) expect(held, what).toBeDefined();
          if (setting === 'crater' && held)
            expect(['basin', 'ice-scar'], what).toContain(held.kind);
        }
      }
    },
    60_000,
  );
});
