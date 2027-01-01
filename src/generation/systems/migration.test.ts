import { describe, expect, it } from 'vitest';
import { createRng, next } from '../../foundation/math/rng';
import { starFor } from './cloud';
import { ECCENTRICITY_SCALE, MIN_PLANETS, totalOf } from './cores';
import { iceLinesFor } from './disk';
import { emptyWorkingSystem } from './generate';
import {
  applyMigration,
  CHAIN_WIDE,
  chooseMigration,
  drawBodyMigration,
  drawMigration,
  ejects,
  migrationPossible,
  migrationStage,
  FEW_PLANETS_E_SCALE,
  MAX_E,
  resolvePairs,
  ROUND_E,
  roundCloseOrbits,
  settleEccentricities,
  type MigrationDraws,
} from './migration';
import { bodyRng, stageRng } from './seed';
import { MIN_ORBIT_GAP_HILL, mutualHillRadius, spacingViolations } from './spacing';
import type { Ingredient, MigrationKind } from '../../model/system/record';
import type { WorkingBody, WorkingSystem } from './types';

const sun = starFor('G', 1, 4.6e9, 1, 1);
const LIFETIME = 5e6;

const body = (
  n: number,
  kind: WorkingBody['kind'],
  a: number,
  solids: number,
  gas = 0,
): WorkingBody => {
  const mass: Record<Ingredient, number> = {
    iron: solids * 0.3,
    rock: solids * 0.7,
    water: 0,
    ices: 0,
    gas,
  };
  return { id: `gen-p${n}`, kind, mass, a, e: 0.02, i: 0.01, formedAt: a, formedTime: 1e5 };
};

/** A hand-made working system: three rocky planets, a Jupiter and an ice giant. */
const handMade = (bodies?: WorkingBody[]): WorkingSystem => {
  const list = bodies ?? [
    body(1, 'rocky', 0.4, 0.5),
    body(2, 'rocky', 0.7, 1),
    body(3, 'rocky', 1.2, 2),
    body(4, 'gas-giant', 5, 10, 290),
    body(5, 'ice-giant', 15, 14, 1.5),
  ];
  const history = Object.fromEntries(
    list.map((b) => [b.id, [{ stage: 'cores' as const, time: b.formedTime, event: 'formed' }]]),
  );
  return {
    ...emptyWorkingSystem('m'),
    star: sun,
    disk: {
      mass: 0.015,
      lifetime: LIFETIME,
      innerEdge: 0.05,
      outerEdge: 50,
      iceLines: iceLinesFor(1),
    },
    bodies: list,
    history,
  };
};

const D = handMade().disk!;

const draws = (over: Partial<MigrationDraws> = {}): MigrationDraws => ({
  u: 0.99,
  chainStart: 1.4,
  hotA: 0.06,
  tackTurn: 0.3,
  tackFinal: 1,
  ...over,
});

const spaced = (ws: WorkingSystem) =>
  spacingViolations(
    ws.bodies.map((b) => ({ a: b.a, mass: totalOf(b.mass) })),
    ws.star!.mass,
  );
const events = (ws: WorkingSystem, id: string) => ws.history[id]!.map((h) => h.event);
const find = (ws: WorkingSystem, id: string) => ws.bodies.find((b) => b.id === id);
const allMass = (ws: WorkingSystem) =>
  [...ws.bodies, ...ws.removed.filter((b) => events(ws, b.id).includes('ejected'))]
    .map((b) => totalOf(b.mass))
    .reduce((x, y) => x + y, 0);

describe('choosing the event (S13-19)', () => {
  it('follows the odds, and falls back to none where the event cannot happen', () => {
    const ws = handMade();
    expect(chooseMigration('G', D, ws.bodies, 0.01)).toBe('compact-chain');
    expect(chooseMigration('G', D, ws.bodies, 0.1)).toBe('hot-giant');
    expect(chooseMigration('G', D, ws.bodies, 0.4)).toBe('grand-tack');
    expect(chooseMigration('G', D, ws.bodies, 0.9)).toBe('none');
    // A giant with nothing beyond it can't clear the inner system: that would leave one planet.
    const outerGiant = handMade().bodies.slice(0, 4);
    expect(migrationPossible(outerGiant, D, 'hot-giant')).toBe(false);
    expect(chooseMigration('G', D, outerGiant, 0.1)).toBe('none');
    // Without a giant only a chain can happen, and it is commoner round M dwarfs.
    const rocky = handMade().bodies.slice(0, 3);
    expect(chooseMigration('K', D, rocky, 0.4)).toBe('none');
    expect(chooseMigration('M', D, rocky, 0.4)).toBe('compact-chain');
  });
});

describe('each event on a hand-made system (S13-19)', () => {
  it('none changes nothing', () => {
    const ws = handMade();
    expect(applyMigration(ws, 'none', draws(), createRng('m'))).toEqual({
      ...ws,
      migration: 'none',
    });
  });

  it('a compact chain drifts inward and locks into a chain, inside the first giant', () => {
    const ws = applyMigration(handMade(), 'compact-chain', draws(), createRng('m'));
    expect(ws.migration).toBe('compact-chain');
    expect(ws.migrationGiant).toBeUndefined();
    const [p1, p2, p3, p4, p5] = ws.bodies;
    expect(p1!.a).toBeCloseTo(0.05 * 1.4, 12);
    for (const [b, from] of [
      [p2!, 0.7],
      [p3!, 1.2],
    ] as const) {
      expect(b.a).toBeLessThan(from);
      expect(events(ws, b.id)).toContain('migrated');
    }
    // Each a little wide of a small ratio, by its own draw (step 16d of sprint 16c).
    const wide = [p2!.a / p1!.a, p3!.a / p2!.a].map((r) => {
      const over = [5 / 4, 4 / 3, 3 / 2, 5 / 3, 2].map((p) => r ** 1.5 / p - 1);
      return over.find((x) => x > CHAIN_WIDE[0] && x < CHAIN_WIDE[1]);
    });
    expect(wide).not.toContain(undefined);
    expect(wide[0]).not.toBe(wide[1]);
    expect(p4!.a).toBe(5);
    expect(p5!.a).toBe(15);
    expect(spaced(ws)).toEqual([]);
    expect(ws.removed).toEqual([]);
  });

  it('a hot giant settles close in and clears the planets inside it', () => {
    const before = handMade();
    const ws = applyMigration(before, 'hot-giant', draws(), createRng('m'));
    expect(ws.migrationGiant).toBe('gen-p4');
    expect(ws.bodies.map((b) => b.id)).toEqual(['gen-p4', 'gen-p5']);
    const giant = ws.bodies[0]!;
    expect(giant.a).toBe(0.06);
    expect(giant.formedAt).toBe(5);
    expect(ws.removed.map((b) => b.id)).toEqual(['gen-p1', 'gen-p2', 'gen-p3']);
    // Close in the giant swallows what it meets; farther out it throws it out (Safronov).
    expect(events(ws, 'gen-p1')).toContain('collided');
    expect(events(ws, 'gen-p3')).toContain('ejected');
    expect(events(ws, 'gen-p4')).toContain('absorbed');
    expect(allMass(ws)).toBeCloseTo(allMass(before), 9);
    // The survivor is stirred.
    const p5 = find(ws, 'gen-p5')!;
    const d = drawBodyMigration(bodyRng(createRng('m'), 'gen-p5'));
    expect(p5.e).toBeCloseTo(Math.hypot(0.02, d.eKick), 12);
    expect(p5.i).toBeCloseTo(Math.hypot(0.01, d.iKick), 12);
    expect(events(ws, 'gen-p5')).toContain('stirred');
  });

  it('a grand tack moves a giant in and out, and thins the planets near its path', () => {
    const rng = createRng('m');
    const ws = applyMigration(handMade(), 'grand-tack', draws({ tackFinal: 1.1 }), rng);
    expect(ws.migrationGiant).toBe('gen-p4');
    const giant = find(ws, 'gen-p4')!;
    expect(giant.a).toBeCloseTo(5.5, 12);
    expect(events(ws, 'gen-p4')).toContain('tacked');
    // Near the path: from 0.7 × the turning point (1.05 AU) to where it formed. p3 only.
    const thinned = drawBodyMigration(bodyRng(rng, 'gen-p3')).thin < 0.6;
    expect(find(ws, 'gen-p3') === undefined).toBe(thinned);
    expect(find(ws, 'gen-p1')).toBeDefined();
    expect(find(ws, 'gen-p2')).toBeDefined();
    for (const b of ws.bodies.filter((x) => x !== giant)) {
      expect(events(ws, b.id)).toContain('stirred');
    }
  });

  it('a grand tack spares planets so that at least two remain', () => {
    const two = handMade([body(1, 'rocky', 1.3, 1), body(2, 'gas-giant', 5, 10, 290)]);
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const ws = applyMigration(two, 'grand-tack', draws(), createRng(seed));
      expect(ws.bodies.length).toBe(MIN_PLANETS);
    }
  });

  it('refuses an event the system cannot have, and leaves its input unchanged (S13-4)', () => {
    const input = handMade();
    const copy = structuredClone(input);
    for (const kind of ['none', 'compact-chain', 'hot-giant', 'grand-tack'] as MigrationKind[]) {
      applyMigration(input, kind, draws(), createRng('m'));
      resolvePairs(applyMigration(input, kind, draws(), createRng('m')));
    }
    expect(input).toEqual(copy);
    expect(() =>
      applyMigration(handMade(handMade().bodies.slice(0, 4)), 'hot-giant', draws(), createRng('m')),
    ).toThrow(/can't happen/);
  });
});

describe('resolving pairs too close (S13-20)', () => {
  it('two small planets too close collide: the smaller merges into the larger', () => {
    const ws = resolvePairs(
      handMade([body(1, 'rocky', 1, 1), body(2, 'rocky', 1.01, 2), body(3, 'rocky', 3, 1)]),
    );
    expect(ws.bodies.map((b) => b.id)).toEqual(['gen-p2', 'gen-p3']);
    expect(totalOf(find(ws, 'gen-p2')!.mass)).toBeCloseTo(3, 12);
    expect(find(ws, 'gen-p2')!.mass.iron).toBeCloseTo(0.9, 12);
    expect(ws.removed.map((b) => b.id)).toEqual(['gen-p1']);
    expect(events(ws, 'gen-p1')).toEqual(['formed', 'collided']);
    expect(ws.history['gen-p1']!.at(-1)!.data).toEqual({ by: 'gen-p2' });
    expect(events(ws, 'gen-p2')).toEqual(['formed', 'absorbed']);
    expect(spaced(ws)).toEqual([]);
  });

  it('a small planet too close to a giant far out is thrown out', () => {
    const before = handMade([
      body(1, 'rocky', 1, 1),
      body(2, 'gas-giant', 5, 10, 290),
      body(3, 'rocky', 5.3, 1),
    ]);
    expect(ejects(before.bodies[1]!, 5.3, 1)).toBe(true);
    const ws = resolvePairs(before);
    expect(ws.bodies.map((b) => b.id)).toEqual(['gen-p1', 'gen-p2']);
    expect(totalOf(find(ws, 'gen-p2')!.mass)).toBe(300);
    expect(events(ws, 'gen-p3')).toEqual(['formed', 'ejected']);
    expect(ws.removed[0]!.a).toBe(5.3);
  });

  it('in a system of two, the outer is pushed out instead', () => {
    const ws = resolvePairs(handMade([body(1, 'rocky', 1, 1), body(2, 'rocky', 1.01, 2)]));
    expect(ws.bodies.length).toBe(2);
    expect(events(ws, 'gen-p2')).toEqual(['formed', 'scattered']);
    expect(spaced(ws)).toEqual([]);
  });

  it('a well-spaced system is left alone', () => {
    const ws = handMade();
    expect(resolvePairs(ws)).toEqual(ws);
  });
});

describe('stage 4 (S13-19, S13-20)', () => {
  it('needs the star and disk, and is deterministic', () => {
    expect(() => migrationStage(emptyWorkingSystem('m'), createRng('m'))).toThrow(/stages 1, 2/);
    const a = migrationStage(handMade(), stageRng('s', 'migration'));
    expect(migrationStage(handMade(), stageRng('s', 'migration'))).toEqual(a);
  });

  it("a body's draws come from its own stream (S13-3)", () => {
    const used = stageRng('s', 'migration');
    for (let k = 0; k < 10; k++) next(used);
    expect(drawBodyMigration(bodyRng(used, 'gen-p2'))).toEqual(
      drawBodyMigration(bodyRng(stageRng('s', 'migration'), 'gen-p2')),
    );
    // The stage's own draws come first and don't depend on the bodies.
    expect(drawMigration(stageRng('s', 'migration'))).toEqual(
      drawMigration(stageRng('s', 'migration')),
    );
  });
});

describe('settling the eccentricities (step 7b of sprint 15)', () => {
  const gapInHill = (p: WorkingBody, q: WorkingBody) =>
    (q.a * (1 - q.e) - p.a * (1 + p.e)) /
    mutualHillRadius(p.a, totalOf(p.mass), q.a, totalOf(q.mass), 1);

  it('damps both eccentricities of a pair whose orbits come too close, by one factor, moving nothing', () => {
    const p = { ...body(1, 'rocky', 1, 1), e: 0.2 };
    const q = { ...body(2, 'rocky', 1.2, 1), e: 0.2 };
    const near = mutualHillRadius(1, 1, 1.2, 1, 1);
    expect(0.2 / near).toBeGreaterThan(12); // the spacing rule holds between the a
    const ws = settleEccentricities({ ...handMade([p, q]), migration: 'compact-chain' });
    const [p2, q2] = ws.bodies;
    expect([p2!.a, q2!.a]).toEqual([1, 1.2]);
    expect(gapInHill(p2!, q2!)).toBeCloseTo(MIN_ORBIT_GAP_HILL, 9);
    expect(p2!.e / q2!.e).toBeCloseTo(1, 12);
    expect(p2!.e).toBeLessThan(0.2);
  });

  it('leaves well-separated orbits alone, and one pass settles a row', () => {
    const ws0 = { ...handMade(), migration: 'grand-tack' as const };
    expect(settleEccentricities(ws0).bodies).toEqual(ws0.bodies);
    const row = [0.5, 0.62, 0.76, 0.93].map((a, k) => ({ ...body(k + 1, 'rocky', a, 1), e: 0.25 }));
    const ws = settleEccentricities({ ...handMade(row), migration: 'compact-chain' });
    for (let k = 1; k < ws.bodies.length; k++) {
      expect(gapInHill(ws.bodies[k - 1]!, ws.bodies[k]!)).toBeGreaterThanOrEqual(
        MIN_ORBIT_GAP_HILL * (1 - 1e-9),
      );
    }
  });

  it('widens a quiet system of few planets, not one an event disturbed', () => {
    const few = [body(1, 'rocky', 0.5, 1), body(2, 'gas-giant', 5, 10, 290)];
    const quiet = settleEccentricities({ ...handMade(few), migration: 'none' });
    expect(quiet.bodies[0]!.e).toBeCloseTo((0.02 * FEW_PLANETS_E_SCALE) / ECCENTRICITY_SCALE, 12);
    const wild = [{ ...few[0]!, e: 0.2 }, few[1]!];
    expect(settleEccentricities({ ...handMade(wild), migration: 'none' }).bodies[0]!.e).toBe(MAX_E);
    const chain = settleEccentricities({ ...handMade(few), migration: 'compact-chain' });
    expect(chain.bodies[0]!.e).toBe(0.02);
  });
});

describe('tides round close-in orbits (decision 643)', () => {
  const sunAge = sun.age;

  it('rounds a close planet, damps one farther out in part, and leaves far ones to the bit', () => {
    const list = [
      { ...body(1, 'rocky', 0.03, 1), e: 0.1 },
      { ...body(2, 'rocky', 0.12, 1), e: 0.1 },
      { ...body(3, 'rocky', 1, 1), e: 0.1 },
      { ...body(4, 'gas-giant', 5, 10, 290), e: 0.05 },
    ];
    const before = handMade(list);
    const ws = roundCloseOrbits(before);
    const [p1, p2, p3, p4] = ws.bodies;
    expect(p1!.e).toBe(0);
    expect(p2!.e).toBeGreaterThan(ROUND_E);
    expect(p2!.e).toBeLessThan(0.1 * 0.99);
    expect(p3).toBe(before.bodies[2]);
    expect(p4).toBe(before.bodies[3]);
    expect(ws.bodies.map((b) => b.a)).toEqual(list.map((b) => b.a));
    // Logged, with e before and after, dated within the star's age.
    for (const p of [p1!, p2!]) {
      const last = ws.history[p.id]!.at(-1)!;
      expect(last).toMatchObject({
        stage: 'migration',
        event: 'rounded',
        data: { from: 0.1, to: p.e },
      });
      expect(last.time).toBeLessThanOrEqual(sunAge);
    }
    expect(events(ws, 'gen-p3')).not.toContain('rounded');
    // The input is unchanged.
    expect(before.bodies.map((b) => b.e)).toEqual([0.1, 0.1, 0.1, 0.05]);
  });

  it('a hot giant is left to the tides: no fixed damping, rounded close in', () => {
    const hot = applyMigration(handMade(), 'hot-giant', draws({ hotA: 0.03 }), createRng('m'));
    expect(hot.bodies[0]!.e).toBe(0.02);
    expect(roundCloseOrbits(hot).bodies[0]!.e).toBe(0);
  });
});
