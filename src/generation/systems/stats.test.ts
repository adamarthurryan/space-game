import { describe, expect, it } from 'vitest';
import { J2000_JD } from '../../foundation/math/time';
import type { WorldFacts } from '../../model/system/body';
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
  type SystemRow,
} from './stats';
import type { MoonFacts, PlanetFacts, SmallBodyFacts, SystemSummary } from './types';

const noMass = { iron: 0, rock: 0, water: 0, ices: 0, gas: 0 };

/** A hand-made world: airless cratered rock, but for `facts`. */
const world = (facts: Partial<WorldFacts> = {}): WorldFacts => ({
  surface: 'cratered',
  temperature: 300,
  atmosphere: { pressure: 0, main: 'none', oxygen: false },
  ice: { polar: false, subsurface: false, global: false },
  ocean: 'none',
  volcanic: false,
  life: 'none',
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
    planet(1, { a: 0.3, runaway: true, world: world({ surface: 'desert' }) }),
    planet(2, { a: 0.7, temperature: 260, world: world({ ...seas, life: 'simple' }) }),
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
    moon(1, 'gen-p2', 'impact', { world: world(seas) }),
    moon(1, 'gen-p3', 'disk', { world: world({ ...seas, surface: 'ocean' }) }),
    moon(2, 'gen-p3', 'disk', { world: world({ surface: 'icy', ocean: 'under-ice' }) }),
    moon(3, 'gen-p3', 'disk'),
    moon(4, 'gen-p3', 'capture'),
    moon(1, 'gen-p4', 'capture'),
  ],
  belts: [{ group: 'outer-belt', inner: 20, outer: 40 }],
  smallBodies: [
    small('gen-a1', 'dwarf-planet'),
    small('gen-a2', 'asteroid'),
    small('gen-a3', 'asteroid'),
    small('gen-a4', 'asteroid'),
    small('gen-c1', 'comet'),
    small('gen-c2', 'comet'),
  ],
  hidden: {},
};
const row = rowOf(summary);

describe('rowOf (S14-39)', () => {
  it('gives a hand-made summary’s facts, flat', () => {
    expect(row).toEqual({
      seed: 'hand-1',
      name: 'Test',
      starType: 'K',
      starMass: 0.8,
      luminosity: 0.4,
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
      subNeptunes: 1,
      hycean: 1,
      living: 1,
      runaway: 1,
      diagram: {
        planets: [
          { a: 0.3, radius: 1, kind: 'rocky', surface: 'desert', moons: 0 },
          { a: 0.7, radius: 1, kind: 'rocky', surface: 'continental', moons: 1 },
          { a: 1.5, radius: 2.2, kind: 'sub-neptune', surface: 'hycean', moons: 0 },
          { a: 4, radius: 11, kind: 'gas-giant', surface: 'cratered', moons: 4 },
          { a: 15, radius: 4, kind: 'ice-giant', surface: 'cratered', moons: 1 },
        ],
        belts: [{ group: 'outer-belt', inner: 20, outer: 40 }],
      },
    });
    expect(smallBodiesIn(row)).toBe(6);
    // Its own copy, and plain data for the worker.
    expect(row.diagram.belts[0]).not.toBe(summary.belts[0]);
    expect(structuredClone(row)).toEqual(row);
  });

  it('copes with a star without planets', () => {
    const bare = rowOf({ ...summary, planets: [], moons: [] });
    expect(bare).toMatchObject({ innermost: 0, outermost: 0, temperate: 0 });
    expect(bare.diagram.planets).toEqual([]);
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
      seeds.map((seed) => rowOf(generateSystem({ seed, epochJd: J2000_JD }).summary)),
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
    diagram: { planets: [], belts: [] },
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
      innerBelt: 0,
      outerBelt: 0.75,
      bothBelts: 0,
      noBelt: 0.25,
    });
    expect(s.numbers.comets).toEqual({ min: 1, p5: 1, median: 2, mean: 2.5, p95: 4, max: 4 });
    expect(s.numbers.smallBodies.max).toBe(8);
    expect(s.numbers.age.median).toBe(6);
    expect(s.byStarType.M).toMatchObject({ systems: 1, having: { moon: 0, noBelt: 1 } });
    expect(s.byStarType.K).toMatchObject({ systems: 3, numbers: { comets: { mean: 2 } } });
    expect(s.byStarType.F.systems).toBe(0);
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
  });

  it('makes a CSV line per system, quoting what needs it (S14-38)', () => {
    const [header, first, second, ...rest] = csvText([
      row,
      { ...row, seed: 'a, "b" 1', diagram: { planets: [], belts: [] } },
    ]).split('\n');
    expect(rest).toEqual([]);
    expect(header).toBe(
      'seed,name,starType,starMass,luminosity,age,metallicity,migration,planets,gasGiants,' +
        'iceGiants,temperate,moons,diskMoons,capturedMoons,impactMoons,asteroids,dwarfPlanets,' +
        'comets,innermost,outermost,waterLine,oceans,subNeptunes,hycean,living,runaway,' +
        'innerBelt,outerBelt',
    );
    expect(first).toBe(
      'hand-1,Test,K,0.8,0.4,6000000000,1.3,grand-tack,5,1,1,1,6,3,2,1,3,1,2,0.3,15,1.7,3,1,1,1,1,0,1',
    );
    expect(second).toMatch(/^"a, ""b"" 1",Test,K,.*,0,0$/);
  });
});
