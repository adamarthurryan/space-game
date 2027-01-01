/**
 * A synthetic star–planet–moon system with Earth-like values, for the `system/` and `sim/` tests (which may
 * not import `scenarios/`). The moon's orbit is circular and in the planet's xy plane, starting on +x,
 * so tests can aim at it in closed form. Test-only.
 */

import { AU_KM } from '../../foundation/math/units';
import {
  buildBodySystem,
  type Body,
  type BodyInput,
  type BodySystem,
  type WorldFacts,
} from './body';

export const MU_STAR = 1.327_124_400_18e11;
export const MU_PLANET = 398_600.4418;
export const MU_MOON = 4902.8;
export const PLANET_A = 1.496e8;
export const MOON_A = 384_400;
export const PLANET_RADIUS = 6371;
export const PLANET_ATMOSPHERE = 100;
export const MOON_RADIUS = 1737.4;

/** The moon's angle from +x at t: θ0 + n·t. */
export const moonMeanMotion = Math.sqrt(MU_PLANET / MOON_A ** 3);

export function syntheticSystem(moonPhase = 0): BodySystem {
  return buildBodySystem(2_451_545, [
    {
      id: 'star',
      name: 'Star',
      class: 'star',
      parentId: null,
      mu: MU_STAR,
      radius: 695_700,
      atmosphereHeight: 0,
    },
    {
      id: 'planet',
      name: 'Planet',
      class: 'planet',
      parentId: 'star',
      mu: MU_PLANET,
      radius: PLANET_RADIUS,
      atmosphereHeight: PLANET_ATMOSPHERE,
      orbit: {
        a: PLANET_A,
        e: 0.0167,
        i: 0,
        lan: 0,
        argp: 1.8,
        meanAnomaly: 0.3,
        meanMotion: Math.sqrt(MU_STAR / PLANET_A ** 3),
      },
    },
    {
      id: 'moon',
      name: 'Moon',
      class: 'moon',
      parentId: 'planet',
      mu: MU_MOON,
      radius: MOON_RADIUS,
      atmosphereHeight: 0,
      orbit: {
        a: MOON_A,
        e: 0,
        i: 0,
        lan: 0,
        argp: 0,
        meanAnomaly: moonPhase,
        meanMotion: moonMeanMotion,
      },
    },
  ]);
}

/** The outer planet of `circularSystem`: Mars-like, at 1.524 AU. */
export const OUTER_A = 1.524 * 1.496e8;
export const MU_OUTER = 42_828.37;
export const OUTER_RADIUS = 3389.5;

/**
 * The planning tests' system (sprint 7): the planet and an outer planet on circular orbits in
 * the ecliptic, and a circular equatorial moon, so tools can be checked against analytic values.
 * The planets start on +x; the outer planet is `outerPhase` ahead. Test-only.
 */
export function circularSystem(moonPhase = 0, outerPhase = 0): BodySystem {
  const base = syntheticSystem(moonPhase);
  const inputs: BodyInput[] = Object.values(base.bodies).map((b) => {
    const { id, name, class: cls, parentId, mu, radius, atmosphereHeight, orbit } = b;
    const out: BodyInput = { id, name, class: cls, parentId, mu, radius, atmosphereHeight };
    if (orbit) out.orbit = id === 'planet' ? { ...orbit, e: 0, argp: 0, meanAnomaly: 0 } : orbit;
    return out;
  });
  inputs.push({
    id: 'outer',
    name: 'Outer',
    class: 'planet',
    parentId: 'star',
    mu: MU_OUTER,
    radius: OUTER_RADIUS,
    atmosphereHeight: 0,
    orbit: {
      a: OUTER_A,
      e: 0,
      i: 0,
      lan: 0,
      argp: 0,
      meanAnomaly: outerPhase,
      meanMotion: Math.sqrt(MU_STAR / OUTER_A ** 3),
    },
  });
  return buildBodySystem(2_451_545, inputs);
}

/** The companion of `binarySystem`: an M dwarf of 0.4 solar masses at 300 AU (S16b-1). */
export const COMPANION_A = 300 * AU_KM;
export const COMPANION_E = 0.2;
export const MU_COMPANION = 0.4 * MU_STAR;
export const COMPANION_RADIUS = 0.4 * 695_700;

/**
 * A wide binary (sprint 16b): `syntheticSystem` with star info on the star, and a companion star
 * `companion` orbiting it at `COMPANION_A`, e `COMPANION_E`, tilted 30°, with its own SOI capped
 * at its Hill radius at periapsis. Test-only.
 */
export function binarySystem(moonPhase = 0): BodySystem {
  const inputs = Object.values(syntheticSystem(moonPhase).bodies).map(inputOf);
  inputs[0] = { ...inputs[0]!, star: { type: 'G', luminosity: 1, temperature: 5772 } };
  inputs.push({
    id: 'companion',
    name: 'Star B',
    class: 'star',
    parentId: 'star',
    mu: MU_COMPANION,
    radius: COMPANION_RADIUS,
    atmosphereHeight: 0,
    star: { type: 'M', luminosity: 0.03, temperature: 3500 },
    orbit: {
      a: COMPANION_A,
      e: COMPANION_E,
      i: 0.5236,
      lan: 0.4,
      argp: 1.1,
      meanAnomaly: 2,
      meanMotion: Math.sqrt((MU_STAR + MU_COMPANION) / COMPANION_A ** 3),
    },
  });
  return buildBodySystem(2_451_545, inputs);
}

/** The giant of `ringedSystem`: Saturn-like, at 9.5 AU. */
export const GIANT_A = 9.5 * AU_KM;
export const MU_GIANT = 37_931_207.7;
export const GIANT_RADIUS = 58_232;
/** Its one major moon, Titan-like. */
export const GIANT_MOON_A = 1_221_870;
export const MU_GIANT_MOON = 8978.14;

/**
 * A ringed giant (sprint 16b): a star with a Saturn-like planet `giant` carrying bright ice rings
 * from 74 500 to 140 220 km, a major moon `giant-moon` beyond them, and an asteroid belt round the
 * star from 2.1 to 3.3 AU. Test-only.
 */
export function ringedSystem(): BodySystem {
  const muStarGiant = MU_STAR + MU_GIANT;
  return buildBodySystem(
    2_451_545,
    [
      {
        id: 'star',
        name: 'Star',
        class: 'star',
        parentId: null,
        mu: MU_STAR,
        radius: 695_700,
        atmosphereHeight: 0,
        star: { type: 'G', luminosity: 1, temperature: 5772 },
      },
      {
        id: 'giant',
        name: 'Giant',
        class: 'planet',
        parentId: 'star',
        mu: MU_GIANT,
        radius: GIANT_RADIUS,
        atmosphereHeight: 1000,
        orbit: {
          a: GIANT_A,
          e: 0.05,
          i: 0.04,
          lan: 1.98,
          argp: 1.6,
          meanAnomaly: 0.9,
          meanMotion: Math.sqrt(muStarGiant / GIANT_A ** 3),
        },
        rings: {
          inner: 74_500,
          outer: 140_220,
          kind: 'bright',
          composition: 'ice',
          mass: 1.5e19,
          opticalDepth: 1,
        },
      },
      {
        id: 'giant-moon',
        name: 'Giant a',
        class: 'moon',
        parentId: 'giant',
        mu: MU_GIANT_MOON,
        radius: 2574.7,
        atmosphereHeight: 600,
        orbit: {
          a: GIANT_MOON_A,
          e: 0.0288,
          i: 0,
          lan: 0,
          argp: 0,
          meanAnomaly: 0,
          meanMotion: Math.sqrt(MU_GIANT / GIANT_MOON_A ** 3),
        },
      },
    ],
    [
      {
        id: 'belt',
        name: 'Star Belt',
        kind: 'asteroid',
        parentId: 'star',
        inner: 2.1 * AU_KM,
        outer: 3.3 * AU_KM,
        eccentricity: 0.15,
        inclination: 0.17,
        mass: 2.4e21,
        counts: { over1km: 200_000, over10km: 5000, over100km: 30 },
        largestRadius: 470,
        composition: { stony: 0.17, carbonaceous: 0.75, metal: 0.08, icy: 0 },
      },
    ],
  );
}

/** A body's inputs: the body without what `buildBodySystem` derives. */
function inputOf(b: Body): BodyInput {
  const input: Partial<Body> = { ...b };
  delete input.major;
  delete input.soiRadius;
  delete input.childIds;
  return input as BodyInput;
}

/** The airless, quiet base of the hand-made moons' worlds below. */
const AIRLESS_ICE: WorldFacts = {
  surface: 'icy',
  seed: 1,
  temperature: 110,
  atmosphere: { pressure: 0, main: 'none', gases: {}, oxygen: false },
  ice: { polar: false, subsurface: false, global: true },
  ocean: 'none',
  volcanic: false,
  life: 'none',
  field: null,
  onceMolten: null,
  surfaceAge: 0,
  traits: [],
  ongoing: [],
};

/**
 * Hand-made present-day worlds (sprint 16c) with traits, a surface age and processes going on
 * today, and the facts a surface is made from (sprint 16d: seed, water, dried seas, cap edge, dated
 * basins, lava cover), for tests that shouldn't need the generator. Each call gives fresh objects. Put one on a body's `world`; an airless one needs `atmosphereHeight` 0. Test-only.
 */
export function testWorlds() {
  const world = (change: Partial<WorldFacts>): WorldFacts => ({
    ...AIRLESS_ICE,
    ...change,
    atmosphere: { ...AIRLESS_ICE.atmosphere, ...change.atmosphere },
    ice: { ...AIRLESS_ICE.ice, ...change.ice },
  });
  return {
    /** Old, dark, never separated: a Callisto. */
    callisto: world({
      surface: 'cratered-ice',
      temperature: 134,
      surfaceAge: 4.4e9,
      cratering: {
        level: 'saturated',
        density: 0.15,
        basins: 41,
        largestBasin: 1900,
        flooded: 0,
        dated: [
          { diameter: 1900, age: 4.3e9, flooded: false },
          { diameter: 1100, age: 4.1e9, flooded: false },
          { diameter: 850, age: 3.8e9, flooded: false },
        ],
        lavaCover: 0,
      },
      traits: ['unlayered', 'dark-leading'],
    }),
    /** Young ice over an ocean, heated in a chain: a Europa. */
    europa: world({
      surface: 'icy',
      seed: 2,
      temperature: 102,
      ocean: 'under-ice',
      salt: 0.01,
      surfaceAge: 6e7,
      cratering: {
        level: 'light',
        density: 4e-4,
        basins: 0,
        flooded: 0,
        dated: [],
        lavaCover: 0,
      },
      traits: ['resonant', 'tidally-heated', 'layered', 'sulfur-stained'],
    }),
    /** Volcanic and renewed today: an Io (no ice). */
    io: world({
      surface: 'volcanic',
      seed: 3,
      temperature: 130,
      ice: { polar: false, subsurface: false, global: false },
      volcanic: true,
      surfaceAge: 0,
      traits: ['resonant', 'tidally-heated', 'dark-trailing'],
    }),
    /** Hazy, under nitrogen, with methane rising now: a Titan (atmosphere height about 600 km). */
    titan: world({
      surface: 'icy',
      seed: 4,
      temperature: 94,
      atmosphere: {
        pressure: 1.5,
        main: 'nitrogen',
        gases: { nitrogen: 1.425, methane: 0.075 },
        oxygen: false,
      },
      surfaceAge: 4e8,
      cratering: {
        level: 'light',
        density: 2e-3,
        basins: 0,
        flooded: 0,
        dated: [],
        lavaCover: 0,
      },
      traits: ['partly-layered', 'hazy'],
      ongoing: ['methane-outgassing'],
    }),
    /** Ice boiling off a moon too warm for it: lost most of it already. */
    vaporising: world({
      surface: 'cratered',
      seed: 5,
      temperature: 230,
      ice: { polar: false, subsurface: false, global: false },
      surfaceAge: 2.5e9,
      traits: ['extreme-seasons', 'ice-stripped'],
      cratering: {
        level: 'heavy',
        density: 0.06,
        basins: 5,
        largestBasin: 640,
        flooded: 2,
        dated: [
          { diameter: 640, age: 4.2e9, flooded: true },
          { diameter: 520, age: 3.9e9, flooded: false },
          { diameter: 410, age: 3.7e9, flooded: false },
        ],
        lavaCover: 0.35,
      },
      ongoing: ['ice-vaporising', 'water-escaping', 'heavy-bombardment'],
    }),
    /** Seas, land, polar caps and complex life: an Earth. */
    earth: world({
      surface: 'continental',
      seed: 6,
      temperature: 288,
      atmosphere: { pressure: 1, main: 'nitrogen', gases: { nitrogen: 0.78 }, oxygen: true },
      ice: { polar: false, subsurface: false, global: false, capEdge: 72 },
      ocean: 'surface',
      salt: 0.036,
      water: { depth: 2.7, cover: 0.71 },
      volcanic: true,
      life: 'complex',
      field: { strength: 3e-5, tilt: 0.164, longitude: -1.269 },
      onceMolten: { until: 6e7 },
      cratering: {
        level: 'light',
        density: 0,
        basins: 0,
        flooded: 0,
        dated: [],
        lavaCover: 0,
      },
      traits: ['magnetic-field'],
    }),
    /** Cold desert under thin air, its seas long gone, thin ice for caps at its poles: a Mars. */
    mars: world({
      surface: 'desert',
      seed: 7,
      temperature: 210,
      atmosphere: {
        pressure: 0.006,
        main: 'carbon-dioxide',
        gases: { 'carbon-dioxide': 0.0057, nitrogen: 0.00017 },
        oxygen: false,
      },
      ice: { polar: false, subsurface: true, global: false },
      water: { depth: 0.03, cover: 0.008 },
      dried: { cover: 0.3, age: 3.4e9 },
      surfaceAge: 3e9,
      cratering: {
        level: 'heavy',
        density: 0.05,
        basins: 20,
        largestBasin: 2300,
        flooded: 6,
        dated: [
          { diameter: 2300, age: 4.1e9, flooded: false },
          { diameter: 1800, age: 4e9, flooded: true },
          { diameter: 1300, age: 3.9e9, flooded: false },
        ],
        lavaCover: 0.4,
      },
      traits: ['two-faced', 'dead-field', 'once-wet'],
    }),
  };
}
