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
  const { callisto, vaporising, mars, titan, earth } = testWorlds();
  const { dried: _seas, ...neverWet } = mars;
  const { cratering: _craters, ...unbroken } = vaporising;
  void _seas;
  void _craters;
  const airless = vaporising.atmosphere;
  const planet = { radius: 6371, gravity: 9.82, density: 5514, dayHours: 23.93, tilt: 0.409 };
  const { capEdge: _none, ...noCaps } = earth.ice;
  void _none;
  const warm = { ...earth, ice: noCaps };
  const gas: WorldFacts = {
    surface: 'gaseous',
    seed: 9,
    temperature: 165,
    atmosphere: { main: 'hydrogen', gases: {}, oxygen: false },
    ice: noCaps,
    ocean: 'none',
    volcanic: false,
    life: 'none',
    surfaceAge: 4.6e9,
    traits: [],
    ongoing: [],
  };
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
      // Mars's seas went, and rusted it.
      ...neverWet,
      surface: 'cratered',
      traits: [],
      ongoing: [],
      atmosphere: airless,
      ice: vaporising.ice,
      cratering: { ...callisto.cratering!, largestBasin: 1900, lavaCover: 0 },
    }),
    /** Volcanic and airless, a third under lava, with one old basin and no sea ever. */
    volcanic: testInput(
      {
        ...vaporising,
        surface: 'volcanic',
        seed: 21,
        temperature: 390,
        volcanic: true,
        surfaceAge: 0,
        traits: [],
        ongoing: [],
        cratering: {
          level: 'light',
          density: 1e-3,
          basins: 1,
          largestBasin: 1100,
          flooded: 0,
          dated: [{ diameter: 1100, age: 3.9e9, flooded: false }],
          lavaCover: 0.35,
        },
      },
      { radius: 4800, gravity: 7.5, density: 4800 },
    ),
    /** Hot rock under enough air to carry dust, once wet: a sea's bed and its salt are left. */
    desert: testInput(
      {
        ...vaporising,
        surface: 'desert',
        seed: 22,
        temperature: 330,
        surfaceAge: 3e8,
        atmosphere: { main: 'carbon-dioxide', gases: {}, oxygen: false, pressure: 0.4 },
        dried: { cover: 0.25, age: 1e9 },
        traits: ['once-wet'],
        ongoing: [],
        cratering: {
          level: 'light',
          density: 1e-4,
          basins: 1,
          largestBasin: 1200,
          flooded: 0,
          dated: [{ diameter: 1200, age: 3.8e9, flooded: false }],
          lavaCover: 0.1,
        },
      },
      { radius: 5200, gravity: 8, density: 4900, dayHours: 30, tilt: 0.3 },
    ),
    /** Skin on melt, a little over its melting point. */
    molten: testInput(
      {
        ...unbroken,
        surface: 'molten',
        seed: 23,
        temperature: 1560,
        volcanic: true,
        surfaceAge: 0,
        atmosphere: { main: 'rock-vapour', gases: {}, oxygen: false, pressure: 200 },
        traits: [],
        ongoing: [],
      },
      { radius: 7000, gravity: 12, density: 5600, dayHours: 60, tilt: 0 },
    ),
    /** Seas over 71% of it, and caps to 72°. */
    earth: testInput(earth, planet),
    /** The same with neither caps nor any other ice. */
    warmEarth: testInput(warm, planet),
    /** Three small seas on a hot world mostly under lava, with two basins. */
    arid: testInput(
      {
        ...warm,
        surface: 'arid',
        seed: 8,
        temperature: 340,
        ocean: 'small-seas',
        water: { depth: 0.06, cover: 0.016 },
        cratering: {
          level: 'light',
          density: 1e-4,
          basins: 2,
          largestBasin: 900,
          flooded: 0,
          dated: [
            { diameter: 900, age: 3e9, flooded: false },
            { diameter: 500, age: 2e9, flooded: false },
          ],
          lavaCover: 0.6,
        },
      },
      planet,
    ),
    /** Nothing but sea, on a world that doesn't turn from its star, so frozen on its far side. */
    ocean: testInput(
      {
        ...warm,
        surface: 'ocean',
        seed: 10,
        water: { depth: 9, cover: 1 },
        atmosphere: { ...earth.atmosphere, pressure: 0.6 },
      },
      {
        ...planet,
        dayHours: 700,
        tilt: 0,
        frame: { facing: 1, leading: 1 - Math.PI / 2, dayside: true },
      },
    ),
    jupiter: testInput(gas, {
      radius: 69911,
      gravity: 24.8,
      density: 1326,
      dayHours: 9.93,
      tilt: 0.05,
    }),
    neptune: testInput(
      { ...gas, seed: 11, temperature: 72 },
      { radius: 24622, gravity: 11.1, density: 1638, dayHours: 16.1, tilt: 0.49 },
    ),
    /** A gas giant locked to a near star. */
    hotJupiter: testInput(
      { ...gas, seed: 12, temperature: 1700 },
      {
        radius: 80000,
        gravity: 18,
        density: 850,
        dayHours: 80,
        tilt: 0,
        frame: { facing: 1, leading: 1 - Math.PI / 2, dayside: true },
      },
    ),
    /** A kind not built yet. */
    titan: testInput(titan),
  };
}
