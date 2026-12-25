import { describe, expect, it } from 'vitest';
import { createRng, next } from '../../foundation/math/rng';
import { starFor } from './cloud';
import {
  coreOutcome,
  coresStage,
  CRITICAL_CORE_MASS,
  drawCore,
  drawMakeUp,
  LATE_SOLIDS_MAX,
  limitedSolids,
  planetId,
  totalOf,
  type CoreDraws,
  type CoreOutcome,
} from './cores';
import { iceLinesFor } from './disk';
import { emptyWorkingSystem, runStages } from './generate';
import { bodyRng, stageRng } from './seed';
import { spacingViolations } from './spacing';
import type { DiskFacts, WorkingSystem } from './types';

describe('limitedSolids', () => {
  it('leaves a light core alone, and holds a heavy one below the ceiling, still rising', () => {
    expect(limitedSolids(3)).toBe(3);
    expect(limitedSolids(CRITICAL_CORE_MASS)).toBe(CRITICAL_CORE_MASS);
    expect(limitedSolids(CRITICAL_CORE_MASS + 0.01)).toBeCloseTo(CRITICAL_CORE_MASS + 0.01, 4);
    expect(limitedSolids(100)).toBeGreaterThan(limitedSolids(50));
    expect(limitedSolids(1e4)).toBeLessThan(CRITICAL_CORE_MASS + LATE_SOLIDS_MAX);
  });

  it('keeps ice giants the size of ice giants in the heaviest disks (seed-1864 made 1,763 M⊕)', () => {
    for (const seed of ['seed-1864', 'seed-1516', 'seed-2877', 'seed-4393']) {
      const giants = runStages(seed).bodies.filter((b) => b.kind === 'ice-giant');
      for (const b of giants) expect(totalOf(b.mass), `${seed} ${b.id}`).toBeLessThan(75);
    }
  });
});

const sun = starFor('G', 1, 4.6e9, 1, 1);
const disk = (over: Partial<DiskFacts> = {}): DiskFacts => ({
  mass: 0.015,
  lifetime: 5e6,
  innerEdge: 0.05,
  outerEdge: 50,
  iceLines: iceLinesFor(1),
  ...over,
});
const solarWs = (over: Partial<DiskFacts> = {}): WorkingSystem => ({
  ...emptyWorkingSystem('c'),
  star: sun,
  disk: disk(over),
});

/** Plain draws: median everything. */
const draws = (over: Partial<CoreDraws> = {}): CoreDraws => ({
  gapRatio: 1.7,
  firstOffset: 1,
  efficiency: 1,
  growth: 1,
  ironShare: 0.32,
  iceSpread: 1,
  giantMass: 1,
  iceGiantGas: 0.1,
  e: 0.03,
  i: 0.01,
  ...over,
});

describe('a core at a place (S13-17, S13-18)', () => {
  it('is rock and iron inside the water line, and icy beyond, with more ices past each line', () => {
    const inner = coreOutcome(sun, disk(), 1, draws());
    expect(inner.kind).toBe('rocky');
    expect(inner.mass.water + inner.mass.ices + inner.mass.gas).toBe(0);
    expect(inner.mass.iron / (inner.mass.iron + inner.mass.rock)).toBeCloseTo(0.32, 9);

    const d = draws({ efficiency: 0.05 }); // keep them small, so none becomes a giant
    const beyondWater = coreOutcome(sun, disk(), 4, d);
    expect(beyondWater.kind).toBe('icy');
    expect(beyondWater.mass.water).toBeGreaterThan(0);
    expect(beyondWater.mass.ices).toBe(0);
    const beyondAmmonia = coreOutcome(sun, disk(), 15, d);
    const beyondMethane = coreOutcome(sun, disk(), 90, d);
    const iceShare = (o: CoreOutcome) => o.mass.ices / (o.mass.iron + o.mass.rock);
    expect(iceShare(beyondAmmonia)).toBeGreaterThan(0);
    expect(iceShare(beyondMethane)).toBeGreaterThan(iceShare(beyondAmmonia));
  });

  it('is heavier in a heavier, more metal-rich disk', () => {
    const base = totalOf(coreOutcome(sun, disk(), 1, draws()).mass);
    expect(totalOf(coreOutcome(sun, disk({ mass: 0.03 }), 1, draws()).mass)).toBeCloseTo(
      2 * base,
      9,
    );
    const rich = starFor('G', 1, 4.6e9, 2, 1);
    expect(totalOf(coreOutcome(rich, disk(), 1, draws()).mass)).toBeCloseTo(2 * base, 9);
  });

  it('passing the critical mass while gas remains makes a gas giant; late, an ice giant', () => {
    const big = draws({ efficiency: 4 });
    const early = coreOutcome(sun, disk({ lifetime: 1e7 }), 5, big);
    expect(early.kind).toBe('gas-giant');
    expect(early.mass.gas).toBeGreaterThan(totalOf(early.mass) / 2);
    expect(early.criticalTime).toBeLessThan(1e7);

    const late = coreOutcome(sun, disk({ lifetime: 1e7 }), 5, { ...big, growth: 60 });
    expect(late.kind).toBe('ice-giant');
    expect(late.criticalTime).toBeGreaterThan(1e7);
    const solids = totalOf(late.mass) - late.mass.gas;
    expect(solids).toBeGreaterThanOrEqual(CRITICAL_CORE_MASS);
    expect(late.mass.gas / solids).toBeCloseTo(0.1, 9);

    // A late heavy core with no ice stays a bare rocky world.
    const dry = coreOutcome(
      sun,
      disk({ lifetime: 1e5 }),
      2,
      draws({ efficiency: 15, growth: 100 }),
    );
    expect(totalOf(dry.mass)).toBeGreaterThan(CRITICAL_CORE_MASS);
    expect(dry.kind).toBe('rocky');
  });

  it('cores far out stop part-grown', () => {
    const near = coreOutcome(sun, disk(), 5, draws({ efficiency: 0.1 }));
    const far = coreOutcome(sun, disk(), 45, draws({ efficiency: 0.1 }));
    expect(totalOf(far.mass)).toBeLessThan(totalOf(near.mass));
  });
});

describe('stage 3, the cores (S13-16 to S13-18)', () => {
  it('places cores outward from the inner edge, spaced by the rule, with IDs in order', () => {
    const ws = coresStage(solarWs(), createRng('c'));
    expect(ws.bodies.length).toBeGreaterThanOrEqual(2);
    expect(ws.bodies.map((b) => b.id)).toEqual(ws.bodies.map((_, k) => planetId(k + 1)));
    let last = 0.05;
    for (const b of ws.bodies) {
      expect(b.a).toBeGreaterThan(last);
      expect(b.a).toBeLessThanOrEqual(50);
      expect(b.formedAt).toBe(b.a);
      last = b.a;
    }
    const spaced = ws.bodies.map((b) => ({ a: b.a, mass: totalOf(b.mass) }));
    expect(spacingViolations(spaced, 1)).toEqual([]);
  });

  it('logs each body: formed, and became a giant if it did (S13-6)', () => {
    for (const seed of ['h1', 'h2', 'h3', 'h4']) {
      const ws = runStages(seed);
      for (const b of ws.bodies) {
        const events = ws.history[b.id]!.map((h) => h.event);
        expect(events[0]).toBe('formed');
        if (b.kind === 'gas-giant') expect(events).toContain('became-gas-giant');
        if (b.kind === 'ice-giant') expect(events).toContain('became-ice-giant');
        for (const h of ws.history[b.id]!) {
          expect(['cores', 'migration', 'bombardment']).toContain(h.stage);
          expect(JSON.parse(JSON.stringify(h))).toEqual(h);
        }
      }
    }
  });

  it('needs the star and disk, and leaves its input unchanged (S13-4)', () => {
    expect(() => coresStage(emptyWorkingSystem('c'), createRng('c'))).toThrow(/stages 1, 2/);
    const input = solarWs();
    const copy = structuredClone(input);
    coresStage(input, createRng('c'));
    expect(input).toEqual(copy);
  });

  it('is deterministic, and draws for one body come from its own stream (S13-3)', () => {
    const rng = stageRng('s', 'cores');
    const a = coresStage(solarWs(), rng);
    expect(coresStage(solarWs(), stageRng('s', 'cores'))).toEqual(a);
    // Draws from the stage's own stream, or from one body's, change no body's draws.
    const used = stageRng('s', 'cores');
    for (let k = 0; k < 10; k++) next(used);
    const p1 = bodyRng(used, 'gen-p1');
    for (let k = 0; k < 10; k++) next(p1);
    expect(coresStage(solarWs(), used)).toEqual(a);
    expect(drawCore(bodyRng(used, 'gen-p2'))).toEqual(
      drawCore(bodyRng(stageRng('s', 'cores'), 'gen-p2')),
    );
  });
});

describe('an asteroid’s make-up (S14-20)', () => {
  it('adds up to 1, dry inside the water line and half ice or more beyond', () => {
    for (let k = 0; k < 200; k++) {
      const at = (a: number) => drawMakeUp(createRng(k), disk(), a);
      for (const a of [1, 5, 40]) expect(totalOf(at(a))).toBeCloseTo(1, 12);
      const dry = at(1);
      expect(dry.water + dry.ices + dry.gas).toBe(0);
      expect(dry.iron).toBeGreaterThanOrEqual(0.25);
      expect(dry.iron).toBeLessThanOrEqual(0.4);
      expect(at(5).water).toBeGreaterThan(0.5);
      expect(at(5).ices).toBe(0);
      expect(at(40).ices).toBeGreaterThan(0);
    }
  });
});
