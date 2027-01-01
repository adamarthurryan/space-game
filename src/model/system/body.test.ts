import { describe, expect, it } from 'vitest';
import { DEG, G, SECONDS_PER_DAY } from '../../foundation/math/units';
import { norm, scale, sub, vec3 } from '../../foundation/math/vec3';
import type { MeanElements, StateVector } from '../../foundation/orbital/elements';
import { addState } from '../../foundation/orbital/frames';
import { hillAtPeriapsis, laplaceSoiRadius } from '../../foundation/orbital/soi';
import {
  ancestors,
  bodyDensity,
  bodyLocalState,
  bodyMass,
  bodyOrder,
  bodyWorldPositionsInto,
  bodyPole,
  bodyStateIn,
  bodyWorldState,
  buildBodySystem,
  changeFrame,
  commonAncestor,
  getBody,
  majorChildren,
  MAJOR_MASS_THRESHOLD_KG,
  MAX_CRATER_RADII,
  rotationAngle,
  soiRadiusOf,
  ONGOING_PROCESSES,
  SURFACE_TYPES,
  validateBodySystem,
  WORLD_TRAITS,
  type BackgroundGroup,
  type Basin,
  type Belt,
  type BodyInput,
  type BodySystem,
  type Cratering,
  type Deposit,
  type Rings,
  type WorldFacts,
} from './body';
import {
  binarySystem,
  COMPANION_A,
  COMPANION_E,
  MU_COMPANION,
  ringedSystem,
  testWorlds,
} from './testSystem';

/** A valid deposit: lean phosphate in the crust. */
function phosphate(changes: Partial<Deposit> = {}): Deposit {
  return {
    material: 'phosphate',
    grade: 'lean',
    concentration: 0.02,
    tonnes: 3e9,
    rarity: 0.5,
    setting: 'crust',
    rule: 'volcanic-phosphate',
    ...changes,
  };
}

const J2000 = 2_451_545;
const MU_STAR = 1.327_124_400_18e11;

/** Mean elements with n from Kepler's third law around a parent of GM `muParent`. */
function orbit(
  muParent: number,
  a: number,
  e: number,
  extra: Partial<MeanElements> = {},
): MeanElements {
  return {
    a,
    e,
    i: 0.02,
    lan: 1.1,
    argp: 2.2,
    meanAnomaly: 0.7,
    meanMotion: Math.sqrt(muParent / a ** 3),
    ...extra,
  };
}

/**
 * A star, two planets, three moons and one minor moon. Europa is listed before Io, so that
 * `childIds` has to be sorted.
 */
function inputs(): BodyInput[] {
  const muTerra = 398_600.4418;
  const muJove = 126_686_534;
  return [
    {
      id: 'star',
      name: 'Star',
      class: 'star',
      parentId: null,
      mu: MU_STAR,
      radius: 695_700,
      atmosphereHeight: 0,
      rotation: {
        pole: { poleRa: 286.13 * DEG, poleDec: 63.87 * DEG },
        w0: 84.176 * DEG,
        wRate: (14.1844 * DEG) / SECONDS_PER_DAY,
      },
    },
    {
      id: 'jove',
      name: 'Jove',
      class: 'planet',
      parentId: 'star',
      mu: muJove,
      radius: 69_911,
      atmosphereHeight: 1000,
      orbit: orbit(MU_STAR, 7.785e8, 0.0489, { i: 1.3 * DEG }),
    },
    {
      id: 'terra',
      name: 'Terra',
      class: 'planet',
      parentId: 'star',
      mu: muTerra,
      radius: 6371,
      atmosphereHeight: 100,
      orbit: orbit(MU_STAR, 1.496e8, 0.0167, { i: 0 }),
      rotation: {
        pole: { poleRa: 0, poleDec: 90 * DEG },
        w0: 190.147 * DEG,
        wRate: (360.985_623_5 * DEG) / SECONDS_PER_DAY,
      },
    },
    {
      id: 'luna',
      name: 'Luna',
      class: 'moon',
      parentId: 'terra',
      mu: 4902.8,
      radius: 1737.4,
      atmosphereHeight: 0,
      orbit: orbit(muTerra, 384_400, 0.0549, {
        i: 5.1 * DEG,
        rates: { lan: -1.07e-8, argp: 2.25e-8 },
      }),
    },
    {
      id: 'europa',
      name: 'Europa',
      class: 'moon',
      parentId: 'jove',
      mu: 3202.7,
      radius: 1560.8,
      atmosphereHeight: 0,
      orbit: orbit(muJove, 671_100, 0.009, { plane: { poleRa: 268 * DEG, poleDec: 64.5 * DEG } }),
    },
    {
      id: 'io',
      name: 'Io',
      class: 'moon',
      parentId: 'jove',
      mu: 5959.9,
      radius: 1821.6,
      atmosphereHeight: 0,
      orbit: orbit(muJove, 421_800, 0.004, { plane: { poleRa: 268 * DEG, poleDec: 64.5 * DEG } }),
    },
    {
      id: 'pebble',
      name: 'Pebble',
      class: 'moon',
      parentId: 'jove',
      mu: 1e-4, // 1.5e15 kg: minor
      radius: 80,
      atmosphereHeight: 0,
      orbit: orbit(muJove, 181_000, 0.003),
    },
  ];
}

function build(): BodySystem {
  return buildBodySystem(J2000, inputs());
}

function withChanges(change: (list: BodyInput[]) => void): BodyInput[] {
  const list = inputs();
  change(list);
  return list;
}

function input(list: BodyInput[], id: string): BodyInput {
  const b = list.find((x) => x.id === id);
  if (!b) throw new Error(id);
  return b;
}

const TIMES = [0, 1e6, -3.3e8, 2.5e9];

describe('build', () => {
  it('orders childIds by semi-major axis', () => {
    const sys = build();
    expect(getBody(sys, 'jove').childIds).toEqual(['pebble', 'io', 'europa']);
    expect(getBody(sys, 'star').childIds).toEqual(['terra', 'jove']);
    expect(getBody(sys, 'luna').childIds).toEqual([]);
  });

  it('derives major from the mass threshold', () => {
    const sys = build();
    expect(MAJOR_MASS_THRESHOLD_KG).toBe(1e19);
    expect(getBody(sys, 'pebble').major).toBe(false);
    for (const id of ['star', 'terra', 'luna', 'jove', 'io', 'europa']) {
      expect(getBody(sys, id).major).toBe(true);
    }
    expect(bodyMass(getBody(sys, 'terra'))).toBeCloseTo(398_600.4418 / G, -15);
  });

  it('gives SOIs to major non-root bodies only', () => {
    const sys = build();
    expect(getBody(sys, 'star').soiRadius).toBeUndefined();
    expect(getBody(sys, 'pebble').soiRadius).toBeUndefined();
    expect(soiRadiusOf(getBody(sys, 'star'))).toBe(Infinity);
    expect(soiRadiusOf(getBody(sys, 'pebble'))).toBe(0);
    expect(soiRadiusOf(getBody(sys, 'terra'))).toBeCloseTo(9.24e5, -4);
    expect(majorChildren(sys, 'jove').map((b) => b.id)).toEqual(['io', 'europa']);
  });

  it('does not share objects with its inputs', () => {
    const list = inputs();
    const sys = buildBodySystem(J2000, list);
    input(list, 'luna').orbit!.a = 1;
    expect(getBody(sys, 'luna').orbit!.a).toBe(384_400);
  });
});

function earthlikeWorld(): WorldFacts {
  return {
    surface: 'continental',
    temperature: 288,
    atmosphere: {
      pressure: 1,
      main: 'nitrogen',
      gases: { nitrogen: 0.78, 'carbon-dioxide': 0.0004, water: 0.01 },
      oxygen: true,
    },
    ice: { polar: true, subsurface: false, global: false },
    ocean: 'surface',
    salt: 0.036,
    volcanic: true,
    life: 'oxygen-making',
    field: { strength: 3e-5, tilt: 0.16, longitude: -1.27 },
    onceMolten: { until: 6e7 },
    seed: 42,
    water: { depth: 2.7, cover: 0.71 },
    surfaceAge: 0,
    traits: ['magnetic-field'],
    ongoing: [],
  };
}

/** The same with no ocean (S16d-11), nor its salt. */
function waterlessWorld(): WorldFacts {
  const w = earthlikeWorld();
  delete w.water;
  delete w.salt;
  w.ocean = 'none';
  return w;
}

/** A world with every trait it may hold together, and every process (sprint 16c). */
function busyWorld(): WorldFacts {
  return {
    ...waterlessWorld(),
    surface: 'cratered-ice',
    ocean: 'under-ice',
    salt: 0.01,
    surfaceAge: 3.2e9,
    traits: WORLD_TRAITS.filter(
      (t) => t !== 'partly-layered' && t !== 'unlayered' && t !== 'dead-field',
    ),
    ongoing: [...ONGOING_PROCESSES],
  };
}

const CRATERS: Cratering = {
  level: 'heavy',
  density: 0.05,
  basins: 3,
  largestBasin: 900,
  flooded: 1,
  dated: [
    { diameter: 900, age: 4.1e9, flooded: true },
    { diameter: 450, age: 3.8e9, flooded: false },
  ],
  lavaCover: 0.2,
};
/** Unflooded dated basins of these widths, km. */
const datedAt = (...widths: number[]): Basin[] =>
  widths.map((diameter) => ({ diameter, age: 4e9, flooded: false }));
const GASEOUS_CRATERED: WorldFacts = {
  ...waterlessWorld(),
  surface: 'gaseous',
  atmosphere: { main: 'hydrogen', gases: {}, oxygen: false },
  ocean: 'none',
  onceMolten: null,
  cratering: CRATERS,
};

/** Terra with `change` made to its world: without its salt if that takes the ocean away. */
function terraWorld(change: Partial<WorldFacts>): BodyInput[] {
  const world: WorldFacts = { ...earthlikeWorld(), ...change };
  if (world.ocean === 'none' && change.salt === undefined) delete world.salt;
  return withChanges((l) => (input(l, 'terra').world = world));
}

describe('validation', () => {
  it('accepts the hand-built system', () => {
    expect(validateBodySystem(build())).toEqual([]);
  });

  it('accepts every hand-made world (sprint 16d)', () => {
    for (const [id, world] of Object.entries(testWorlds())) {
      const inputs = withChanges((l) => {
        const terra = input(l, 'terra');
        terra.world = world;
        terra.atmosphereHeight = world.atmosphere.main === 'none' ? 0 : 100;
      });
      expect(() => buildBodySystem(0, inputs), id).not.toThrow();
    }
  });

  it('accepts the surface facts at their limits, and without the optional ones (sprint 16d)', () => {
    const ice = (capEdge?: number) => ({
      polar: false,
      subsurface: false,
      global: false,
      ...(capEdge === undefined ? {} : { capEdge }),
    });
    const frozen = { surface: 'cratered-ice', ocean: 'none' } as const;
    const full = MAX_CRATER_RADII * 6371;
    const accepted: Partial<WorldFacts>[] = [
      { seed: 0 },
      { seed: 2 ** 32 - 1 },
      { water: { depth: 1e-6, cover: 1 } },
      { surface: 'arid', ocean: 'small-seas', water: { depth: 0.01, cover: 0.003 } },
      { ...frozen, ice: { ...ice(), global: true }, water: { depth: 0.2, cover: 0.05 } },
      // Ice too thin to be global, on cold ground.
      {
        surface: 'desert',
        ocean: 'none',
        temperature: 273.5,
        water: { depth: 0.02, cover: 0.005 },
      },
      // Polar caps go with seas, whatever `polar` says (S16d-12).
      { ice: ice(0) },
      { ice: { ...ice(90), polar: true } },
      { ice: ice() },
      { dried: { cover: 1, age: 0 } },
      { cratering: { ...CRATERS, dated: [], lavaCover: 0 } },
      { cratering: { ...CRATERS, dated: datedAt(900, 900, 300), lavaCover: 1 } },
      { cratering: { ...CRATERS, largestBasin: full, dated: datedAt(full) } },
    ];
    for (const change of accepted) {
      expect(() => buildBodySystem(0, terraWorld(change)), JSON.stringify(change)).not.toThrow();
    }
    // Global ice doesn't call for `water`: only a rocky world's frozen sea has it (S16d-11).
    const icy = terraWorld({ ...frozen, ice: ice() });
    delete input(icy, 'terra').world!.water;
    expect(() => buildBodySystem(0, icy)).not.toThrow();
  });

  const cases: [string, () => BodyInput[], RegExp][] = [
    [
      'two roots',
      () =>
        withChanges((l) => {
          const terra = input(l, 'terra');
          terra.parentId = null;
          delete terra.orbit;
          terra.class = 'star';
        }),
      /exactly one root/,
    ],
    [
      'a missing parent',
      () => withChanges((l) => (input(l, 'luna').parentId = 'nowhere')),
      /parent nowhere does not exist/,
    ],
    ['e ≥ 1', () => withChanges((l) => (input(l, 'io').orbit!.e = 1)), /io: e must be in \[0, 1\)/],
    [
      'an apoapsis outside the parent’s SOI',
      () => withChanges((l) => (input(l, 'luna').orbit!.a = 2e6)),
      /luna: apoapsis .* outside the SOI of terra/,
    ],
    [
      'a periapsis inside the parent',
      () => withChanges((l) => (input(l, 'pebble').orbit!.a = 70_000)),
      /pebble: periapsis .* inside jove/,
    ],
    [
      'an SOI smaller than the body (a unit mistake)',
      () => withChanges((l) => (input(l, 'luna').radius = 1_737_400)), // metres, not km
      /luna: SOI radius/,
    ],
    [
      'star info on a planet',
      () =>
        withChanges(
          (l) => (input(l, 'terra').star = { type: 'G', luminosity: 1, temperature: 5772 }),
        ),
      /terra: has star info but is a planet/,
    ],
    [
      'a bad star type, luminosity or temperature',
      () =>
        withChanges(
          (l) =>
            (input(l, 'star').star = {
              type: 'O' as 'G',
              luminosity: 0,
              temperature: NaN,
            }),
        ),
      /unknown star type O[\s\S]*luminosity must be positive[\s\S]*temperature must be positive/,
    ],
    [
      'a world with a bad temperature or pressure',
      () =>
        withChanges((l) => {
          const w = earthlikeWorld();
          w.temperature = 0;
          w.atmosphere.pressure = -1;
          input(l, 'terra').world = w;
        }),
      /terra: world temperature must be positive[\s\S]*terra: surface pressure must be ≥ 0/,
    ],
    [
      'a world with an infinite temperature',
      () =>
        withChanges(
          (l) => (input(l, 'terra').world = { ...earthlikeWorld(), temperature: Infinity }),
        ),
      /terra: world temperature must be positive and finite/,
    ],
    [
      'an airless world with an atmosphere height',
      () =>
        withChanges((l) => {
          const w = earthlikeWorld();
          w.atmosphere = { pressure: 0, main: 'none', gases: {}, oxygen: false };
          input(l, 'terra').world = w; // Terra's atmosphereHeight is 100 km
        }),
      /terra: has no air but an atmosphereHeight of 100 km/,
    ],
    [
      'a world with an unknown, negative or missing gas (step 8b)',
      () =>
        withChanges((l) => {
          const w = earthlikeWorld();
          w.atmosphere.gases = { nitrogen: 0.78, oxygen: 0.21, water: -1 } as never;
          input(l, 'terra').world = w;
        }),
      /terra: unknown gas oxygen[\s\S]*terra: gas water must be ≥ 0/,
    ],
    [
      'gases past the pressure, or a main gas that is not the largest',
      () =>
        withChanges((l) => {
          const w = earthlikeWorld();
          w.atmosphere.gases = { nitrogen: 0.5, 'carbon-dioxide': 0.6 };
          input(l, 'terra').world = w;
        }),
      /terra: gases add up to 1.1 bar, past the pressure 1[\s\S]*terra: main gas nitrogen isn't the largest/,
    ],
    [
      'gases with no air, or on a giant',
      () =>
        withChanges((l) => {
          const w = earthlikeWorld();
          w.atmosphere = { pressure: 0, main: 'none', gases: { nitrogen: 0 }, oxygen: false };
          input(l, 'terra').world = w;
          const g = earthlikeWorld();
          g.atmosphere = { main: 'hydrogen', gases: { hydrogen: 1 }, oxygen: false };
          input(l, 'jove').world = g;
        }),
      /jove: lists gases with no surface[\s\S]*terra: lists gases with no air/,
    ],
    [
      'a negative or infinite surface age (S16c-18)',
      () => terraWorld({ surfaceAge: -1 }),
      /terra: surface age must be ≥ 0 and finite, got -1/,
    ],
    [
      'an undefined surface age',
      () => terraWorld({ surfaceAge: undefined as unknown as number }),
      /terra: surface age must be ≥ 0/,
    ],
    [
      'an ocean its surface can’t have (step 16b of sprint 16c)',
      () => terraWorld({ surface: 'desert' }),
      /terra: a surface that is desert with an ocean that is surface/,
    ],
    [
      'small seas on a world covered by its ocean',
      () => terraWorld({ surface: 'icy', ocean: 'small-seas' }),
      /terra: small seas where the surface is icy/,
    ],
    [
      'an arid world with no small seas (step 16d of sprint 16c)',
      () => terraWorld({ surface: 'arid', ocean: 'none' }),
      /terra: an arid surface with an ocean that is none/,
    ],
    [
      'an unknown ocean',
      () => terraWorld({ ocean: 'lake' as 'surface' }),
      /terra: unknown ocean lake/,
    ],
    [
      'an unknown stage of life (S16c-34)',
      () => terraWorld({ life: 'intelligent' as 'complex' }),
      /terra: unknown life intelligent/,
    ],
    [
      'an unknown trait or process (S16c-19)',
      () =>
        terraWorld({
          traits: ['glowing' as 'hazy'],
          ongoing: ['erupting' as 'snowball'],
        }),
      /terra: unknown trait glowing[\s\S]*terra: unknown process erupting/,
    ],
    [
      'a repeated trait or process',
      () => terraWorld({ traits: ['hazy', 'hazy'], ongoing: ['snowball', 'snowball'] }),
      /terra: repeated trait hazy[\s\S]*terra: repeated process snowball/,
    ],
    [
      'an unknown cratering level, or a density that is not one (S16c-37)',
      () => terraWorld({ cratering: { ...CRATERS, level: 'pitted' as 'light', density: -1 } }),
      /terra: unknown cratering pitted[\s\S]*terra: crater density must be ≥ 0 and finite, got -1/,
    ],
    [
      'basins that are not whole, or more of them flooded than there are',
      () => terraWorld({ cratering: { ...CRATERS, basins: 1.5, flooded: 3 } }),
      /terra: basins must be a whole number ≥ 0, got 1.5[\s\S]*terra: flooded basins must be/,
    ],
    [
      'basins without a largest, or a largest without basins',
      () => {
        const c: Cratering = { ...CRATERS };
        delete c.largestBasin;
        return terraWorld({ cratering: c });
      },
      /terra: 3 basins but the largest is undefined km/,
    ],
    [
      'a largest basin without basins',
      () => terraWorld({ cratering: { ...CRATERS, basins: 0, flooded: 0 } }),
      /terra: 0 basins but the largest is 900 km/,
    ],
    [
      'craters on a gas giant',
      () => withChanges((l) => (input(l, 'jove').world = GASEOUS_CRATERED)),
      /jove: has craters but no surface/,
    ],
    [
      'a surface seed that is not a whole number (S16d-10)',
      () => terraWorld({ seed: 0.5 }),
      /terra: surface seed must be a whole number in \[0, 2³²\), got 0.5/,
    ],
    ['a surface seed below 0', () => terraWorld({ seed: -1 }), /terra: surface seed .* got -1/],
    [
      'a surface seed past 32 bits',
      () => terraWorld({ seed: 2 ** 32 }),
      /terra: surface seed .* got 4294967296/,
    ],
    [
      'a surface seed that is missing',
      () => terraWorld({ seed: undefined as unknown as number }),
      /terra: surface seed .* got undefined/,
    ],
    [
      'an ocean without its water (S16d-11)',
      () => {
        const l = terraWorld({});
        delete input(l, 'terra').world!.water;
        return l;
      },
      /terra: an ocean that is surface but no water/,
    ],
    [
      'small seas without their water',
      () => {
        const l = terraWorld({ surface: 'arid', ocean: 'small-seas' });
        delete input(l, 'terra').world!.water;
        return l;
      },
      /terra: an ocean that is small-seas but no water/,
    ],
    [
      'water on a surface with neither seas nor ice, being too warm',
      () => terraWorld({ surface: 'desert', ocean: 'none', temperature: 373.15 }),
      /terra: water on a surface with an ocean that is none, no global ice and no ground cold/,
    ],
    [
      'water on a cold world with no surface',
      () => terraWorld({ surface: 'gaseous', ocean: 'none', temperature: 100 }),
      /terra: water on a surface with an ocean that is none, no global ice and no ground cold/,
    ],
    [
      'water of no depth, or over no share of the surface',
      () => terraWorld({ water: { depth: 0, cover: 0 } }),
      /terra: water depth must be positive and finite, got 0[\s\S]*terra: water cover .* got 0/,
    ],
    [
      'water of endless depth over more than the surface',
      () => terraWorld({ water: { depth: Infinity, cover: 1.1 } }),
      /terra: water depth .* got Infinity[\s\S]*terra: water cover .* got 1.1/,
    ],
    [
      'a polar cap’s edge without seas (S16d-12)',
      () =>
        terraWorld({
          surface: 'desert',
          ocean: 'none',
          temperature: 250,
          water: { depth: 0.02, cover: 0.005 },
          ice: { polar: true, subsurface: false, global: false, capEdge: 70 },
        }),
      /terra: a polar cap's edge without seas/,
    ],
    ...[-1, 91, NaN].map((capEdge): [string, () => BodyInput[], RegExp] => [
      `a polar cap’s edge at ${capEdge}°`,
      () => terraWorld({ ice: { polar: false, subsurface: false, global: false, capEdge } }),
      /terra: a polar cap's edge must be 0 to 90°/,
    ]),
    [
      'dried seas over no share of the surface, or of no real age (S16d-13)',
      () => terraWorld({ dried: { cover: 0, age: -1 } }),
      /terra: dried seas' cover .* got 0[\s\S]*terra: dried seas' age .* got -1/,
    ],
    [
      'dried seas on a gas giant',
      () =>
        withChanges(
          (l) =>
            (input(l, 'jove').world = { ...GASEOUS_CRATERED, dried: { cover: 0.5, age: 1e9 } }),
        ),
      /jove: has dried seas but no surface/,
    ],
    ...[-0.1, 1.1, NaN].map((lavaCover): [string, () => BodyInput[], RegExp] => [
      `a lava cover of ${lavaCover} (S16d-15)`,
      () => terraWorld({ cratering: { ...CRATERS, lavaCover } }),
      /terra: lava cover must be 0 to 1/,
    ]),
    [
      'dated basins that are missing (S16d-14)',
      () => terraWorld({ cratering: { ...CRATERS, dated: undefined as unknown as [] } }),
      /terra: dated basins missing/,
    ],
    [
      'more than three dated basins',
      () =>
        terraWorld({ cratering: { ...CRATERS, basins: 9, dated: datedAt(900, 800, 700, 600) } }),
      /terra: 4 dated basins, of 9, and at most 3/,
    ],
    [
      'more dated basins than basins',
      () => terraWorld({ cratering: { ...CRATERS, basins: 1, dated: datedAt(900, 800) } }),
      /terra: 2 dated basins, of 1/,
    ],
    [
      'dated basins that grow',
      () => terraWorld({ cratering: { ...CRATERS, dated: datedAt(500, 600) } }),
      /terra: dated basin 1: wider than the one before it/,
    ],
    [
      'a dated basin wider than the largest',
      () => terraWorld({ cratering: { ...CRATERS, dated: datedAt(901) } }),
      /terra: dated basin 0: wider than the largest basin/,
    ],
    [
      'a dated basin under 300 km',
      () => terraWorld({ cratering: { ...CRATERS, dated: datedAt(299) } }),
      /terra: dated basin 0: must be 300 km to 1.9 radii across, got 299 km/,
    ],
    [
      'a dated basin over 1.9 radii',
      () => terraWorld({ cratering: { ...CRATERS, largestBasin: 12_200, dated: datedAt(12_200) } }),
      /terra: dated basin 0: must be 300 km to 1.9 radii across, got 12200 km/,
    ],
    [
      'more dated basins flooded than there are flooded basins',
      () => terraWorld({ cratering: { ...CRATERS, flooded: 0 } }),
      /terra: 1 dated basins flooded, of 0 in all/,
    ],
    [
      'a dated basin of no real age',
      () =>
        terraWorld({
          cratering: { ...CRATERS, dated: [{ diameter: 900, age: Infinity, flooded: false }] },
        }),
      /terra: dated basin 0: age must be ≥ 0 and finite, got Infinity/,
    ],
    // The three facts of sprint 16e (S16e-8).
    [
      'a salt that is no number',
      () => terraWorld({ salt: NaN }),
      /terra: salt must be in \[0, 0.36\]/,
    ],
    [
      'salt without an ocean',
      () => terraWorld({ surface: 'desert', ocean: 'none', salt: 0.03 }),
      /terra: an ocean that is none with a salt of 0.03/,
    ],
    ['more salt than water can hold', () => terraWorld({ salt: 0.4 }), /salt must be .* got 0.4/],
    [
      'a field on a world whose traits have none',
      () => terraWorld({ traits: [] }),
      /terra: a field, but no dynamo/,
    ],
    ['no field where its traits have one', () => terraWorld({ field: null }), /no field, but a/],
    [
      'a field of no strength, its pole out of range',
      () => terraWorld({ field: { strength: 0, tilt: 4, longitude: 0 } }),
      /field strength must be positive[\s\S]*a magnetic pole out of range/,
    ],
    [
      'a melt with no end',
      () => terraWorld({ onceMolten: { until: Infinity } }),
      /molten until must be positive and finite/,
    ],
    [
      'melted ground under hydrogen',
      () =>
        withChanges(
          (l) => (input(l, 'terra').world = { ...GASEOUS_CRATERED, onceMolten: { until: 1e7 } }),
        ),
      /terra: once molten, but has no known ground/,
    ],
    [
      'traits out of their list order',
      () => terraWorld({ traits: ['hazy', 'resonant'] }),
      /terra: trait resonant out of order/,
    ],
    [
      'missing lists',
      () =>
        terraWorld({
          traits: undefined as unknown as [],
          ongoing: undefined as unknown as [],
        }),
      /terra: trait list missing[\s\S]*terra: process list missing/,
    ],
    [
      'layered with unlayered (S16c-13)',
      () => terraWorld({ traits: ['layered', 'unlayered'] }),
      /terra: traits layered and unlayered exclude each other/,
    ],
    [
      'layered with partly layered',
      () => terraWorld({ traits: ['layered', 'partly-layered'] }),
      /terra: traits layered and partly-layered exclude each other/,
    ],
    [
      'a magnetic field with a dead one (S16c-27)',
      () => terraWorld({ traits: ['magnetic-field', 'dead-field'] }),
      /terra: traits magnetic-field and dead-field exclude each other/,
    ],
    [
      'a deposit of an unknown material',
      () =>
        withChanges(
          (l) => (input(l, 'terra').deposits = [phosphate({ material: 'gold' as 'phosphate' })]),
        ),
      /terra: deposit 0: unknown material gold/,
    ],
    [
      'a grade the material lacks (S16-12)',
      () =>
        withChanges((l) => {
          input(l, 'terra').deposits = [
            phosphate({ grade: 'bulk' }),
            phosphate({ material: 'salts', grade: 'rich' }),
          ];
        }),
      /terra: deposit 0: phosphate has no bulk grade[\s\S]*deposit 1: salts has no rich grade/,
    ],
    [
      'a concentration outside (0, 1]',
      () =>
        withChanges((l) => {
          input(l, 'terra').deposits = [
            phosphate({ concentration: 0 }),
            phosphate({ concentration: 1.5 }),
            phosphate({ concentration: NaN }),
          ];
        }),
      /deposit 0: concentration must be in \(0, 1\][\s\S]*deposit 1: concentration[\s\S]*deposit 2: concentration/,
    ],
    [
      'a tonnage that is not positive and finite',
      () =>
        withChanges((l) => {
          input(l, 'luna').deposits = [phosphate({ tonnes: 0 }), phosphate({ tonnes: Infinity })];
        }),
      /luna: deposit 0: tonnes must be positive[\s\S]*luna: deposit 1: tonnes must be positive/,
    ],
    [
      'a rarity outside (0, 1]',
      () =>
        withChanges((l) => {
          input(l, 'luna').deposits = [0, 1.1, NaN].map((rarity) => phosphate({ rarity }));
        }),
      /deposit 0: rarity must be in \(0, 1\][\s\S]*deposit 1: rarity[\s\S]*deposit 2: rarity/,
    ],
    [
      'an unknown setting or no rule',
      () =>
        withChanges((l) => {
          input(l, 'terra').deposits = [phosphate({ setting: 'mantle' as 'crust', rule: '' })];
        }),
      /unknown setting mantle[\s\S]*has no rule/,
    ],
  ];
  for (const [name, make, pattern] of cases) {
    it(`rejects ${name}`, () => {
      expect(() => buildBodySystem(J2000, make())).toThrow(pattern);
    });
  }

  it('accepts a world, and keeps it', () => {
    const list = withChanges((l) => {
      input(l, 'terra').world = earthlikeWorld();
      const airless = waterlessWorld();
      airless.surface = 'cratered';
      airless.ocean = 'none';
      airless.atmosphere = { pressure: 0, main: 'none', gases: {}, oxygen: false };
      input(l, 'luna').world = airless;
      // A giant has no surface pressure.
      input(l, 'jove').world = {
        ...waterlessWorld(),
        surface: 'gaseous',
        ocean: 'none',
        onceMolten: null,
        atmosphere: { main: 'hydrogen', gases: {}, oxygen: false },
      };
    });
    const sys = buildBodySystem(J2000, list);
    expect(sys.bodies['terra']!.world).toEqual(earthlikeWorld());
    expect(sys.bodies['jove']!.world?.atmosphere.pressure).toBeUndefined();
    expect(JSON.parse(JSON.stringify(sys))).toEqual(sys);
  });

  it('accepts traits, a surface age and processes, through a JSON round trip (sprint 16c)', () => {
    const list = withChanges((l) => {
      input(l, 'terra').world = busyWorld();
      input(l, 'luna').world = {
        ...waterlessWorld(),
        surface: 'icy',
        ocean: 'none',
        atmosphere: { pressure: 0, main: 'none', gases: {}, oxygen: false },
        surfaceAge: 4.5e9,
        traits: ['unlayered', 'dead-field'],
        field: null,
        ongoing: [],
      };
    });
    const sys = buildBodySystem(J2000, list);
    expect(sys.bodies['terra']!.world).toEqual(busyWorld());
    const back = JSON.parse(JSON.stringify(sys)) as typeof sys;
    expect(back).toEqual(sys);
    expect(validateBodySystem(back)).toEqual([]);
  });

  it('lists each trait and process once, and cratered ice among the surfaces', () => {
    expect(new Set(WORLD_TRAITS).size).toBe(WORLD_TRAITS.length);
    expect(new Set(ONGOING_PROCESSES).size).toBe(ONGOING_PROCESSES.length);
    expect(SURFACE_TYPES).toContain('cratered-ice');
  });

  it('accepts deposits, and keeps them (S16-9)', () => {
    const deposits: Deposit[] = [
      { ...phosphate(), material: 'water-ice', grade: 'bulk', concentration: 1, setting: 'polar' },
      phosphate({ grade: 'rich', concentration: 0.1, setting: 'basin', rule: 'life-phosphate' }),
      phosphate(),
    ];
    const list = withChanges((l) => {
      input(l, 'terra').deposits = deposits;
      input(l, 'pebble').deposits = [];
    });
    const sys = buildBodySystem(J2000, list);
    expect(sys.bodies['terra']!.deposits).toEqual(deposits);
    expect(sys.bodies['terra']!.deposits).not.toBe(deposits);
    expect(sys.bodies['pebble']!.deposits).toEqual([]);
    expect(sys.bodies['luna']!.deposits).toBeUndefined();
    expect(JSON.parse(JSON.stringify(sys))).toEqual(sys);
  });

  it('accepts star info on the star', () => {
    const list = withChanges(
      (l) => (input(l, 'star').star = { type: 'K', luminosity: 0.3, temperature: 4500 }),
    );
    expect(buildBodySystem(J2000, list).bodies['star']!.star?.type).toBe('K');
  });

  it('rejects a cycle', () => {
    const sys = build();
    getBody(sys, 'jove').parentId = 'io';
    expect(validateBodySystem(sys).join('\n')).toMatch(/cycle/);
  });

  it('rejects a key that does not match the ID', () => {
    const sys = build();
    sys.bodies['moon'] = getBody(sys, 'luna');
    delete sys.bodies['luna'];
    expect(validateBodySystem(sys).join('\n')).toMatch(/key moon holds body luna/);
  });

  it('rejects childIds that do not match the parent links', () => {
    const sys = build();
    getBody(sys, 'jove').childIds.pop();
    expect(validateBodySystem(sys).join('\n')).toMatch(/jove: childIds/);
  });

  it('lists every error when building', () => {
    const list = withChanges((l) => {
      input(l, 'io').orbit!.e = 1.5;
      input(l, 'luna').parentId = 'nowhere';
    });
    expect(() => buildBodySystem(J2000, list)).toThrow(/io: e must be/);
    expect(() => buildBodySystem(J2000, list)).toThrow(/luna: parent nowhere/);
  });
});

describe('tree', () => {
  it('ancestors and commonAncestor', () => {
    const sys = build();
    expect(ancestors(sys, 'io')).toEqual(['jove', 'star']);
    expect(ancestors(sys, 'star')).toEqual([]);
    expect(commonAncestor(sys, 'io', 'europa')).toBe('jove'); // siblings
    expect(commonAncestor(sys, 'io', 'jove')).toBe('jove'); // ancestor
    expect(commonAncestor(sys, 'jove', 'io')).toBe('jove');
    expect(commonAncestor(sys, 'luna', 'luna')).toBe('luna'); // self
    expect(commonAncestor(sys, 'luna', 'io')).toBe('star'); // across the tree
  });
});

describe('states', () => {
  it('the root is at rest at the origin', () => {
    const s = bodyWorldState(build(), 'star', 1e7);
    expect(s).toEqual({ r: vec3(0, 0, 0), v: vec3(0, 0, 0) });
  });

  it('sums up the tree exactly', () => {
    const sys = build();
    for (const t of TIMES) {
      expect(bodyWorldState(sys, 'luna', t)).toEqual(
        addState(bodyLocalState(sys, 'luna', t), bodyWorldState(sys, 'terra', t)),
      );
      expect(bodyWorldState(sys, 'terra', t)).toEqual(bodyLocalState(sys, 'terra', t));
    }
  });

  it('goes through the common ancestor, bitwise (S1-11)', () => {
    const sys = build();
    for (const t of TIMES) {
      const luna = bodyLocalState(sys, 'luna', t);
      expect(bodyStateIn(sys, 'luna', 'terra', t)).toEqual(luna);
      const io = bodyLocalState(sys, 'io', t);
      const europa = bodyLocalState(sys, 'europa', t);
      expect(bodyStateIn(sys, 'io', 'europa', t)).toEqual({
        r: sub(io.r, europa.r),
        v: sub(io.v, europa.v),
      });
    }
  });

  it('changeFrame from a moon to the root and back returns the state', () => {
    const sys = build();
    const s: StateVector = { r: vec3(1800, -20, 5), v: vec3(0.01, 1.6, 0.2) };
    for (const t of TIMES) {
      const out = changeFrame(sys, s, 'luna', 'star', t);
      const back = changeFrame(sys, out, 'star', 'luna', t);
      expect(norm(sub(back.r, s.r))).toBeLessThan(1e-6);
      expect(norm(sub(back.v, s.v))).toBeLessThan(1e-12);
    }
  });

  it('changeFrame between siblings equals the explicit sum', () => {
    const sys = build();
    const s: StateVector = { r: vec3(2000, 300, -100), v: vec3(0.2, 1.8, 0) };
    const t = 4.2e7;
    const viaJove = addState(s, bodyLocalState(sys, 'io', t));
    const europa = bodyLocalState(sys, 'europa', t);
    const expected = { r: sub(viaJove.r, europa.r), v: sub(viaJove.v, europa.v) };
    const actual = changeFrame(sys, s, 'io', 'europa', t);
    expect(norm(sub(actual.r, expected.r))).toBeLessThan(1e-9);
    expect(norm(sub(actual.v, expected.v))).toBeLessThan(1e-14);
  });

  it('each world velocity matches the central difference of the world position', () => {
    const sys = build();
    for (const id of Object.keys(sys.bodies)) {
      if (id === 'star') continue;
      for (const t of TIMES) {
        const ahead = bodyWorldState(sys, id, t + 1).r;
        const behind = bodyWorldState(sys, id, t - 1).r;
        const numeric = scale(sub(ahead, behind), 0.5);
        const v = bodyWorldState(sys, id, t).v;
        expect(norm(sub(v, numeric)) / norm(v)).toBeLessThan(1e-6);
      }
    }
  });
});

describe('plain data', () => {
  it('survives a JSON round trip, with identical positions', () => {
    const sys = build();
    const copy = JSON.parse(JSON.stringify(sys)) as BodySystem;
    expect(copy).toEqual(sys);
    for (const id of Object.keys(sys.bodies)) {
      expect(bodyWorldState(copy, id, 1.23e8)).toEqual(bodyWorldState(sys, id, 1.23e8));
    }
  });
});

describe('per-frame positions', () => {
  it('bodyOrder lists every body once, parents before children, children by a', () => {
    const sys = build();
    const order = bodyOrder(sys);
    expect([...order].sort()).toEqual(Object.keys(sys.bodies).sort());
    order.forEach((id, i) => {
      const parentId = getBody(sys, id).parentId;
      if (parentId !== null) expect(order.indexOf(parentId)).toBeLessThan(i);
    });
    expect(order).toEqual(['star', 'terra', 'luna', 'jove', 'pebble', 'io', 'europa']);
  });

  it('bodyWorldPositionsInto matches bodyWorldState at 10 times', () => {
    const sys = build();
    const order = bodyOrder(sys);
    const out = new Float64Array(3 * order.length);
    for (let k = 0; k < 10; k++) {
      const t = -5e9 + k * 1.1e9;
      bodyWorldPositionsInto(sys, order, t, out);
      order.forEach((id, i) => {
        const r = bodyWorldState(sys, id, t).r;
        expect(norm(sub(vec3(out[3 * i]!, out[3 * i + 1]!, out[3 * i + 2]!), r))).toBeLessThan(
          1e-6,
        );
      });
    }
  });

  it('bodyWorldPositionsInto rejects an order with a child before its parent', () => {
    const sys = build();
    const order = [...bodyOrder(sys)].reverse();
    expect(() => bodyWorldPositionsInto(sys, order, 0, new Float64Array(3 * order.length))).toThrow(
      /must come before/,
    );
  });
});

describe('rotation', () => {
  it('rotationAngle is w0 at t = 0, advances by wRate·t and is wrapped', () => {
    const terra = getBody(build(), 'terra');
    const rot = terra.rotation!;
    expect(rotationAngle(terra, 0)).toBeCloseTo(rot.w0, 15);
    const t = 12_345;
    expect(rotationAngle(terra, t)).toBeCloseTo(rot.w0 + rot.wRate * t, 12);
    for (const tt of [1e9, -1e9]) {
      const w = rotationAngle(terra, tt)!;
      expect(w).toBeGreaterThanOrEqual(0);
      expect(w).toBeLessThan(2 * Math.PI);
      expect(Math.cos(w - (rot.w0 + rot.wRate * tt))).toBeCloseTo(1, 6);
    }
  });

  it('is undefined without rotation data', () => {
    const jove = getBody(build(), 'jove');
    expect(rotationAngle(jove, 0)).toBeUndefined();
    expect(bodyPole(jove)).toBeUndefined();
  });

  it('bodyPole is a unit vector', () => {
    const sys = build();
    for (const id of ['star', 'terra']) {
      expect(norm(bodyPole(getBody(sys, id))!)).toBeCloseTo(1, 15);
    }
    // A pole at the ICRF pole is the obliquity from the ecliptic pole.
    const pole = bodyPole(getBody(sys, 'terra'))!;
    expect(Math.acos(pole.z) / DEG).toBeCloseTo(23.4393, 4);
  });
});

describe('bodyDensity', () => {
  it('is mass over volume, in kg/m³', () => {
    // 5.9722e24 kg in a sphere of 6371 km: Earth's 5 513 kg/m³.
    const earth = { ...getBody(build(), 'terra'), mu: G * 5.9722e24, radius: 6371 };
    expect(bodyDensity(earth)).toBeCloseTo(5513, -1);
  });
});

// ---- Sprint 16b: non-root stars, rings, belts and a star's phase -----------------------------

const AU = 149_597_870.7;

/** Jove's rings: faint dust inside Io's orbit. */
function faintRings(changes: Partial<Rings> = {}): Rings {
  return {
    inner: 92_000,
    outer: 226_000,
    kind: 'faint',
    composition: 'dust',
    mass: 1e13,
    opticalDepth: 1e-6,
    ...changes,
  };
}

/** An asteroid belt round the star. */
function belt(changes: Partial<Belt> = {}): Belt {
  return {
    id: 'belt',
    name: 'Star Belt',
    kind: 'asteroid',
    parentId: 'star',
    inner: 2.1 * AU,
    outer: 3.3 * AU,
    eccentricity: 0.15,
    inclination: 0.17,
    mass: 2.4e21,
    counts: { over1km: 200_000, over10km: 5000, over100km: 30 },
    largestRadius: 470,
    composition: { stony: 0.17, carbonaceous: 0.75, metal: 0.08, icy: 0 },
    ...changes,
  };
}

/** A companion star of mass ratio `ratio` to the root, at `a` km and eccentricity `e`. */
function companion(a: number, e: number, ratio = 1): BodyInput {
  const mu = ratio * MU_STAR;
  return {
    id: 'companion',
    name: 'Star B',
    class: 'star',
    parentId: 'star',
    mu,
    radius: 695_700,
    atmosphereHeight: 0,
    star: { type: 'G', luminosity: 1, temperature: 5772 },
    orbit: orbit(MU_STAR + mu, a, e),
  };
}

describe('non-root stars (S16b-1)', () => {
  it('caps a companion star’s SOI at its Hill radius at periapsis: equal masses at 300 AU', () => {
    const a = 300 * AU;
    const sys = buildBodySystem(J2000, [...inputs(), companion(a, 0)]);
    const soi = sys.bodies['companion']!.soiRadius!;
    expect(laplaceSoiRadius(a, MU_STAR, MU_STAR)).toBe(a);
    expect(soi).toBe(hillAtPeriapsis(a, 0, MU_STAR, MU_STAR));
    expect(soi / a).toBeCloseTo(0.693, 3);
  });

  it('takes the smaller of the two: Laplace for a light star, the Hill cap for an eccentric one', () => {
    const light = buildBodySystem(J2000, [...inputs(), companion(300 * AU, 0, 1e-4)]);
    const lightSoi = light.bodies['companion']!.soiRadius!;
    expect(lightSoi).toBe(laplaceSoiRadius(300 * AU, 1e-4 * MU_STAR, MU_STAR));
    expect(lightSoi).toBeLessThan(hillAtPeriapsis(300 * AU, 0, 1e-4 * MU_STAR, MU_STAR));

    const eccentric = buildBodySystem(J2000, [...inputs(), companion(300 * AU, 0.6, 0.3)]);
    const mu = 0.3 * MU_STAR;
    expect(eccentric.bodies['companion']!.soiRadius).toBe(
      Math.min(
        laplaceSoiRadius(300 * AU, mu, MU_STAR),
        hillAtPeriapsis(300 * AU, 0.6, mu, MU_STAR),
      ),
    );
    expect(eccentric.bodies['companion']!.soiRadius).toBeLessThan(
      laplaceSoiRadius(300 * AU, mu, MU_STAR),
    );
  });

  it('leaves every other body with exactly its Laplace SOI', () => {
    const plain = build();
    const binary = buildBodySystem(J2000, [...inputs(), companion(300 * AU, 0.3)]);
    for (const [id, b] of Object.entries(plain.bodies)) {
      expect(binary.bodies[id]!.soiRadius).toBe(b.soiRadius);
      const parent = b.parentId === null ? undefined : plain.bodies[b.parentId];
      if (b.major && b.orbit && parent) {
        expect(b.soiRadius).toBe(laplaceSoiRadius(b.orbit.a, b.mu, parent.mu));
      }
    }
  });

  it('rejects a star orbiting a planet, and a non-root star without star info', () => {
    const onPlanet = { ...companion(5e6, 0, 1e-6), parentId: 'jove' };
    onPlanet.orbit = orbit(126_686_534, 5e6, 0);
    expect(() => buildBodySystem(J2000, [...inputs(), onPlanet])).toThrow(
      /companion: a star must orbit the root star, not jove/,
    );
    const bare = companion(300 * AU, 0);
    delete bare.star;
    expect(() => buildBodySystem(J2000, [...inputs(), bare])).toThrow(
      /companion: a non-root star has no star info/,
    );
  });

  it('accepts a known phase and rejects an unknown one', () => {
    const giant = withChanges(
      (l) =>
        (input(l, 'star').star = {
          type: 'G',
          luminosity: 40,
          temperature: 4700,
          phase: 'red-giant',
        }),
    );
    expect(buildBodySystem(J2000, giant).bodies['star']!.star?.phase).toBe('red-giant');
    const bad = withChanges(
      (l) =>
        (input(l, 'star').star = {
          type: 'G',
          luminosity: 1,
          temperature: 5772,
          phase: 'white-dwarf' as 'subgiant',
        }),
    );
    expect(() => buildBodySystem(J2000, bad)).toThrow(/star: unknown star phase white-dwarf/);
  });
});

describe('rings (S16b-20)', () => {
  it('accepts rings on a planet inside its major moons, and keeps them', () => {
    const sys = buildBodySystem(
      J2000,
      withChanges((l) => (input(l, 'jove').rings = faintRings())),
    );
    expect(sys.bodies['jove']!.rings).toEqual(faintRings());
  });

  it('ignores minor moons inside the rings', () => {
    // Pebble (minor) circles at 181 000 km, inside the rings' outer edge.
    expect(() =>
      buildBodySystem(
        J2000,
        withChanges((l) => (input(l, 'jove').rings = faintRings())),
      ),
    ).not.toThrow();
  });

  const cases: [string, (l: BodyInput[]) => void, RegExp][] = [
    [
      'rings on a moon',
      (l) => (input(l, 'io').rings = faintRings({ inner: 2000, outer: 3000 })),
      /io: only a planet has rings, not a moon/,
    ],
    [
      'rings inside the radius',
      (l) => (input(l, 'jove').rings = faintRings({ inner: 60_000 })),
      /jove: rings' inner edge 60000 km must be above its radius/,
    ],
    [
      'an outer edge inside the inner',
      (l) => (input(l, 'jove').rings = faintRings({ outer: 90_000 })),
      /must be beyond the inner/,
    ],
    [
      'rings reaching a major moon',
      (l) => (input(l, 'jove').rings = faintRings({ outer: 430_000 })),
      /jove: rings reach 430000 km, past io's periapsis/,
    ],
    [
      'a mass that is not positive',
      (l) => (input(l, 'jove').rings = faintRings({ mass: 0 })),
      /rings' mass must be positive/,
    ],
    [
      'an optical depth out of range',
      (l) => (input(l, 'jove').rings = faintRings({ opticalDepth: 11 })),
      /optical depth must be in \(0, 10\]/,
    ],
    [
      'an unknown kind and composition',
      (l) =>
        (input(l, 'jove').rings = faintRings({
          kind: 'dark' as 'faint',
          composition: 'metal' as 'ice',
        })),
      /unknown ring kind dark[\s\S]*unknown ring composition metal/,
    ],
  ];
  for (const [name, change, pattern] of cases) {
    it(`rejects ${name}`, () => {
      expect(() => buildBodySystem(J2000, withChanges(change))).toThrow(pattern);
    });
  }
});

describe('background groups (step 16e of sprint 16c)', () => {
  const trojans = (patch: Partial<BackgroundGroup> = {}): BackgroundGroup => ({
    id: 'trojans-jove',
    kind: 'trojans',
    parentId: 'star',
    planetId: 'jove',
    inner: 5 * AU,
    outer: 5.4 * AU,
    mass: 6e19,
    counts: { over1km: 72_000, over10km: 555, over100km: 1 },
    largestRadius: 112,
    composition: { stony: 0, carbonaceous: 1, metal: 0, icy: 0 },
    ...patch,
  });
  const make = (...groups: BackgroundGroup[]) =>
    buildBodySystem(J2000, inputs(), undefined, groups);

  it('copies them onto the system, sharing nothing, and has none when none are given', () => {
    const groups = [trojans()];
    const sys = make(...groups);
    expect(sys.background).toEqual(groups);
    expect(sys.background![0]!.counts).not.toBe(groups[0]!.counts);
    expect('belts' in sys).toBe(false);
    expect('background' in build()).toBe(false);
  });

  const noPlanet = trojans();
  delete noPlanet.planetId;
  const cases: [string, BackgroundGroup[], RegExp][] = [
    ['a repeated id', [trojans(), trojans()], /background trojans-jove: the id is used twice/],
    ['Trojans of no planet', [noPlanet], /only trojans have a planet, and always/],
    ['Trojans of a star', [trojans({ planetId: 'star' })], /star is not a planet/],
    ['drifters with a planet', [trojans({ kind: 'drifters' })], /only trojans have a planet/],
    ['an unknown kind', [trojans({ kind: 'dust' as 'drifters' })], /unknown kind dust/],
    ['a parent that is not a star', [trojans({ parentId: 'jove' })], /jove is not a star/],
    [
      'more among the planets than there are',
      [{ ...noPlanet, kind: 'scattered', amongPlanets: 72_001 }],
      /72001 among the planets, of 72000/,
    ],
    [
      'shares that do not add up',
      [trojans({ composition: { stony: 0, carbonaceous: 1, metal: 0.1, icy: 0 } })],
      /composition shares add up to 1.1, not 1/,
    ],
  ];
  for (const [name, groups, pattern] of cases) {
    it(`rejects ${name}`, () => {
      expect(() => make(...groups)).toThrow(pattern);
    });
  }
});

describe('belts (S16b-16)', () => {
  it('copies the belts onto the system, sharing nothing', () => {
    const belts = [belt()];
    const sys = buildBodySystem(J2000, inputs(), belts);
    expect(sys.belts).toEqual(belts);
    expect(sys.belts![0]).not.toBe(belts[0]);
    expect(sys.belts![0]!.counts).not.toBe(belts[0]!.counts);
  });

  it('has no belts when none are given, and accepts an empty list', () => {
    expect('belts' in build()).toBe(false);
    expect(buildBodySystem(J2000, inputs(), []).belts).toEqual([]);
  });

  const cases: [string, Belt[], RegExp][] = [
    [
      'shares that do not add up',
      [belt({ composition: { stony: 0.2, carbonaceous: 0.75, metal: 0.08, icy: 0 } })],
      /belt belt: composition shares add up to 1.03/,
    ],
    [
      'a negative share',
      [belt({ composition: { stony: 0.25, carbonaceous: 0.75, metal: 0.08, icy: -0.08 } })],
      /composition shares must be ≥ 0/,
    ],
    [
      'a repeated id',
      [belt(), belt({ inner: 4 * AU, outer: 5 * AU })],
      /belt belt: the id is used twice/,
    ],
    ['a parent that is not a star', [belt({ parentId: 'jove' })], /parent jove is not a star/],
    [
      'a parent that does not exist',
      [belt({ parentId: 'nowhere' })],
      /parent nowhere does not exist/,
    ],
    ['edges out of order', [belt({ inner: 3 * AU, outer: 2 * AU })], /needs 0 < inner < outer/],
    ['no mass', [belt({ mass: 0 })], /mass must be positive/],
    [
      'counts that rise with size',
      [belt({ counts: { over1km: 10, over10km: 20, over100km: 1 } })],
      /counts must fall with size/,
    ],
    [
      'counts that are not whole',
      [belt({ counts: { over1km: 10.5, over10km: 2, over100km: 0 } })],
      /counts must be whole/,
    ],
    [
      'bodies over 100 km with a smaller largest',
      [belt({ largestRadius: 90 })],
      /30 bodies over 100 km, but its largest is 90 km/,
    ],
    [
      'e and i out of range',
      [belt({ eccentricity: 1, inclination: 4 })],
      /eccentricity must be in \[0, 1\)[\s\S]*inclination must be in \[0, π\]/,
    ],
    ['an unknown kind', [belt({ kind: 'oort' as 'kuiper' })], /unknown kind oort/],
  ];
  for (const [name, belts, pattern] of cases) {
    it(`rejects ${name}`, () => {
      expect(() => buildBodySystem(J2000, inputs(), belts)).toThrow(pattern);
    });
  }

  it('a system with a companion, rings and belts survives a JSON round trip', () => {
    const list = withChanges((l) => {
      input(l, 'jove').rings = faintRings();
      input(l, 'star').star = { type: 'G', luminosity: 3, temperature: 5200, phase: 'subgiant' };
      l.push(companion(300 * AU, 0.2, 0.5));
    });
    const sys = buildBodySystem(J2000, list, [
      belt(),
      belt({
        id: 'outer',
        name: 'Star Outer Belt',
        kind: 'kuiper',
        inner: 30 * AU,
        outer: 50 * AU,
        counts: { over1km: 1e8, over10km: 1e6, over100km: 1e4 },
        largestRadius: 1188,
        composition: { stony: 0, carbonaceous: 0, metal: 0.02, icy: 0.98 },
      }),
    ]);
    const copy = JSON.parse(JSON.stringify(sys)) as BodySystem;
    expect(copy).toEqual(sys);
    expect(validateBodySystem(copy)).toEqual([]);
  });
});

describe('the sprint 16b test systems', () => {
  it('builds the binary, its companion’s SOI capped, and the ringed giant with its belt', () => {
    const binary = binarySystem();
    const c = binary.bodies['companion']!;
    expect(c.soiRadius).toBe(
      Math.min(
        laplaceSoiRadius(COMPANION_A, MU_COMPANION, MU_STAR),
        hillAtPeriapsis(COMPANION_A, COMPANION_E, MU_COMPANION, MU_STAR),
      ),
    );
    expect(binary.bodies['star']!.childIds).toEqual(['planet', 'companion']);
    const ringed = ringedSystem();
    expect(ringed.bodies['giant']!.rings?.kind).toBe('bright');
    expect(ringed.belts?.map((b) => b.id)).toEqual(['belt']);
  });
});
