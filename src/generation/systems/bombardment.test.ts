import { describe, expect, it } from 'vitest';
import { createRng } from '../../foundation/math/rng';
import {
  bombardmentStage,
  COLD_GIANT_WATER_BOOST,
  CRATER_KM,
  deliverWater,
  drawImpacts,
  GRAND_TACK_WATER_BOOST,
  MAX_IMPACTS,
  MAX_WATER_SHARE,
  strikeMoons,
  strikePlanets,
  swapRockForWater,
  waterBoost,
  WATER_SHARE,
} from './bombardment';
import { starFor } from './cloud';
import { iceLinesFor } from './disk';
import { emptyWorkingSystem } from './generate';
import { settledTime } from './history';
import { radiusOf, smallRadiusKm, totalMass } from './physical';
import type { Ingredient, WorkingBody, WorkingMoon, WorkingSystem } from './types';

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
      expect(strikePlanets(drifted, rng()).impacts).toEqual(strikePlanets(base, rng()).impacts);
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

describe('large impacts (S14-8)', () => {
  it('0 to 3 per body, dated and sized within the limits, most in the first billion years', () => {
    const counts = [0, 0, 0, 0];
    const times: number[] = [];
    for (const k of seeds) {
      const hits = drawImpacts(rng(k), 6371, LIFETIME, sun.age);
      expect(hits.length).toBeLessThanOrEqual(MAX_IMPACTS);
      counts[hits.length]!++;
      times.push(...hits.map((h) => h.time));
      expect(hits.map((h) => h.time)).toEqual(hits.map((h) => h.time).sort((p, q) => p - q));
      for (const { time, craterKm } of hits) {
        expect(time).toBeGreaterThanOrEqual(LIFETIME);
        expect(time).toBeLessThanOrEqual(sun.age);
        expect(craterKm).toBeGreaterThanOrEqual(CRATER_KM[0]);
        expect(craterKm).toBeLessThanOrEqual(CRATER_KM[1]);
      }
    }
    for (const c of counts) expect(c / seeds.length).toBeGreaterThan(0.15);
    const early = times.filter((t) => t < 1e9).length / times.length;
    expect(early).toBeGreaterThan(0.8);
    expect(early).toBeLessThan(1);
  });

  it('a crater is never wider than its body’s radius', () => {
    for (const k of seeds) {
      for (const radius of [80, 300]) {
        for (const { craterKm } of drawImpacts(rng(k), radius, 0, 1e9)) {
          expect(craterKm).toBeLessThanOrEqual(radius);
        }
      }
    }
  });

  it('hits solid planets only, and logs what it records', () => {
    const ws = handMade([jupiter, planet(4, 'icy', 8, 2), planet(5, 'ice-giant', 15, 14, 1.5)]);
    const hit = new Set<string>();
    for (const k of seeds.slice(0, 50)) {
      const out = strikePlanets(ws, rng(k));
      expect(out.bodies).toEqual(ws.bodies);
      for (const [id, impacts] of Object.entries(out.impacts)) {
        hit.add(id);
        const logged = out.history[id]!.filter((h) => h.event === 'large-impact');
        expect(logged.map((h) => ({ time: h.time, craterKm: h.data!['craterKm'] }))).toEqual(
          impacts,
        );
        expect(impacts.length).toBeGreaterThan(0);
      }
    }
    expect([...hit].sort()).toEqual(['gen-p1', 'gen-p2', 'gen-p4']);
  });

  it('hits moons above the major-body mass only', () => {
    // About 9 × 10²² kg, and 6 × 10¹⁸ kg.
    const ws = handMade([jupiter], { moons: [moon(1, 0.015), moon(2, 1e-6)] });
    const hit = new Set<string>();
    for (const k of seeds.slice(0, 50)) {
      const { impacts } = strikeMoons(ws, rng(k));
      for (const [id, list] of Object.entries(impacts)) {
        hit.add(id);
        for (const i of list) expect(i.craterKm).toBeLessThan(smallRadiusKm(ws.moons[0]!.mass));
      }
    }
    expect([...hit]).toEqual(['gen-p3-m1']);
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
    for (const k of seeds.slice(0, 50)) {
      const few = bombardmentStage(handMade([planet(4, 'icy', 8, 2)]), rng(k));
      const many = bombardmentStage(
        handMade([planet(4, 'icy', 8, 2), planet(5, 'icy', 20, 1)], { moons: [moon(1, 0.015)] }),
        rng(k),
      );
      for (const id of ['gen-p1', 'gen-p2', 'gen-p4']) {
        expect(many.impacts[id]).toEqual(few.impacts[id]);
        expect(many.history[id]).toEqual(few.history[id]);
      }
      expect(many.bodies.slice(0, 3)).toEqual(few.bodies);
      // Water, or more of it, doesn't move an impact.
      const dry = strikePlanets(handMade([planet(4, 'icy', 8, 2)]), rng(k));
      expect(dry.impacts['gen-p4']).toEqual(few.impacts['gen-p4']);
      expect(dry.impacts['gen-p1']?.map((i) => i.time)).toEqual(
        few.impacts['gen-p1']?.map((i) => i.time),
      );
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
