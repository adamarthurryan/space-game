/**
 * The solar system test (planning/sprint-16.md, "Tests"; step 6): hand-made bodies of the solar
 * system round a 4.6 billion year old Sun, each evolved through stage 6 (the processes and every
 * rule, as `analogues.test.ts` does; small bodies through the small-body pass) and then given its
 * deposits by `DEPOSIT_RULES`, over `RUNS` streams each, against the deposit rules' table
 * (planning/notes/deposit-rules.md, "A test against the solar system").
 *
 * Some hand-made bodies differ from sprint 15's, or from a plain starting state, so that stage 6
 * reaches the deposit rules' description of them (the plan: fix the body, not the rule):
 * - Earth counts only the runs whose life came to make oxygen (the table's "a living world with
 *   oxygen"): 86% of them, all whose seas came to stay (S16c-34).
 * - Mars holds about 50 m of water (`testBodies.ts`), so its ice doesn't cover its rock.
 * - Titan makes its own air from its ices (S16c-16), and its methane only while its present-day
 *   draw says it is resupplied (`METHANE_DUTY`).
 * - The metallic asteroid starts as a broken core (the small-body pass makes one 1 time in 5).
 *
 * Measured shares of the runs (step 6 of sprint 16):
 * - Moon: light metals 0.855, lean rare earths with lean uranium 0.575, polar ice 0.590; rich
 *   uranium and salts 0.
 * - Earth: rich phosphate 0.915, rich sulfides 0.825, salts 0.835, rich uranium 0.330, rich rare
 *   earths 0.180; iron-nickel 0; nitrogen, from its air, 1 (S16b-60) (re-measured after the checkpoint's even odds for life and ice
 *   limits; the other bodies' shares are unchanged).
 * - Mars: salts 0.795, lean phosphate 0.485, ground ice 0.765, nickel sulfides 0.405; plate
 *   sulfides and light metals 0.
 * - Metallic asteroid: iron-nickel and platinum 1, rich platinum 0.475; water ice and salts 0.
 * - Carbonaceous asteroid: carbonaceous rock 1, salts 0.535; rich metal ores 0.
 * - Enceladus: water ice 1, salts 0.595, phosphate in brine 0.695; metal ores 0.
 * - Titan: water ice and methane 0.705, nitrogen, from its air, 1 (S16b-64); metal ores 0. Since
 *   its air comes from its ices (S16c-16): water ice and methane 0.845, methane in its air 0.485.
 * - Triton: water ice 1, nitrogen ice 0.595, methane 0.690; metal ores 0.
 * - Pluto: water ice 1, nitrogen ice 0.605, methane 0.705; metal ores 0.
 */

import { describe, expect, it } from 'vitest';
import type { RawMaterialId } from '../../foundation/content/materials';
import { createRng } from '../../foundation/math/rng';
import type { Deposit } from '../../model/system/body';
import { DEPOSIT_RULES } from './evolution/deposits/rules';
import { smallBodyInput, steppedInput, placeDeposits } from './evolution/deposits/place';
import type { PastFacts } from './evolution/deposits/past';
import { presentDay } from './evolution/presentDay';
import { RULES } from './evolution/rules';
import { makesOxygen } from './evolution/rules/life';
import { brokenCoreMass, evolveSmallBody } from './evolution/smallBodies';
import { tidalHeatOf, type BodyStateValues } from './evolution/state';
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
import type { HistoryEntry, WorkingSmallBody } from './types';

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
  }: { start?: Partial<BodyStateValues>; keep?: (past: PastFacts) => boolean } = {},
): Deposit[][] {
  const runs: Deposit[][] = [];
  for (let k = 0; runs.length < RUNS; k++) {
    if (k >= MAX_TRIES) throw new Error(`${name}: too few runs kept`);
    const seed = `deposit-analogue-${name}-${k}`;
    const out = evolveMade(made, { rules: RULES, seed, start });
    const world = presentDay(out.values, out.fixed, SUN.age);
    const input = steppedInput(
      'test',
      out.fixed,
      out.values,
      world,
      out.entries,
      SUN,
      DISK.iceLines,
      createRng(seed),
    );
    if (keep && !keep(input.past)) continue;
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
  it('the Moon: light metals, lean rare earths with lean uranium, polar ice; no rich uranium or salts', () => {
    expectShares('moon', steppedRuns('moon', MOON), [
      ['light metals', has('light-metal-ore'), { min: 0.7 }],
      [
        'lean rare earths with lean uranium',
        bothOf(has('rare-earth-ore', 'lean'), has('uranium-ore', 'lean')),
        { min: 0.5 },
      ],
      ['polar ice', byRule('polar-ice'), { min: 0.5 }],
      ['rich uranium', has('uranium-ore', 'rich'), { exactly: NONE }],
      ['salts', has('salts'), { exactly: NONE }],
    ]);
  });

  it('Earth (runs whose life made oxygen): rich phosphate, sulfides, salts; sometimes rich uranium and rare earths', () => {
    const runs = steppedRuns('earth', EARTH, { keep: (p) => makesOxygen(p.life) });
    expectShares('earth', runs, [
      ['rich phosphate', has('phosphate', 'rich'), { min: 0.7 }],
      ['rich sulfides', has('sulfide-ore', 'rich'), { min: 0.7 }],
      ['salts', has('salts'), { min: 0.7 }],
      ['rich uranium', has('uranium-ore', 'rich'), { min: 0.1 }],
      ['rich rare earths', has('rare-earth-ore', 'rich'), { min: 0.1 }],
      ['nitrogen', byRule('nitrogen-air'), { exactly: ALL }],
      ['iron-nickel', has('iron-nickel'), { exactly: NONE }],
    ]);
  });

  it('Mars: salts, lean phosphate, ground ice, sometimes nickel sulfides; no plate sulfides or light metals', () => {
    expectShares('mars', steppedRuns('mars', MARS), [
      ['salts', has('salts'), { min: 0.7 }],
      ['lean phosphate', has('phosphate', 'lean'), { min: 0.4 }],
      ['ground ice', byRule('ground-ice'), { min: 0.7 }],
      ['nickel sulfides', byRule('nickel-sulfides'), { min: 0.01 }],
      ['nitrogen', has('nitrogen'), { exactly: NONE }],
      ['plate sulfides', byRule('plate-sulfides'), { exactly: NONE }],
      ['light metals', has('light-metal-ore'), { exactly: NONE }],
    ]);
  });

  it('a metallic asteroid: iron-nickel and platinum, rich in about half; no water ice or salts', () => {
    const runs = smallRuns('psyche', PARENT, PSYCHE);
    expectShares('metallic', runs, [
      ['iron-nickel', has('iron-nickel'), { exactly: ALL }],
      ['platinum', has('platinum-ore'), { exactly: ALL }],
      ['water ice', has('water-ice'), { exactly: NONE }],
      ['salts', has('salts'), { exactly: NONE }],
    ]);
    const rich = share(runs, has('platinum-ore', 'rich'));
    expect(rich).toBeGreaterThanOrEqual(0.35);
    expect(rich).toBeLessThanOrEqual(0.65);
  });

  it('a carbonaceous asteroid: carbonaceous rock, sometimes salts; no rich metal ore', () => {
    expectShares('carbonaceous', smallRuns('c-type', CARBONACEOUS), [
      ['carbonaceous rock', has('carbonaceous-rock'), { exactly: ALL }],
      ['salts', has('salts'), { min: 0.01 }],
      ['rich metal ore', anyRichMetal, { exactly: NONE }],
    ]);
  });

  it('Enceladus: water ice, salts, lean phosphate in its brine; no metal ores', () => {
    // Layered (Iess et al. 2014: a rocky core), by hand: a body this small separates in stage 6 only
    // by its layering draw (S16c-13).
    const runs = steppedRuns('enceladus', ENCELADUS, { start: { layering: 'layered' } });
    expectShares('enceladus', runs, [
      ['water ice', has('water-ice'), { exactly: ALL }],
      ['salts', has('salts'), { min: 0.5 }],
      ['phosphate in brine', byRule('brine-phosphate'), { min: 0.5 }],
      ['metal ores', anyMetalOre, { exactly: NONE }],
    ]);
  });

  it('Titan: water ice and methane, nitrogen, methane in its air while outgassing; no metal ores', () => {
    const runs = steppedRuns('titan', TITAN);
    expectShares('titan', runs, [
      ['water ice and methane', bothOf(has('water-ice'), has('methane')), { min: 0.6 }],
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
        ['nitrogen ice', byRule('nitrogen-ice'), { min: 0.5 }],
        ['methane', has('methane'), { min: 0.5 }],
        ['metal ores', anyMetalOre, { exactly: NONE }],
      ]);
    });
  }
});
