/**
 * The solar system test (planning/sprint-16.md, "Tests"; step 6): hand-made bodies of the solar
 * system round a 4.6 billion year old Sun, each evolved through stage 6 (the processes and every
 * rule, as `analogues.test.ts` does; small bodies through the small-body pass) and then given its
 * deposits by `DEPOSIT_RULES`, over `RUNS` streams each, against the deposit rules' table
 * (planning/notes/deposit-rules.md, "A test against the solar system").
 *
 * A rule whose conditions hold always places its deposit (S16c-35), so these are certainties: what a
 * body is known to hold is there in every run, what it is known to lack in none. Only what stage 6
 * itself leaves to chance (Titan's methane today, layering) is a share.
 *
 * Some hand-made bodies differ from sprint 15's, or from a plain starting state, so that stage 6
 * reaches the deposit rules' description of them (the plan: fix the body, not the rule):
 * - The Moon came of a giant impact, which boiled off its sulfur, and has the South Pole-Aitken
 *   basin, dated about 4.3 billion years ago.
 * - Earth counts only the runs whose life came to be complex or more, as its own did (the table's "a living
 *   world with oxygen"): most of them (S16c-34). In a few others extinctions held oxygen back until
 *   the last billion years, too late for rich uranium (step 14c). And not the few frozen over
 *   today (a snowball), whose rock is out of reach. It has the Sun's mix, with no scatter: with less
 *   sulfur, uranium or phosphorus some of its ores would be lean (step 14c of sprint 16c).
 * - Mars holds about 50 m of water (`testBodies.ts`), so its ice doesn't cover its rock; and its own
 *   mix, rich in phosphorus and sulfur (`MARS_MIX`).
 * - Titan makes its own air from its ices (S16c-16), and its methane only while its present-day
 *   draw says it is resupplied (`METHANE_DUTY`).
 * - The metallic asteroid starts as a broken core (the small-body pass makes one 1 time in 5).
 */

import { describe, expect, it } from 'vitest';
import type { RawMaterialId } from '../../foundation/content/materials';
import { createRng } from '../../foundation/math/rng';
import { lifeReached, type Deposit } from '../../model/system/body';
import { SOLAR_ELEMENTS } from './cloud';
import { DEPOSIT_RULES } from './evolution/deposits/rules';
import { smallBodyInput, steppedInput, placeDeposits } from './evolution/deposits/place';
import type { DepositInput } from './evolution/deposits/rule';
import { presentDay } from './evolution/presentDay';
import { RULES } from './evolution/rules';
import { brokenCoreMass, evolveSmallBody } from './evolution/smallBodies';
import type { BodyStateValues, ElementMix, HistoryEntry } from '../../model/system/record';
import { tidalHeatOf, type BodyFixed } from './evolution/state';
import {
  DISK,
  EARTH,
  evolveMade,
  MARS,
  MOON,
  SUN,
  TITAN as ICY_TITAN,
  type Made,
} from './evolution/testBodies';
import { smallMassOf } from './physical';
import { bodyRate, MOON_SPEED } from './impactRate';
import type { WorkingSmallBody } from './types';

const RUNS = 200;
/** The most streams tried for a body whose runs are filtered by their history. */
const MAX_TRIES = 20 * RUNS;
const SATURN = 95.16;
const KG_PER_EARTH_MASS = 5.9722e24;
const km = (radiusKm: number) => radiusKm / 6371;

/** "Metal ores" in the deposit rules' table: none within reach of an icy body. */
const METAL_ORES: readonly RawMaterialId[] = [
  'iron-nickel',
  'light-metal-ore',
  'sulfide-ore',
  'platinum-ore',
  'rare-earth-ore',
  'uranium-ore',
];

/**
 * Each run's deposits for a hand-made planet or moon, evolved with every rule. With `keep`, only
 * the runs whose history it accepts count, until there are `RUNS` of them.
 */
function steppedRuns(
  name: string,
  made: Made,
  {
    start = {},
    keep,
    fixed = {},
    elements = {},
  }: {
    start?: Partial<BodyStateValues>;
    keep?: (input: DepositInput) => boolean;
    fixed?: Partial<BodyFixed>;
    /** Its own element ratios, in place of the Sun's with a scatter. */
    elements?: Partial<ElementMix>;
  } = {},
): Deposit[][] {
  const runs: Deposit[][] = [];
  for (let k = 0; runs.length < RUNS; k++) {
    if (k >= MAX_TRIES) throw new Error(`${name}: too few runs kept`);
    const seed = `deposit-analogue-${name}-${k}`;
    const out = evolveMade(made, { rules: RULES, seed, start, fixed });
    const world = presentDay(out.values, out.fixed, SUN.age);
    const plain = steppedInput(
      'test',
      out.fixed,
      out.values,
      world,
      out.entries,
      SUN,
      DISK.iceLines,
      createRng(seed),
    );
    const { chemistry } = plain;
    const input = {
      ...plain,
      chemistry: { ...chemistry, elements: { ...chemistry.elements, ...elements } },
    };
    if (keep && !keep(input)) continue;
    runs.push(placeDeposits(input, DEPOSIT_RULES, createRng(seed)));
  }
  return runs;
}

/**
 * Each run's deposits for a hand-made small body: through the small-body pass, unless `after`
 * gives its state after it (a broken core, which the pass makes only one time in five).
 */
function smallRuns(
  name: string,
  body: WorkingSmallBody,
  after?: { body: WorkingSmallBody; entries: HistoryEntry[] },
): Deposit[][] {
  const runs: Deposit[][] = [];
  for (let k = 0; k < RUNS; k++) {
    const seed = `deposit-analogue-${name}-${k}`;
    const out = after ?? evolveSmallBody(body, SUN, createRng(seed));
    const input = smallBodyInput(out.body, out.entries, SUN, DISK.iceLines, createRng(seed));
    runs.push(placeDeposits(input, DEPOSIT_RULES, createRng(seed)));
  }
  return runs;
}

/** The share of runs in which `test` holds. */
const share = (runs: readonly Deposit[][], test: (d: readonly Deposit[]) => boolean) =>
  runs.filter(test).length / runs.length;
const has =
  (material: RawMaterialId, grade?: Deposit['grade']) =>
  (d: readonly Deposit[]): boolean =>
    d.some((x) => x.material === material && (grade === undefined || x.grade === grade));
const byRule =
  (rule: string) =>
  (d: readonly Deposit[]): boolean =>
    d.some((x) => x.rule === rule);
const anyMetalOre = (d: readonly Deposit[]) => d.some((x) => METAL_ORES.includes(x.material));

/** A small body of `radiusKm` and this make-up (shares of the solids). */
function smallBody(
  id: string,
  group: WorkingSmallBody['group'],
  a: number,
  radiusKm: number,
  makeUp: { iron: number; rock: number; water: number },
  formedTime = 5e6,
): WorkingSmallBody {
  return {
    id,
    group,
    mass: smallMassOf({ ...makeUp, ices: 0, gas: 0 }, radiusKm),
    a,
    e: 0,
    i: 0,
    formedAt: a,
    formedTime,
  };
}

/** The Moon, with its largest basin and the bombardment the Sun's planets had. */
const REAL_MOON: Made = {
  ...MOON,
  formedTime: 5e7,
  orbitSpeed: 1.02,
  impacts: [{ time: 2.7e8, craterKm: 2400 }],
  bombarded: {
    rate: bodyRate(
      { leftovers: 1, asteroids: 1, comets: 1 },
      { a: 1, escapeSpeed: 2.38, gravity: 0.1654, orbitSpeed: 1.02 },
      1,
      true,
    ),
    from: 2.25e8,
    basins: 45,
    speed: MOON_SPEED,
    starMass: 1,
    widest: 1.9 * 1737.4,
  },
};
/**
 * Mars is richer than Earth in phosphorus (its mantle about 0.16% P₂O₅ against 0.02) and sulfur
 * (Wänke & Dreibus 1988). Round numbers: the rules ask only for more than the Sun's.
 */
const MARS_MIX = { phosphorus: 3, sulfur: 2 };

/** Enceladus: a disk moon of a Saturn, about 40% ice, heated by the tides of its forced e (Dione's 2 : 1). */
const ENCELADUS: Made = {
  mass: 1.08e20 / KG_PER_EARTH_MASS,
  radius: km(252.1),
  a: 9.5,
  water: 0.4,
  iron: 0.2,
  role: 'moon',
  formedTime: 4e6,
  tidalHeat: tidalHeatOf(SATURN, 252.1, 237_948, 0.0047),
};
/**
 * Titan: a disk moon of a Saturn, about half ice with ammonia and some methane, its own e (no
 * chain). Since sprint 16c it makes its air from its ammonia (S16c-16), not by hand.
 */
const TITAN: Made = {
  ...ICY_TITAN,
  tidalHeat: tidalHeatOf(SATURN, 2574.7, 1_221_870, 0.0288),
};
/** Triton: a captured moon of a Neptune at 30 AU, formed in the Kuiper belt beyond it. */
const TRITON: Made = {
  mass: 2.14e22 / KG_PER_EARTH_MASS,
  radius: km(1353.4),
  a: 30,
  formedAt: 35,
  water: 0.3,
  iron: 0.2,
  role: 'moon',
};
/** Pluto: a dwarf planet (a small body) of rock and ice at 39.5 AU, formed there. */
const PLUTO = smallBody('pluto', 'stray', 39.5, 1188, { iron: 0.1, rock: 0.55, water: 0.35 });
/** A carbonaceous asteroid of the outer belt, formed late. */
const CARBONACEOUS = smallBody(
  'c-type',
  'outer-belt',
  2.8,
  200,
  { iron: 0.1, rock: 0.8, water: 0.1 },
  1.8e6,
);
/**
 * A metallic asteroid (Psyche): the iron core of a melted inner-belt body whose rock was knocked
 * off, as the small-body pass leaves it.
 */
const PARENT = smallBody('psyche', 'inner-belt', 2.9, 250, { iron: 0.3, rock: 0.7, water: 0 }, 1e6);
const PSYCHE = {
  body: { ...PARENT, mass: brokenCoreMass(PARENT.mass), melt: 'full' as const, brokenCore: true },
  entries: [
    {
      stage: 'evolution' as const,
      time: 1e6,
      event: 'melted-through',
      changes: { melt: 'full' as const },
    },
    { stage: 'evolution' as const, time: 1e8, event: 'broken-core', data: {} },
  ],
};

const ALL = 1;
const NONE = 0;
const bothOf =
  (...tests: ((d: readonly Deposit[]) => boolean)[]) =>
  (d: readonly Deposit[]) =>
    tests.every((t) => t(d));
const anyRichMetal = (d: readonly Deposit[]) =>
  d.some((x) => x.grade === 'rich' && METAL_ORES.includes(x.material));

/** Checks each expectation's share of the runs: at least `min`, or exactly `exactly`. */
function expectShares(
  name: string,
  runs: readonly Deposit[][],
  checks: readonly [
    string,
    (d: readonly Deposit[]) => boolean,
    { min?: number; exactly?: number },
  ][],
) {
  for (const [label, test, { min, exactly }] of checks) {
    const s = share(runs, test);
    if (exactly !== undefined) expect(s, `${name}: ${label}`).toBe(exactly);
    else expect(s, `${name}: ${label}`).toBeGreaterThanOrEqual(min!);
  }
}

describe(`the solar system's deposits (${RUNS} runs each)`, () => {
  it('the Moon: rich light metals, lean rare earths and uranium, polar ice, impactor metal; no sulfides, salts or rich uranium', () => {
    const runs = steppedRuns('moon', REAL_MOON, { fixed: { origin: 'impact' } });
    expectShares('moon', runs, [
      ['highland crust', byRule('highland-crust'), { exactly: ALL }],
      ['titanium lava', byRule('titanium-lava'), { exactly: ALL }],
      ['basalt', byRule('lean-light-metals'), { exactly: ALL }],
      ['lean rare earths', byRule('lean-rare-earths'), { exactly: ALL }],
      ['lean uranium', has('uranium-ore', 'lean'), { exactly: ALL }],
      ['polar ice', byRule('polar-ice'), { exactly: ALL }],
      ['metal under its largest basin', byRule('impactor-metal'), { exactly: ALL }],
      ['rich uranium', has('uranium-ore', 'rich'), { exactly: NONE }],
      ['rich rare earths', has('rare-earth-ore', 'rich'), { exactly: NONE }],
      ['rich platinum', has('platinum-ore', 'rich'), { exactly: NONE }],
      ['sulfides', has('sulfide-ore'), { exactly: NONE }],
      ['salts', has('salts'), { exactly: NONE }],
    ]);
  });

  it('Earth (runs whose life came to be complex): all five concentrated ores rich, salts; no metal, highlands or KREEP', () => {
    const runs = steppedRuns('earth', EARTH, {
      // The Sun's mix, exactly: a scatter below it would make some of the ores lean (step 14c).
      elements: SOLAR_ELEMENTS,
      keep: ({ past, world }) =>
        lifeReached(past.life, 'complex') && world!.surface === 'continental',
    });
    expectShares('earth', runs, [
      ['rich phosphate', has('phosphate', 'rich'), { exactly: ALL }],
      ['rich sulfides', has('sulfide-ore', 'rich'), { exactly: ALL }],
      ['rich platinum', has('platinum-ore', 'rich'), { exactly: ALL }],
      ['rich uranium', has('uranium-ore', 'rich'), { exactly: ALL }],
      ['rich rare earths', has('rare-earth-ore', 'rich'), { exactly: ALL }],
      ['lean light metals', has('light-metal-ore', 'lean'), { exactly: ALL }],
      ['salts', has('salts'), { exactly: ALL }],
      ['nitrogen', byRule('nitrogen-air'), { exactly: ALL }],
      ['rich light metals', has('light-metal-ore', 'rich'), { exactly: NONE }],
      ['lean rare earths', byRule('lean-rare-earths'), { exactly: NONE }],
      ['iron-nickel', has('iron-nickel'), { exactly: NONE }],
    ]);
  });

  it('Mars: salts, lean phosphate, ground ice, nickel sulfides, basalt; no plate ores or highlands', () => {
    expectShares('mars', steppedRuns('mars', MARS, { elements: MARS_MIX }), [
      ['salts', has('salts'), { exactly: ALL }],
      ['lean phosphate', has('phosphate', 'lean'), { exactly: ALL }],
      ['ground ice', byRule('ground-ice'), { exactly: ALL }],
      ['nickel sulfides', byRule('nickel-sulfides'), { exactly: ALL }],
      ['lean light metals', has('light-metal-ore', 'lean'), { exactly: ALL }],
      ['nitrogen', has('nitrogen'), { exactly: NONE }],
      ['rich sulfides', has('sulfide-ore', 'rich'), { exactly: NONE }],
      ['rich light metals', has('light-metal-ore', 'rich'), { exactly: NONE }],
      ['rare earths', has('rare-earth-ore'), { exactly: NONE }],
      ['platinum', has('platinum-ore'), { exactly: NONE }],
    ]);
  });

  it('a metallic asteroid: iron-nickel and platinum, rich; no water ice or salts', () => {
    expectShares('metallic', smallRuns('psyche', PARENT, PSYCHE), [
      ['iron-nickel', has('iron-nickel', 'rich'), { exactly: ALL }],
      ['platinum', has('platinum-ore', 'rich'), { exactly: ALL }],
      ['water ice', has('water-ice'), { exactly: NONE }],
      ['salts', has('salts'), { exactly: NONE }],
    ]);
  });

  it('a carbonaceous asteroid: carbonaceous rock, sometimes salts; no rich metal ore', () => {
    expectShares('carbonaceous', smallRuns('c-type', CARBONACEOUS), [
      ['carbonaceous rock', has('carbonaceous-rock'), { exactly: ALL }],
      ['salts', has('salts'), { exactly: ALL }],
      ['rich metal ore', anyRichMetal, { exactly: NONE }],
    ]);
  });

  it('Enceladus: water ice, salts, lean phosphate in its brine; no metal ores', () => {
    // Layered (Iess et al. 2014: a rocky core), by hand: a body this small separates in stage 6 only
    // by its layering draw (S16c-13).
    const runs = steppedRuns('enceladus', ENCELADUS, { start: { layering: 'layered' } });
    expectShares('enceladus', runs, [
      ['water ice', has('water-ice'), { exactly: ALL }],
      ['salts', has('salts'), { exactly: ALL }],
      ['phosphate in brine', byRule('brine-phosphate'), { exactly: ALL }],
      ['metal ores', anyMetalOre, { exactly: NONE }],
    ]);
  });

  it('Titan: water ice and methane, nitrogen, methane in its air while outgassing; no metal ores', () => {
    const runs = steppedRuns('titan', TITAN);
    expectShares('titan', runs, [
      ['water ice and methane', bothOf(has('water-ice'), has('methane')), { exactly: ALL }],
      ['nitrogen', byRule('nitrogen-air'), { exactly: ALL }],
      ['metal ores', anyMetalOre, { exactly: NONE }],
    ]);
    // Methane in its air in the runs whose draw says it is resupplied today (S16c-16).
    const air = share(runs, byRule('methane-air'));
    expect(air).toBeGreaterThan(0.35);
    expect(air).toBeLessThan(0.65);
  });

  for (const [name, runs] of [
    ['Triton', () => steppedRuns('triton', TRITON)],
    ['Pluto', () => smallRuns('pluto', PLUTO)],
  ] as const) {
    it(`${name}: water ice, nitrogen ice, methane; no metal ores`, () => {
      expectShares(name.toLowerCase(), runs(), [
        ['water ice', has('water-ice'), { exactly: ALL }],
        ['nitrogen ice', byRule('nitrogen-ice'), { exactly: ALL }],
        ['methane', has('methane'), { exactly: ALL }],
        ['metal ores', anyMetalOre, { exactly: NONE }],
      ]);
    });
  }
});
