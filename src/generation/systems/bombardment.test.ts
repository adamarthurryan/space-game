import { describe, expect, it } from 'vitest';
import { createRng } from '../../foundation/math/rng';
import {
  bombardmentStage,
  COLD_GIANT_WATER_BOOST,
  deliverWater,
  GRAND_TACK_WATER_BOOST,
  MAX_WATER_SHARE,
  outerDebris,
  setRate,
  strikeBodies,
  strikePlanets,
  swapRockForWater,
  waterBoost,
  WATER_SHARE,
} from './bombardment';
import { starFor } from './cloud';
import { iceLinesFor } from './disk';
import { emptyWorkingSystem } from './generate';
import { settledTime } from './history';
import { CRUST_DELAY, DATED_BASINS, SPIKE_TIME, MAX_CRATER_RADII } from './impactRate';
import { radiusOf, smallRadiusKm, totalMass } from './physical';
import type { Ingredient } from '../../model/system/record';
import { STAR_ID, type WorkingBody, type WorkingMoon, type WorkingSystem } from './types';

const sun = starFor('G', 1, 4.6e9, 1, 1);
const LIFETIME = 5e6;

const solids = (mass: number, gas = 0): Record<Ingredient, number> => ({
  iron: mass * 0.3,
  rock: mass * 0.7,
  water: 0,
  ices: 0,
  gas,
});

const planet = (
  n: number,
  kind: WorkingBody['kind'],
  a: number,
  mass: number,
  gas = 0,
): WorkingBody => ({
  id: `gen-p${n}`,
  kind,
  mass: solids(mass, gas),
  a,
  e: 0.02,
  i: 0.01,
  formedAt: a,
  formedTime: 1e5,
});

const moon = (n: number, mass: number): WorkingMoon => ({
  id: `gen-p3-m${n}`,
  planetId: 'gen-p3',
  origin: 'disk',
  mass: solids(mass),
  a: 0.003 * n,
  e: 0,
  i: 0,
  plane: 'equator',
  formedAt: 5,
  formedTime: 2e6,
});

const jupiter = planet(3, 'gas-giant', 5, 10, 290);

/** A hand-made system: two rocky planets inside the water line (about 2.7 AU), and what `more` adds. */
const handMade = (more: WorkingBody[] = [], over: Partial<WorkingSystem> = {}): WorkingSystem => {
  const bodies = [planet(1, 'rocky', 0.7, 0.8), planet(2, 'rocky', 1, 1), ...more];
  return {
    ...emptyWorkingSystem('b'),
    star: sun,
    disk: {
      mass: 0.015,
      lifetime: LIFETIME,
      innerEdge: 0.05,
      outerEdge: 50,
      iceLines: iceLinesFor(1),
    },
    bodies,
    history: Object.fromEntries(
      bodies.map((b) => [b.id, [{ stage: 'cores' as const, time: b.formedTime, event: 'formed' }]]),
    ),
    ...over,
  };
};

const rng = (k: number | string = 'bombardment') => createRng(k);
const waterShare = (b: WorkingBody) => b.mass.water / totalMass(b.mass);
const seeds = Array.from({ length: 300 }, (_, k) => k);

describe('when a body is in place', () => {
  it('is after its last event of stages 1 to 4, but for slow drifts (S16b-61)', () => {
    const base = handMade();
    const p = base.bodies[0]!;
    const log = (
      event: string,
      time: number,
      stage: 'migration' | 'bombardment' = 'migration',
    ) => ({
      ...base,
      history: { ...base.history, [p.id]: [...base.history[p.id]!, { stage, time, event }] },
    });
    expect(settledTime(base, p)).toBe(LIFETIME);
    expect(settledTime(log('absorbed', 2e7), p)).toBe(2e7);
    expect(settledTime(log('water-delivered', 2e7, 'bombardment'), p)).toBe(LIFETIME);
    // The star's tides and a companion's Kozai cycles take up to the star's age.
    for (const drift of ['rounded', 'kozai']) {
      const drifted = log(drift, sun.age);
      expect(settledTime(drifted, p)).toBe(LIFETIME);
      expect(deliverWater(drifted, rng()).bodies).toEqual(deliverWater(base, rng()).bodies);
      expect(strikePlanets(drifted, rng()).giantImpacts).toEqual(
        strikePlanets(base, rng()).giantImpacts,
      );
    }
  });
});

describe('water delivery (S14-7)', () => {
  it('swaps rock for water: the mass stays exactly, the radius grows by under a percent', () => {
    const ws = handMade([jupiter], { migration: 'grand-tack' });
    for (const k of seeds) {
      const out = deliverWater(ws, rng(k));
      for (const [n, before] of ws.bodies.slice(0, 2).entries()) {
        const after = out.bodies[n]!;
        expect(totalMass(after.mass)).toBe(totalMass(before.mass));
        expect(after.mass.iron).toBe(before.mass.iron);
        expect(waterShare(after)).toBeGreaterThan(0);
        expect(waterShare(after)).toBeLessThanOrEqual(MAX_WATER_SHARE * (1 + 1e-9));
        const growth = radiusOf(after.mass) / radiusOf(before.mass) - 1;
        expect(growth).toBeGreaterThan(0);
        expect(growth).toBeLessThan(0.01);
      }
    }
  });

  it('delivers the planned range, more with a cold gas giant and after a grand tack', () => {
    const tack = { migration: 'grand-tack' as const };
    expect(waterBoost(handMade())).toBe(1);
    expect(waterBoost(handMade([planet(3, 'gas-giant', 0.05, 10, 290)]))).toBe(1);
    expect(waterBoost(handMade([jupiter]))).toBe(COLD_GIANT_WATER_BOOST);
    expect(waterBoost(handMade([jupiter], tack))).toBe(
      COLD_GIANT_WATER_BOOST * GRAND_TACK_WATER_BOOST,
    );
    const shares = seeds.map((k) => waterShare(deliverWater(handMade(), rng(k)).bodies[1]!));
    expect(Math.min(...shares)).toBeGreaterThan(WATER_SHARE[0] * 0.999);
    expect(Math.max(...shares)).toBeLessThan(WATER_SHARE[1] * 1.001);
    // The same draw, three times as much.
    const boosted = waterShare(deliverWater(handMade([jupiter]), rng(0)).bodies[1]!);
    expect(boosted / shares[0]!).toBeCloseTo(COLD_GIANT_WATER_BOOST, 6);
    // Nine times the top of the range would pass the cap.
    const tacked = seeds.map((k) =>
      waterShare(deliverWater(handMade([jupiter], tack), rng(k)).bodies[1]!),
    );
    expect(Math.max(...tacked)).toBeCloseTo(MAX_WATER_SHARE, 9);
  });

  it('only reaches rocky planets inside the water line, and is logged', () => {
    const others = [
      jupiter,
      planet(4, 'icy', 0.3, 2),
      planet(5, 'ice-giant', 15, 14, 1.5),
      planet(6, 'rocky', 3, 0.5),
    ];
    const ws = handMade(others);
    const out = deliverWater(ws, rng());
    expect(out.bodies.slice(2)).toEqual(ws.bodies.slice(2));
    const watered = Object.keys(out.history).filter((id) =>
      out.history[id]!.some((h) => h.event === 'water-delivered'),
    );
    expect(watered).toEqual(['gen-p1', 'gen-p2']);
    const entry = out.history['gen-p2']!.at(-1)!;
    expect(entry.stage).toBe('bombardment');
    expect(entry.time).toBeGreaterThan(LIFETIME);
    expect(entry.time).toBeLessThan(sun.age);
    expect(entry.data!['mass']).toBeCloseTo(out.bodies[1]!.mass.water, 12);
  });

  it('never swaps more rock than there is', () => {
    const iron = { iron: 1, rock: 0.001, water: 0, ices: 0, gas: 0 };
    const out = swapRockForWater(iron, 0.005);
    expect(out.rock).toBeCloseTo(0, 11);
    expect(out.rock).toBeGreaterThanOrEqual(0);
    expect(totalMass(out)).toBe(totalMass(iron));
  });
});

/** The rate, then the basins, as the stage does them. */
const strike = (ws: WorkingSystem, k: number | string) => strikeBodies(setRate(ws, rng(k)), rng(k));

describe('the system’s rate (S16c-36)', () => {
  const metals = (metallicity: number) => ({ star: { ...sun, metallicity } });

  it('is about the Sun’s for its disk, and goes as the solids in it', () => {
    const one = setRate(handMade([jupiter]), rng()).impactRate!;
    expect(one.leftovers).toBeGreaterThan(0.5);
    expect(one.leftovers).toBeLessThan(2);
    const rich = setRate(handMade([jupiter], metals(2)), rng()).impactRate!;
    expect(rich.leftovers / one.leftovers).toBeCloseTo(2, 6);
    expect(rich.comets / one.comets).toBeCloseTo(2, 6);
    // More planets farther out leave less beyond them.
    const wide = handMade([jupiter, planet(4, 'ice-giant', 30, 14, 1.5)]);
    expect(outerDebris(wide)).toBeLessThan(outerDebris(handMade([jupiter])));
    expect(outerDebris(handMade([planet(3, 'ice-giant', 60, 14, 1.5)]))).toBe(0);
  });

  it('has a late spike only with a giant, dated and logged on the star, three times after a grand tack', () => {
    const tack = { migration: 'grand-tack' as const };
    for (const k of seeds) {
      expect(setRate(handMade([planet(4, 'icy', 8, 2)]), rng(k)).impactRate!.spike).toBeUndefined();
      const out = setRate(handMade([jupiter]), rng(k));
      const { time, craters } = out.impactRate!.spike!;
      expect(time).toBeGreaterThanOrEqual(SPIKE_TIME[0]);
      expect(time).toBeLessThanOrEqual(SPIKE_TIME[1]);
      expect(out.history[STAR_ID]!.map((h) => [h.event, h.time])).toEqual([['instability', time]]);
      const moved = setRate(handMade([jupiter], tack), rng(k)).impactRate!.spike!;
      expect(moved.time).toBe(time);
      expect(moved.craters / craters).toBeCloseTo(3, 9);
      // One due after the star's age hasn't come.
      const young = setRate(handMade([jupiter], { star: { ...sun, age: time } }), rng(k));
      expect(young.impactRate!.spike).toBeUndefined();
      expect(young.history[STAR_ID]).toBeUndefined();
    }
  });

  it('scales the water delivered (S16c-40)', () => {
    const ws = handMade();
    const rate = (leftovers: number) => ({
      ...ws,
      impactRate: { leftovers, asteroids: 0, comets: 0 },
    });
    expect(waterBoost(rate(0.4))).toBeCloseTo(0.4 * waterBoost(ws), 12);
    const [half, one] = [0.5, 1].map((x) => waterShare(deliverWater(rate(x), rng(1)).bodies[1]!));
    expect(half! / one!).toBeCloseTo(0.5, 6);
  });
});

describe('basins (S16c-38)', () => {
  it('strike solid planets only: a count, and its largest dated and logged', () => {
    const ws = handMade([jupiter, planet(4, 'icy', 8, 2), planet(5, 'ice-giant', 15, 14, 1.5)]);
    for (const k of seeds.slice(0, 50)) {
      const out = strike(ws, k);
      expect(out.bodies).toEqual(ws.bodies);
      expect(Object.keys(out.bombarded).sort()).toEqual(['gen-p1', 'gen-p2', 'gen-p4']);
      for (const [id, { basins, from }] of Object.entries(out.bombarded)) {
        const impacts = out.impacts[id] ?? [];
        expect(impacts.length).toBe(Math.min(basins, DATED_BASINS));
        const logged = out.history[id]!.filter((h) => h.event === 'large-impact');
        expect(logged.map((h) => ({ time: h.time, craterKm: h.data!['craterKm'] }))).toEqual(
          impacts,
        );
        const kept = out.history[id]!.filter((h) => h.event === 'basins-kept');
        expect(kept.map((h) => [h.time, h.data!['basins']])).toEqual([[from, basins]]);
        for (const { time, craterKm } of impacts) {
          expect(time).toBeGreaterThanOrEqual(from);
          expect(time).toBeLessThanOrEqual(sun.age);
          expect(craterKm).toBeGreaterThanOrEqual(300);
        }
      }
    }
  });

  it('strike moons above the major-body mass only, none wider than the body can hold', () => {
    // About 9 × 10²² kg, and 6 × 10¹⁸ kg.
    const ws = handMade([jupiter], { moons: [moon(1, 0.015), moon(2, 1e-6)] });
    for (const k of seeds.slice(0, 50)) {
      const { impacts, bombarded } = strike(ws, k);
      expect(bombarded['gen-p3-m2']).toBeUndefined();
      expect(bombarded['gen-p3-m1']!.basins).toBeGreaterThan(0);
      for (const i of impacts['gen-p3-m1']!) {
        expect(i.craterKm).toBeLessThanOrEqual(
          MAX_CRATER_RADII * smallRadiusKm(ws.moons[0]!.mass) * (1 + 1e-9),
        );
      }
    }
  });

  it('count from when the crust set: `CRUST_DELAY` after the planet, or the embryo that struck it', () => {
    const ws = handMade();
    const quiet = strike(ws, 1).bombarded['gen-p2']!;
    expect(quiet.from).toBe(LIFETIME + CRUST_DELAY);
    const struck = strike({ ...ws, giantImpacts: { 'gen-p2': { time: 6e7, share: 0.1 } } }, 1);
    expect(struck.bombarded['gen-p2']!.from).toBe(6e7 + CRUST_DELAY);
    expect(struck.bombarded['gen-p2']!.basins).toBeLessThan(quiet.basins);
  });
});

describe('the stage', () => {
  it('leaves its input unchanged, and no planet’s mass or orbit moves (S13-4, S14-2)', () => {
    const ws = handMade([jupiter], { moons: [moon(1, 0.015)] });
    const copy = structuredClone(ws);
    const out = bombardmentStage(ws, rng());
    expect(ws).toEqual(copy);
    expect(out.bodies.map((b) => ({ ...b, mass: totalMass(b.mass) }))).toEqual(
      ws.bodies.map((b) => ({ ...b, mass: totalMass(b.mass) })),
    );
    expect(bombardmentStage(ws, rng())).toEqual(out);
  });

  it('each body has its own streams: more planets or moons change no other body', () => {
    // Under the same rate: another planet changes what is left of the disk beyond the last.
    const impactRate = { leftovers: 1, asteroids: 0, comets: 1 };
    const stage = (ws: WorkingSystem, k: number) =>
      strikeBodies(strikePlanets(deliverWater({ ...ws, impactRate }, rng(k)), rng(k)), rng(k));
    const fourth = planet(4, 'icy', 8, 2);
    for (const k of seeds.slice(0, 50)) {
      const few = stage(handMade([fourth]), k);
      const more = [fourth, planet(3, 'icy', 20, 1)];
      const many = stage(handMade(more, { moons: [moon(1, 0.015)] }), k);
      for (const id of ['gen-p1', 'gen-p2', 'gen-p4']) {
        expect(many.impacts[id]).toEqual(few.impacts[id]);
        expect(many.bombarded[id]).toEqual(few.bombarded[id]);
        expect(many.history[id]).toEqual(few.history[id]);
      }
      expect(many.bodies.slice(0, 3)).toEqual(few.bodies);
    }
  });

  it('keeps each history oldest first', () => {
    for (const k of seeds.slice(0, 50)) {
      for (const entries of Object.values(bombardmentStage(handMade(), rng(k)).history)) {
        const times = entries.map((h) => h.time);
        expect(times).toEqual([...times].sort((p, q) => p - q));
      }
    }
  });

  it('needs the star and disk', () => {
    expect(() => bombardmentStage(emptyWorkingSystem('b'), rng())).toThrow(/stage 2/);
  });
});
