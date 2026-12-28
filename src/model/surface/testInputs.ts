/** Hand-made surface inputs, from `testWorlds()`, for tests that shouldn't need the generator. Test-only. */

import type { WorldFacts } from '../system/body';
import { testWorlds } from '../system/testSystem';
import type { SurfaceInput } from './input';

/** A world on a body of the size and make-up given, or a Moon's. */
export const testInput = (world: WorldFacts, change: Partial<SurfaceInput> = {}): SurfaceInput => ({
  id: 'gen-p1',
  radius: 1737,
  gravity: 1.62,
  density: 3340,
  world,
  deposits: [],
  star: { temperature: 5772 },
  frame: {},
  dayHours: 655,
  tilt: 0.03,
  ...change,
});

/** Inputs of the families built so far, each fresh. */
export function testInputs() {
  const { callisto, vaporising, mars, titan } = testWorlds();
  const airless = vaporising.atmosphere;
  return {
    /** Old ice, with three basins wide enough to have sunk to scars. */
    callisto: testInput(callisto, { radius: 2410, gravity: 1.236, density: 1834 }),
    /** Old, airless rock: 35% lava, five basins, the widest of them flooded. */
    moon: testInput({ ...vaporising, traits: [], ongoing: [] }),
    /** The same with thin ice over 4% of its ground, so at its poles. */
    icedMoon: testInput({ ...vaporising, water: { depth: 0.02, cover: 0.04 } }),
    /** …and with ice only in the craters near its poles. */
    shadowedMoon: testInput({ ...vaporising, ice: { ...vaporising.ice, polar: true } }),
    /** Battered rock no lava has touched. */
    dryMoon: testInput({
      ...mars,
      surface: 'cratered',
      atmosphere: airless,
      ice: vaporising.ice,
      cratering: { ...callisto.cratering!, largestBasin: 1900, lavaCover: 0 },
    }),
    /** A kind not built yet. */
    titan: testInput(titan),
  };
}
