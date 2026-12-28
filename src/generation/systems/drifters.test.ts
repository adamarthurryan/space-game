import { describe, expect, it } from 'vitest';
import { drifterCount, DRIFTER_SLOPE, fitStrays, rainToday, SOLAR_DRIFTERS } from './drifters';
import { planet, solar } from './evolution/testBodies';
import { bodyRate, rainAt, STEADY_RATE } from './impactRate';
import { smallMassOf, smallRadiusKm, totalMass } from './physical';
import type { WorkingSmallBody, WorkingSystem } from './types';

describe('the drifters’ number', () => {
  it('come from the rain that makes the inner planets’ craters, all of it', () => {
    const rate = {
      leftovers: 1.4,
      asteroids: 3,
      comets: 0.5,
      spike: { time: 9e8, craters: 0.02 },
    };
    const target = { a: 1, escapeSpeed: 11.2, gravity: 1 };
    for (const age of [2e8, 1e9, 1.4e9, 6e9]) {
      const parts = rainToday(rate, age);
      const whole = rainAt(bodyRate(rate, target, 1, true), age) / STEADY_RATE;
      expect(parts.leftovers + parts.asteroids + parts.comets).toBeCloseTo(whole, 9);
    }
  });

  it('go with the rain, and fall where the inner region is small', () => {
    expect(drifterCount(1, 3.3, 1)).toBeCloseTo(SOLAR_DRIFTERS, 9);
    expect(SOLAR_DRIFTERS).toBeGreaterThan(150);
    expect(SOLAR_DRIFTERS).toBeLessThan(210);
    expect(drifterCount(4, 3.3, 1)).toBeCloseTo(4 * SOLAR_DRIFTERS, 6);
    expect(drifterCount(1, 0.33, 1)).toBeCloseTo(SOLAR_DRIFTERS / 10 ** 3.5, 6);
  });
});

describe('fitStrays (step 16f of sprint 16c)', () => {
  const MAKE_UP = { iron: 0.3, rock: 0.7, water: 0, ices: 0, gas: 0 };
  const small = (id: string, group: WorkingSmallBody['group'], radius: number) => ({
    id,
    group,
    mass: smallMassOf(MAKE_UP, radius),
    a: 1.5,
    e: 0.5,
    i: 0.1,
    formedAt: 2,
    formedTime: 1e6,
  });
  /** The Solar System with these strays among a belt body and a comet, in order of creation. */
  const withStrays = (radii: readonly number[], patch: Partial<WorkingSystem> = {}) => {
    const smallBodies = [
      small('gen-a1', 'inner-belt', 300),
      ...radii.map((r, k) => small(`gen-a${k + 2}`, 'stray', r)),
      small(`gen-a${radii.length + 2}`, 'outer-belt', 500),
      small('gen-c1', 'comet', 15),
    ];
    const history = Object.fromEntries(
      smallBodies.map((b) => [
        b.id,
        [
          {
            stage: 'bombardment' as const,
            time: b.formedTime,
            event: 'formed',
            data: { a: b.formedAt, mass: totalMass(b.mass) },
          },
        ],
      ]),
    );
    return solar({ smallBodies, history, ...patch });
  };
  const strays = (ws: WorkingSystem) => ws.smallBodies.filter((b) => b.group === 'stray');
  const radii = (ws: WorkingSystem) => strays(ws).map((b) => smallRadiusKm(b.mass));

  it('holds the n-th largest stray to the n-th largest drifter, and changes nothing else', () => {
    const before = withStrays([4, 200, 2, 40]);
    const after = fitStrays(before);
    const rank = (n: number) => (SOLAR_DRIFTERS / n) ** (1 / DRIFTER_SLOPE);
    // 200 and 40 are over the largest two; 4 is under the third and 2 under the fourth.
    const expected = [4, rank(1), 2, rank(2)];
    radii(after).forEach((r, k) => expect(r).toBeCloseTo(expected[k]!, 6));
    for (const b of strays(after)) {
      const old = before.smallBodies.find((x) => x.id === b.id)!;
      expect({ ...b, mass: 0 }).toEqual({ ...old, mass: 0 });
      expect(b.mass.iron / totalMass(b.mass)).toBeCloseTo(0.3, 9);
      expect(after.history[b.id]![0]!.data!['mass']).toBe(totalMass(b.mass));
    }
    const rest = (ws: WorkingSystem) => ({
      ...ws,
      smallBodies: ws.smallBodies.filter((b) => b.group !== 'stray'),
      history: Object.fromEntries(
        Object.entries(ws.history).filter(([id]) => !strays(before).some((b) => b.id === id)),
      ),
    });
    expect(rest(after)).toEqual(rest(before));
  });

  it('leaves out those the drifters are too few for, with their history', () => {
    // A fiftieth of the comets and no belt: under one drifter over 1 km.
    const none = withStrays([200, 5], {
      belts: [],
      impactRate: { leftovers: 0, asteroids: 0, comets: 0.02 },
    });
    expect(fitStrays(none).smallBodies.map((b) => b.id)).toEqual(['gen-a1', 'gen-a4', 'gen-c1']);
    expect(Object.keys(fitStrays(none).history)).toEqual(['gen-a1', 'gen-a4', 'gen-c1']);
    // Two or three drifters keep two strays of four.
    const comets = 2.5 / drifterCount(0.2, 2.7, 1);
    const few = withStrays([5, 200, 2, 40], {
      belts: [],
      impactRate: { leftovers: 0, asteroids: 0, comets },
    });
    expect(strays(fitStrays(few)).map((b) => b.id)).toEqual(['gen-a3', 'gen-a5']);
  });

  it('changes nothing where the drifters are many, or there is no stray', () => {
    const many = withStrays([5, 90, 40], {
      impactRate: { leftovers: 1, asteroids: 1000, comets: 1 },
    });
    expect(fitStrays(many)).toBe(many);
    const without = withStrays([], { bodies: [planet('mars', 'rocky', 1.524, 0.093, 0.107)] });
    expect(fitStrays(without)).toBe(without);
  });
});
