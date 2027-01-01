import { describe, expect, it } from 'vitest';
import { J2000_JD } from '../../foundation/math/time';
import type { RawMaterialId } from '../../foundation/content/materials';
import type { Deposit, DepositGrade, WorldFacts } from '../../model/system/body';
import { SOLAR_ELEMENTS } from './cloud';
import { generateSystem } from './generate';
import {
  aggregateRows,
  csvText,
  isTemperate,
  MAX_RANGE_COUNT,
  reportText,
  rowOf,
  seedRangeProblem,
  seedsOf,
  smallBodiesIn,
  systemRows,
  togetherOf,
  type SystemRow,
} from './stats';
import type {
  MoonFacts,
  PlanetFacts,
  RingFacts,
  SmallBodyFacts,
  SystemSummary,
} from '../../model/system/record';

const noMass = { iron: 0, rock: 0, water: 0, ices: 0, gas: 0 };

/** A hand-made deposit; only the material and grade matter to the rows. */
const dep = (material: RawMaterialId, grade: DepositGrade): Deposit => ({
  material,
  grade,
  concentration: 0.05,
  tonnes: 1e9,
  rarity: 0.5,
  setting: 'crust',
  rule: 'test',
});

/** A hand-made world: airless cratered rock, but for `facts`. */
const world = (facts: Partial<WorldFacts> = {}): WorldFacts => ({
  surface: 'cratered',
  seed: 1,
  temperature: 300,
  atmosphere: { pressure: 0, main: 'none', gases: {}, oxygen: false },
  ice: { polar: false, subsurface: false, global: false },
  ocean: 'none',
  volcanic: false,
  life: 'none',
  field: null,
  onceMolten: null,
  surfaceAge: 0,
  traits: [],
  ongoing: [],
  ...facts,
});
const seas: Partial<WorldFacts> = { surface: 'continental', ocean: 'surface' };

const planet = (n: number, facts: Partial<PlanetFacts>): PlanetFacts => ({
  id: `gen-p${n}`,
  name: `Test ${n}`,
  kind: 'rocky',
  mass: { ...noMass, rock: 1 },
  radius: 1,
  a: n,
  temperature: 500,
  locked: false,
  envelope: 0,
  world: world(),
  runaway: false,
  deposits: [],
  ...facts,
});

const moon = (
  n: number,
  planetId: string,
  origin: MoonFacts['origin'],
  facts: Partial<MoonFacts> = {},
): MoonFacts => ({
  id: `${planetId}-m${n}`,
  name: `Moon ${n}`,
  planetId,
  origin,
  mass: { ...noMass, rock: 0.01 },
  radius: 1000,
  a: 10 * n,
  deposits: [],
  ...facts,
});

const small = (id: string, cls: SmallBodyFacts['class']): SmallBodyFacts => ({
  id,
  name: id,
  group: cls === 'comet' ? 'comet' : 'outer-belt',
  class: cls,
  mass: { ...noMass, rock: 1e-6 },
  radius: 50,
  a: 40,
  e: 0.1,
  melt: 'none',
  brokenCore: false,
  deposits: [],
});

const ring = (planetId: string, kind: RingFacts['kind']): RingFacts => ({
  planetId,
  kind,
  origin: kind === 'bright' ? 'torn-moon' : 'dust',
  composition: kind === 'bright' ? 'ice' : 'dust',
  inner: 90_000,
  outer: 140_000,
  mass: 1e19,
  opticalDepth: 1,
});

/** Not a system the generator could make: every number is different, to catch a mix-up. */
const summary: SystemSummary = {
  seed: 'hand-1',
  name: 'Test',
  star: {
    type: 'K',
    mass: 0.8,
    luminosity: 0.4,
    radius: 0.75,
    temperature: 5000,
    age: 6e9,
    lifetime: 2e10,
    metallicity: 1.3,
    earlyHeat: 0.9,
    elements: SOLAR_ELEMENTS,
    late: {
      phase: 'red-giant',
      turnoff: 5.5e9,
      luminosity: 40,
      radius: 9,
      temperature: 4700,
      mass: 0.75,
    },
    companion: {
      id: 'gen-companion',
      name: 'Test B',
      type: 'M',
      mass: 0.4,
      luminosity: 0.02,
      radius: 0.4,
      temperature: 3500,
      a: 300,
      e: 0.25,
      i: 1,
      node: 2,
      periapsis: 3,
      meanAnomaly: 4,
      stableLimit: 65,
    },
  },
  disk: {
    mass: 0.02,
    lifetime: 3e6,
    innerEdge: 0.05,
    outerEdge: 60,
    iceLines: { water: 1.7, ammonia: 5, carbonDioxide: 8, methane: 30 },
  },
  migration: 'grand-tack',
  migrationGiant: 'gen-p3',
  bombardment: { leftovers: 1, asteroids: 0, comets: 1, spike: { time: 4e8, craters: 0.3 } },
  giantImpacts: [{ id: 'gen-p2', time: 6e7, share: 0.1 }],
  counts: {
    planets: 5,
    gasGiants: 1,
    iceGiants: 1,
    removed: 7,
    moons: 6,
    asteroids: 3,
    dwarfPlanets: 1,
    comets: 2,
  },
  planets: [
    planet(1, {
      a: 0.3,
      runaway: true,
      world: world({ surface: 'desert' }),
      deposits: [dep('silicate-rock', 'bulk'), dep('salts', 'bulk')],
    }),
    planet(2, {
      a: 0.7,
      temperature: 260,
      world: world({ ...seas, life: 'simple' }),
      // Two of one material: counted once, at its best grade (S16-18).
      deposits: [
        dep('silicate-rock', 'bulk'),
        dep('sulfide-ore', 'rich'),
        dep('sulfide-ore', 'lean'),
        dep('phosphate', 'rich'),
        dep('salts', 'bulk'),
      ],
    }),
    planet(5, {
      a: 1.5,
      kind: 'sub-neptune',
      radius: 2.2,
      temperature: 220,
      envelope: 0.01,
      world: world({ surface: 'hycean', ocean: 'under-hydrogen' }),
    }),
    planet(3, { a: 4, kind: 'gas-giant', radius: 11, temperature: 250 }),
    planet(4, { a: 15, kind: 'ice-giant', radius: 4, temperature: 60 }),
  ],
  moons: [
    // An Io (volcanic), a Europa (an ocean under the ice, tidally heated) and a Callisto.
    moon(1, 'gen-p2', 'impact', {
      world: world({
        ...seas,
        volcanic: true,
        cratering: {
          level: 'saturated',
          density: 0.15,
          basins: 8,
          largestBasin: 900,
          flooded: 2,
          dated: [],
          lavaCover: 0,
        },
      }),
    }),
    moon(1, 'gen-p3', 'disk', { world: world({ ...seas, surface: 'ocean' }) }),
    moon(2, 'gen-p3', 'disk', {
      world: world({ surface: 'icy', ocean: 'under-ice', traits: ['resonant', 'tidally-heated'] }),
      deposits: [dep('water-ice', 'bulk'), dep('ammonia', 'lean')],
    }),
    // A plain moon (S16c-8): old ice, airless, no ocean, quiet.
    moon(3, 'gen-p3', 'disk', {
      world: world({ surface: 'cratered-ice', traits: ['resonant', 'unlayered'] }),
    }),
    moon(4, 'gen-p3', 'capture'),
    // A Titan: icy under nitrogen, methane rising now.
    moon(1, 'gen-p4', 'capture', {
      world: world({
        surface: 'icy',
        atmosphere: {
          pressure: 1.5,
          main: 'nitrogen',
          gases: { nitrogen: 1.425, methane: 0.075 },
          oxygen: false,
        },
        traits: ['hazy'],
        ongoing: ['methane-outgassing'],
      }),
    }),
  ],
  belts: [
    { group: 'inner-belt', inner: 2, outer: 3 },
    {
      group: 'outer-belt',
      inner: 20,
      outer: 40,
      population: {
        kind: 'kuiper',
        eccentricity: 0.1,
        inclination: 0.2,
        mass: 6e22,
        counts: { over1km: 5e7, over10km: 1e5, over100km: 300 },
        largestRadius: 700,
        composition: { stony: 0, carbonaceous: 0, metal: 0.05, icy: 0.95 },
      },
    },
  ],
  background: [
    {
      kind: 'trojans',
      planetId: 'gen-p4',
      inner: 3.9,
      outer: 4.1,
      mass: 6e19,
      counts: { over1km: 7e4, over10km: 600, over100km: 1 },
      largestRadius: 110,
      composition: { stony: 0.04, carbonaceous: 0.95, metal: 0.01, icy: 0 },
    },
    {
      kind: 'scattered',
      inner: 4,
      outer: 100,
      mass: 4e23,
      counts: { over1km: 6e8, over10km: 5e6, over100km: 5000 },
      amongPlanets: 6e5,
      largestRadius: 800,
      composition: { stony: 0, carbonaceous: 0, metal: 0, icy: 1 },
    },
  ],
  smallBodies: [
    small('gen-a1', 'dwarf-planet'),
    {
      ...small('gen-a2', 'asteroid'),
      deposits: [
        dep('silicate-rock', 'bulk'),
        dep('iron-nickel', 'rich'),
        dep('platinum-ore', 'lean'),
      ],
    },
    small('gen-a3', 'asteroid'),
    small('gen-a4', 'asteroid'),
    small('gen-c1', 'comet'),
    small('gen-c2', 'comet'),
  ],
  // Surface life ended on the first planet; life under the second disk moon's ice.
  heat: {},
  hidden: {
    'gen-p1': { lifeUnderIce: 'none', lifeEnded: 2e9 },
    'gen-p3-m2': { lifeUnderIce: 'complex' },
  },
  rings: [ring('gen-p3', 'bright'), ring('gen-p4', 'faint'), ring('gen-p1', 'faint')],
  // Outer first, to see them put in order; a moon and an asteroid aren't counted (S16b-50).
  swallowed: [
    { id: 'gen-p8', name: 'Test lost II', role: 'planet', a: 0.2, time: 5.9e9 },
    { id: 'gen-p8-m1', name: 'Test lost II a', role: 'moon', a: 0.2, time: 5.9e9 },
    { id: 'gen-p7', name: 'Test lost I', role: 'planet', a: 0.1, time: 5.8e9 },
    { id: 'gen-a9', name: 'Test lost A-1', role: 'small-body', a: 0.3, time: 5.9e9 },
  ],
  thawed: ['gen-p5'],
  kozai: 'gen-p4',
  chains: [{ planetId: 'gen-p3', moonIds: ['gen-p3-m1', 'gen-p3-m2', 'gen-p3-m3'] }],
  episodes: [],
};

/** No material anywhere. */
const NONE = {
  'water-ice': 'none',
  'carbon-dioxide': 'none',
  methane: 'none',
  ammonia: 'none',
  nitrogen: 'none',
  'carbonaceous-rock': 'none',
  'silicate-rock': 'none',
  'iron-nickel': 'none',
  'light-metal-ore': 'none',
  'sulfide-ore': 'none',
  'rare-earth-ore': 'none',
  'uranium-ore': 'none',
  'platinum-ore': 'none',
  phosphate: 'none',
  salts: 'none',
} as const satisfies SystemRow['materials'];
const row = rowOf(summary);

describe('rowOf (S14-39)', () => {
  it('gives a hand-made summary’s facts, flat', () => {
    expect(row).toEqual({
      seed: 'hand-1',
      name: 'Test',
      starType: 'K',
      // The giant's today, not its turnoff's (S16b-11).
      starMass: 0.75,
      luminosity: 40,
      age: 6e9,
      metallicity: 1.3,
      migration: 'grand-tack',
      planets: 5,
      gasGiants: 1,
      iceGiants: 1,
      temperate: 1,
      moons: 6,
      diskMoons: 3,
      capturedMoons: 2,
      impactMoons: 1,
      asteroids: 3,
      dwarfPlanets: 1,
      comets: 2,
      innermost: 0.3,
      outermost: 15,
      waterLine: 1.7,
      oceans: 3,
      smallSeas: 0,
      subNeptunes: 1,
      hycean: 1,
      living: 1,
      runaway: 1,
      materials: {
        ...NONE,
        'water-ice': 'bulk',
        ammonia: 'lean',
        'silicate-rock': 'bulk',
        'iron-nickel': 'rich',
        'sulfide-ore': 'rich',
        'platinum-ore': 'lean',
        phosphate: 'rich',
        salts: 'bulk',
      },
      rich: 3,
      mostOnOneBody: { count: 4, body: 'Test 2' },
      livedOnce: 2,
      oxygenLife: 0,
      complexLife: 0,
      sentientLife: 0,
      lifeUnderIce: 1,
      complexUnderIce: 1,
      sentientUnderIce: 0,
      // Bits by `RAW_MATERIAL_IDS`: water 0, ammonia 3, silicate 6, iron-nickel 7, sulfide 9,
      // platinum 12, phosphate 13, salts 14; planets, then moons, then small bodies.
      bodyMaterials: [
        (1 << 6) | (1 << 14),
        (1 << 6) | (1 << 9) | (1 << 13) | (1 << 14),
        (1 << 0) | (1 << 3),
        (1 << 6) | (1 << 7) | (1 << 12),
      ],
      // The mass ratio is the one they formed with.
      companion: { type: 'M', a: 300, e: 0.25, massRatio: 0.5, stableLimit: 65 },
      starPhase: 'red-giant',
      starRadius: 9,
      swallowed: 2,
      thawed: 1,
      kozai: true,
      rings: 3,
      brightRings: 1,
      belts: [{ kind: 'kuiper', mass: 6e22, over1km: 5e7, largestRadius: 700 }],
      background: { drifters: 0, trojans: 7e4, scattered: 6e8 },
      // 5% of the belt, 1% of the Trojans.
      metalAsteroids: 2_500_700,
      // Sprint 16c: five stepped moons, one plain; the Titan round the ice giant.
      plainMoons: 1,
      steppedMoons: 5,
      chains: 1,
      titans: 1,
      europas: 1,
      ios: 1,
      callistos: 1,
      traits: { resonant: 2, 'tidally-heated': 1, unlayered: 1, hazy: 1 },
      cratering: { saturated: 1 },
      basins: 8,
      floodedBasins: 2,
      spike: 4e8,
      giantImpacts: 1,
      ongoing: { 'methane-outgassing': 1 },
      surfaces: {
        desert: 1,
        continental: 2,
        hycean: 1,
        cratered: 2,
        ocean: 1,
        icy: 2,
        'cratered-ice': 1,
      },
      diagram: {
        planets: [
          { a: 0.3, radius: 1, kind: 'rocky', surface: 'desert', moons: 0, rings: 'faint' },
          { a: 0.7, radius: 1, kind: 'rocky', surface: 'continental', moons: 1, rings: null },
          { a: 1.5, radius: 2.2, kind: 'sub-neptune', surface: 'hycean', moons: 0, rings: null },
          { a: 4, radius: 11, kind: 'gas-giant', surface: 'cratered', moons: 4, rings: 'bright' },
          { a: 15, radius: 4, kind: 'ice-giant', surface: 'cratered', moons: 1, rings: 'faint' },
        ],
        belts: [
          { group: 'inner-belt', inner: 2, outer: 3, mass: null, icy: false },
          { group: 'outer-belt', inner: 20, outer: 40, mass: 6e22, icy: true },
        ],
        swallowed: [0.1, 0.2],
      },
    });
    expect(smallBodiesIn(row)).toBe(6);
    // Its own copy, and plain data for the worker.
    expect(row.diagram.belts[0]).not.toBe(summary.belts[0]);
    expect(structuredClone(row)).toEqual(row);
  });

  it('gives a lone main-sequence star no companion, and its own mass (S16b-28)', () => {
    const star = { ...summary.star };
    delete star.late;
    delete star.companion;
    const plain = rowOf({ ...summary, star, rings: [], swallowed: [], thawed: [] });
    expect(plain).toMatchObject({
      starMass: 0.8,
      luminosity: 0.4,
      starRadius: 0.75,
      starPhase: 'main-sequence',
      companion: null,
      swallowed: 0,
      rings: 0,
      brightRings: 0,
    });
  });

  it('copes with a star without planets', () => {
    const bare = rowOf({ ...summary, planets: [], moons: [] });
    expect(bare).toMatchObject({ innermost: 0, outermost: 0, temperate: 0 });
    expect(bare.diagram.planets).toEqual([]);
  });

  it('copes with a system without deposits or life (S16-25)', () => {
    const empty = rowOf({
      ...summary,
      planets: summary.planets.map((p) => ({ ...p, deposits: [], world: world() })),
      moons: summary.moons.map((m) => ({ ...m, deposits: [] })),
      smallBodies: summary.smallBodies.map((b) => ({ ...b, deposits: [] })),
      hidden: {},
    });
    expect(empty).toMatchObject({
      materials: NONE,
      rich: 0,
      mostOnOneBody: { count: 0, body: '' },
      livedOnce: 0,
      oxygenLife: 0,
      complexLife: 0,
      sentientLife: 0,
      lifeUnderIce: 0,
      complexUnderIce: 0,
      sentientUnderIce: 0,
      bodyMaterials: [],
    });
  });

  it('counts solid planets from 200 to 300 K as temperate (S14-34)', () => {
    expect(isTemperate({ kind: 'rocky', temperature: 200 })).toBe(true);
    expect(isTemperate({ kind: 'icy', temperature: 300 })).toBe(true);
    expect(isTemperate({ kind: 'rocky', temperature: 199.9 })).toBe(false);
    expect(isTemperate({ kind: 'rocky', temperature: 300.1 })).toBe(false);
    expect(isTemperate({ kind: 'gas-giant', temperature: 255 })).toBe(false);
    expect(isTemperate({ kind: 'ice-giant', temperature: 255 })).toBe(false);
  });
});

describe('a range of seeds (S14-29)', () => {
  it('is the prefix with each number, in order and as the generator names them', () => {
    expect(seedsOf({ prefix: 'Tavira', from: 1, count: 3 })).toEqual([
      'Tavira1',
      'Tavira2',
      'Tavira3',
    ]);
    expect(seedsOf({ prefix: ' ', from: 9, count: 2 })).toEqual(['9', '10']);
  });

  it('is refused with a reason when it is not valid', () => {
    const problem = (r: object, max?: number) =>
      seedRangeProblem({ prefix: 'a', from: 1, count: 10, ...r }, max);
    expect(problem({})).toBeNull();
    expect(problem({ prefix: '', from: 0 })).toBeNull();
    expect(problem({ count: MAX_RANGE_COUNT })).toBeNull();
    for (const count of [0, -1, 1.5, NaN, MAX_RANGE_COUNT + 1]) {
      expect(problem({ count }), String(count)).toBe(
        'The count must be a whole number from 1 to 1000',
      );
    }
    expect(problem({ count: 5000 }, 10_000)).toBeNull();
    expect(problem({ count: 10_001 }, 10_000)).toContain('1 to 10000');
    for (const from of [-1, 0.5, NaN, Infinity]) {
      expect(problem({ from }), String(from)).toContain('The first number must be');
    }
    expect(problem({ from: Number.MAX_SAFE_INTEGER - 5 })).toBe('The first number is too large');
    expect(problem({ prefix: 'a/b' })).toBe('A seed must not contain "/"');
    // The first seed is 40 characters long, and the last 41.
    const prefix = 'x'.repeat(39);
    expect(problem({ prefix, from: 1, count: 9 })).toBeNull();
    expect(problem({ prefix, from: 1, count: 10 })).toContain('at most 40 characters');
  });
});

describe('systemRows', () => {
  it('is the row of each seed’s system, in order', () => {
    const seeds = seedsOf({ prefix: 'Tavira', from: 1, count: 3 });
    expect(systemRows(seeds)).toEqual(
      seeds.map((seed) => rowOf(generateSystem({ seed, epochJd: J2000_JD }).record.summary)),
    );
    expect(systemRows([])).toEqual([]);
    expect(() => systemRows(['fine', 'a/b'])).toThrow('Seed "a/b"');
  });
});

describe('statistics over rows', () => {
  /** Four systems: 1 to 4 comets, the last round an M dwarf with no moons, belts or giants. */
  const rows: SystemRow[] = [1, 2, 3, 4].map((comets) => ({ ...row, comets }));
  rows[3] = {
    ...rows[3]!,
    starType: 'M',
    migration: 'none',
    gasGiants: 0,
    moons: 0,
    impactMoons: 0,
    companion: null,
    starPhase: 'main-sequence',
    belts: [],
    diagram: { planets: [], belts: [], swallowed: [] },
  };

  it('gives shares and spreads, over all systems and by star type', () => {
    const s = aggregateRows(rows);
    expect(s.systems).toBe(4);
    expect(s.starTypes).toEqual({ M: 0.25, K: 0.75, G: 0, F: 0 });
    expect(s.migration).toEqual({
      none: 0.25,
      'compact-chain': 0,
      'hot-giant': 0,
      'grand-tack': 0.75,
    });
    expect(s.having).toMatchObject({
      gasGiant: 0.75,
      moon: 0.75,
      impactMoon: 0.75,
      temperate: 1,
      innerBelt: 0.75,
      outerBelt: 0.75,
      bothBelts: 0.75,
      noBelt: 0.25,
    });
    expect(s.numbers.comets).toEqual({ min: 1, p5: 1, median: 2, mean: 2.5, p95: 4, max: 4 });
    expect(s.numbers.smallBodies.max).toBe(8);
    expect(s.numbers.age.median).toBe(6);
    expect(s.byStarType.M).toMatchObject({ systems: 1, having: { moon: 0, noBelt: 1 } });
    expect(s.byStarType.K).toMatchObject({ systems: 3, numbers: { comets: { mean: 2 } } });
    expect(s.byStarType.F.systems).toBe(0);
    // Materials and life (S16-25): every row is the hand-made one's.
    expect(s.having).toMatchObject({
      'any-water-ice': 1,
      'any-methane': 0,
      'rich-sulfide-ore': 1,
      'rich-platinum-ore': 0,
      'any-platinum-ore': 1,
      life: 1,
      lifeEver: 1,
      lifeUnderIce: 1,
    });
    expect(s.having).not.toHaveProperty('rich-salts');
    expect(s.numbers.rich.mean).toBe(3);
    expect(s.numbers.mostOnOneBody.max).toBe(4);
    expect(s.together['phosphate']['sulfide-ore']).toBe(1);
  });

  it('measures companions, evolved stars, rings and belts, each over its own kind (S16b-28)', () => {
    const g = { ...rows[0]!, starType: 'G' as const };
    const s = aggregateRows([
      ...rows,
      g,
      { ...g, starPhase: 'subgiant', swallowed: 0, thawed: 0, kozai: false },
      { ...g, starPhase: 'main-sequence', companion: null },
    ]);
    expect(s.details).toMatchObject({
      companion: 5 / 7,
      companionDistance: 300,
      stableLimit: 65,
      kozai: 4 / 5,
      // Of the three G stars.
      subgiant: 1 / 3,
      redGiant: 1 / 3,
      // Six systems have a gas giant with bright rings and an ice giant with faint ones.
      brightGiants: 1 / 2,
      faintGiants: 1 / 2,
      ringedSolid: 1 / 2,
      kuiperCount: 5e7,
      // Outside the belts: every one of these systems has Trojans, none drifters.
      drifters: 0,
      trojans: 1,
      trojanCount: 7e4,
      scatteredCount: 6e8,
      noMetal: 0,
    });
    expect(s.details).not.toHaveProperty('drifterCount');
    expect(s.details.swallowed).toBe(2);
    expect(s.details.kuiperMass).toBeCloseTo(0.01, 3);
    expect(s.byStarType.K.details).toMatchObject({ thaw: 1 });
    // Absent where there is nothing to measure: no G or F stars, no companions, no such belts.
    expect(s.byStarType.K.details).not.toHaveProperty('subgiant');
    expect(s.byStarType.K.details).not.toHaveProperty('redGiant');
    expect(s.byStarType.M.details).not.toHaveProperty('companionDistance');
    expect(s.details).not.toHaveProperty('asteroidMass');
    expect(s.byStarType.M.details).toMatchObject({ companion: 0 });

    const lines = reportText(s).split('\n');
    const words = (start: string) => lines.find((l) => l.startsWith(start))?.split(/\s{2,}/);
    expect(words('Stars')).toEqual(['Stars', 'All', 'M', 'K', 'G']);
    expect(words('a companion star')).toEqual([
      'a companion star',
      '71.4%',
      '0.0%',
      '100.0%',
      '66.7%',
    ]);
    expect(words('red giants, of G and F')?.slice(1)).toEqual(['33.3%', '-', '-', '33.3%']);
    expect(words('Rings and belts')).toBeTruthy();
    expect(words('giants with bright rings')?.[1]).toBe('50.0%');
    expect(words('Kuiper belt, median M⊕')?.[1]).toBe('1.0e-2');
    expect(words('asteroid belt, median M⊕')?.[1]).toBe('-');
  });

  it('works out what is found together from the bodies’ materials (S16-26)', () => {
    const bit = { water: 1 << 0, ironNickel: 1 << 7, platinum: 1 << 12, salts: 1 << 14 };
    const t = togetherOf([
      bit.ironNickel | bit.platinum,
      bit.ironNickel | bit.platinum,
      bit.ironNickel,
      bit.water | bit.salts,
      bit.water,
      0,
    ]);
    expect(t['iron-nickel']['platinum-ore']).toBeCloseTo(2 / 3);
    expect(t['platinum-ore']['iron-nickel']).toBe(1);
    expect(t['iron-nickel']['iron-nickel']).toBe(1);
    expect(t['water-ice']['salts']).toBe(0.5);
    expect(t['salts']['water-ice']).toBe(1);
    expect(t['water-ice']['iron-nickel']).toBe(0);
    // No body holds methane: 0, not NaN.
    expect(t['methane']['methane']).toBe(0);
    expect(t['methane']['water-ice']).toBe(0);
    // Over the rows, from every row's bodies.
    expect(aggregateRows([row, row]).together).toEqual(togetherOf(row.bodyMaterials));
  });

  it('reports the bodies: surfaces, plain moons, chains, Titans, Europas, Ios, Callistos, traits and processes (sprint 16c)', () => {
    const plain = {
      ...row,
      chains: 0,
      titans: 0,
      europas: 0,
      ios: 0,
      callistos: 0,
      traits: {},
      ongoing: {},
    };
    const s = aggregateRows([row, plain]);
    expect(s.details).toMatchObject({
      plainMoons: 0.2,
      chains: 25,
      titans: 25,
      europas: 25,
      ios: 25,
      callistos: 25,
      'planets-cratered': 0.4,
      'moons-cratered': 0,
      'moons-icy': 0.4,
      'moons-cratered-ice': 0.2,
      'trait-resonant': 10,
      'trait-dead-field': 0,
      'ongoing-methane-outgassing': 5,
      'cratering-saturated': 1,
      'cratering-light': 0,
      floodedBasins: 0.25,
      spikes: 1,
      giantImpacts: 0.2,
    });
    const lines = reportText(s).split('\n');
    const words = (start: string) => lines.find((l) => l.startsWith(start))?.split(/\s{2,}/);
    expect(words('Bodies')).toEqual(['Bodies', 'All', 'K']);
    expect(words('plain moons, of stepped')).toEqual(['plain moons, of stepped', '20.0%', '20.0%']);
    expect(words('chains per 100 giants')?.[1]).toBe('25.0');
    expect(words('Europas per 100 giants')?.[1]).toBe('25.0');
    expect(words('Ios per 100 giants')?.[1]).toBe('25.0');
    expect(words('Callistos per 100 giants')?.[1]).toBe('25.0');
    expect(words('moons cratered-ice')?.[1]).toBe('20.0%');
    expect(words('resonant per 100')?.[1]).toBe('10.0');
    expect(words('methane-outgassing per 100')?.[1]).toBe('5.0');
    // Lines that are 0 over all are left out; the plain moons and the lines per giant never are.
    expect(words('dead-field per 100')).toBeUndefined();
    expect(words('moons molten')).toBeUndefined();
    const none = reportText(aggregateRows([plain])).split('\n');
    expect(none.some((l) => l.startsWith('chains per 100 giants'))).toBe(true);
    expect(none.some((l) => l.startsWith('Callistos per 100 giants'))).toBe(true);
    expect(none.some((l) => l.includes(' per 100') && !l.includes('giants'))).toBe(false);
  });

  it('holds no NaN for no systems', () => {
    const s = aggregateRows([]);
    expect(JSON.stringify(s)).not.toContain('null');
    expect(reportText(s)).toBe('No systems.');
  });

  it('prints them as tables, with a column for each star type there is', () => {
    const lines = reportText(aggregateRows(rows)).split('\n');
    const words = (start: string) =>
      lines.filter((l) => l.startsWith(start)).map((l) => l.split(/\s{2,}/));
    expect(words('Systems with')).toEqual([['Systems with', 'All', 'M', 'K']]);
    expect(words('an impact moon')).toEqual([['an impact moon', '75.0%', '0.0%', '100.0%']]);
    expect(words('grand-tack')).toEqual([['grand-tack', '75.0%', '0.0%', '100.0%']]);
    // The means by star type, then the spread.
    expect(words('comets')).toEqual([
      ['comets', '2.5', '4.0', '2.0'],
      ['comets', '1.0', '1.0', '2.0', '2.5', '4.0', '4.0'],
    ]);
    // Life's three shares (S16-1), and the materials (S16-25).
    expect(words('surface life')).toEqual([
      ['surface life', '100.0%', '100.0%', '100.0%'],
      ['surface life ever', '100.0%', '100.0%', '100.0%'],
    ]);
    expect(words('life under ice')).toEqual([['life under ice', '100.0%', '100.0%', '100.0%']]);
    expect(words('Materials')).toEqual([['Materials', 'All', 'M', 'K']]);
    expect(words('any methane')).toEqual([['any methane', '0.0%', '0.0%', '0.0%']]);
    expect(words('a rich platinum-group ore')).toEqual([
      ['a rich platinum-group ore', '0.0%', '0.0%', '0.0%'],
    ]);
    expect(words('a rich salts')).toEqual([]);
    expect(words('most on one body')[1]).toEqual([
      'most on one body',
      '4.0',
      '4.0',
      '4.0',
      '4.0',
      '4.0',
      '4.0',
    ]);
  });

  it('prints what is found together, for seven materials or all 15 (S16-26)', () => {
    const s = aggregateRows(rows);
    const table = (text: string) => {
      const lines = text.split('\n');
      const start = lines.indexOf('Bodies with (row) that also hold (column)');
      return lines.slice(start + 1).map((l) => l.trim().split(/\s{2,}/));
    };
    const short = table(reportText(s));
    expect(short[0]).toEqual(['Fe-Ni', 'light', 'sulfide', 'REE', 'uranium', 'PGM', 'phosph.']);
    expect(short).toHaveLength(8);
    expect(short[1]).toEqual([
      'iron-nickel',
      '100.0%',
      '0.0%',
      '0.0%',
      '0.0%',
      '0.0%',
      '100.0%',
      '0.0%',
    ]);
    expect(short[7]).toEqual([
      'phosphate',
      '0.0%',
      '0.0%',
      '100.0%',
      '0.0%',
      '0.0%',
      '0.0%',
      '100.0%',
    ]);
    const all = table(reportText(s, { allTogether: true }));
    expect(all).toHaveLength(16);
    expect(all[0]).toHaveLength(15);
    expect(all[1]![0]).toBe('water ice');
    expect(all[15]![0]).toBe('salts');
  });

  it('makes a CSV line per system, quoting what needs it (S14-38)', () => {
    const [header, first, second, ...rest] = csvText([
      row,
      {
        ...row,
        seed: 'a, "b" 1',
        companion: null,
        kozai: false,
        belts: [],
        diagram: { planets: [], belts: [], swallowed: [] },
      },
    ]).split('\n');
    expect(rest).toEqual([]);
    expect(header).toBe(
      'seed,name,starType,starMass,luminosity,age,metallicity,migration,planets,gasGiants,' +
        'iceGiants,temperate,moons,diskMoons,capturedMoons,impactMoons,asteroids,dwarfPlanets,' +
        'comets,innermost,outermost,waterLine,oceans,smallSeas,subNeptunes,hycean,living,' +
        'runaway,' +
        'livedOnce,lifeUnderIce,oxygenLife,complexLife,sentientLife,complexUnderIce,' +
        'sentientUnderIce,rich,starPhase,starRadius,swallowed,thawed,rings,brightRings,' +
        'steppedMoons,plainMoons,chains,titans,europas,ios,callistos,' +
        'kozai,innerBelt,outerBelt,companionType,companionDistance,companionEccentricity,' +
        'companionMassRatio,stableLimit,asteroidBeltMass,asteroidBeltOver1km,' +
        'asteroidBeltLargest,kuiperBeltMass,kuiperBeltOver1km,kuiperBeltLargest,' +
        'driftersOver1km,trojansOver1km,scatteredOver1km,metalAsteroids,' +
        'surface-gaseous,surface-molten,surface-volcanic,surface-cratered,surface-desert,' +
        'surface-arid,surface-ocean,surface-continental,surface-icy,surface-cratered-ice,surface-hycean,' +
        'trait-resonant,trait-tidally-heated,trait-heated-once,trait-layered,' +
        'trait-partly-layered,trait-unlayered,trait-dark-leading,trait-dark-trailing,' +
        'trait-sulfur-stained,trait-hazy,trait-extreme-seasons,trait-thawed,trait-ice-stripped,' +
        'trait-stripped-mantle,trait-two-faced,trait-knocked-over,trait-chaotic-tilt,' +
        'trait-snowball-past,trait-overturned,trait-magnetic-field,trait-dead-field,' +
        'trait-cryovolcanic,trait-once-wet,trait-life-reset,ongoing-ice-vaporising,ongoing-water-escaping,' +
        'ongoing-envelope-escaping,ongoing-methane-outgassing,ongoing-heavy-bombardment,' +
        'ongoing-snowball,ongoing-overturn,ongoing-flood-basalt,ongoing-plumes,' +
        'ongoing-oxygen-fading,' +
        'cratering-light,cratering-moderate,cratering-heavy,cratering-saturated,' +
        'basins,floodedBasins,spike,giantImpacts,' +
        'water-ice,carbon-dioxide,methane,ammonia,nitrogen,carbonaceous-rock,silicate-rock,' +
        'iron-nickel,light-metal-ore,sulfide-ore,rare-earth-ore,uranium-ore,platinum-ore,' +
        'phosphate,salts',
    );
    expect(first).toBe(
      'hand-1,Test,K,0.75,40,6000000000,1.3,grand-tack,5,1,1,1,6,3,2,1,3,1,2,0.3,15,1.7,3,0,1,1,1,1,' +
        '2,1,0,0,0,1,0,3,red-giant,9,2,1,3,1,5,1,1,1,1,1,1,1,1,1,M,300,0.25,0.5,65,,,,6e+22,50000000,700,' +
        '0,70000,600000000,2500700,' +
        '0,0,0,2,1,0,1,2,2,1,1,' +
        '2,1,0,0,0,1,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,' +
        '0,0,0,1,0,0,0,0,0,0,0,0,0,1,8,2,400000000,1,' +
        'bulk,none,none,lean,none,none,bulk,rich,none,rich,none,none,lean,rich,bulk',
    );
    expect(second).toMatch(
      /^"a, ""b"" 1",Test,K,.*,0,0,0,,,,,,,,,,,,0,70000,600000000,2500700,0,0,0,2,.*,bulk$/,
    );
  });
});
