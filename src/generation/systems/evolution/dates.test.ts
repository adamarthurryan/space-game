/** Events dated inside a step (step 16c of sprint 16c): when they really happened, whatever the steps. */
import { describe, expect, it } from 'vitest';
import { createRng } from '../../../foundation/math/rng';
import { emptyWorkingSystem, STAGES } from '../generate';
import { stageRng } from '../seed';
import type { HistoryEntry } from '../../../model/system/record';
import type { WorkingSystem } from '../types';
import { evolveAll, evolveBody, stepContexts } from './evolve';
import { interiorHeat, lastHeld, VOLCANIC_HEAT } from './processes';
import { replay } from './replay';
import { DRIFT_EVENT, RULES } from './rules';
import { PLATES_HEAT } from './rules/interior';
import { startingValues } from './state';
import { DISK, EARTH, evolveMade, fixedOf, MARS, MOON, SUN, TITAN, type Made } from './testBodies';

const VENUS: Made = { ...EARTH, mass: 0.815, radius: 0.949, a: 0.723 };
const EUROPA: Made = { mass: 0.008, radius: 0.245, a: 5.2, water: 0.08, role: 'moon' };
/** A sub-Neptune that sunlight strips. */
const SUB_NEPTUNE: Made = { mass: 4, radius: 1.5, a: 0.12, envelope: 0.01 };

/** Rules whose chances don’t go by the step, so that runs with other steps can be compared. */
const STEADY = RULES.filter((r) => r.id !== 'plates-began');
/** Each step cut in 4: 117 steps for the 30. */
const FINER = 4;
const dated = (entries: readonly HistoryEntry[]) => entries.filter((e) => e.event !== DRIFT_EVENT);

describe('dates inside a step (step 16c)', () => {
  it('finds when a condition stopped holding', () => {
    expect(lastHeld((t) => t < 12.34, 10, 20)).toBeCloseTo(12.34, 4);
  });

  it('are where the laws cross, not at a step’s end', () => {
    const { entries, values, fixed, contexts } = evolveMade(MARS, { rules: STEADY });
    const ended = entries.find((e) => e.event === 'volcanism-ended')!;
    expect(values.volcanicEnd).toBe(ended.time);
    expect(interiorHeat(fixed, ended.time)).toBeCloseTo(VOLCANIC_HEAT, 5);
    const steps = new Set(contexts.map((c) => c.time));
    for (const e of dated(entries)) expect(steps.has(e.time), e.event).toBe(false);
  });

  it.each([
    ['Earth', EARTH],
    ['Venus', VENUS],
    ['Mars', MARS],
    ['the Moon', MOON],
    ['Europa', EUROPA],
    ['Titan', TITAN],
    ['a stripped sub-Neptune', SUB_NEPTUNE],
  ])('hardly depend on the steps’ length: %s', (_, made) => {
    const coarse = evolveMade(made, { rules: STEADY, episodes: [] });
    const fine = evolveMade(made, { rules: STEADY, episodes: [], finer: FINER });
    expect(fine.contexts).toHaveLength((coarse.contexts.length - 1) * FINER + 1);
    // But for air past the shoreline that volcanoes still fill: `keepingAir` adds, then takes.
    // The first of each event: seas on the brink of boiling may do it twice.
    const shared = (r: typeof fine) =>
      dated(r.entries).filter(
        (e, k, all) =>
          !/^air-|^polar-ice/.test(e.event) && all.findIndex((x) => x.event === e.event) === k,
      );
    const names = (r: typeof fine) => shared(r).map((e) => e.event);
    const often = (names: string[]) => names.filter((n) => n !== 'water-condensed');
    expect(often(names(fine))).toEqual(often(names(coarse)));
    shared(coarse).forEach((e) => {
      const other = shared(fine).find((x) => x.event === e.event)!.time;
      expect(Math.abs(e.time / other - 1), `${e.event} ${e.time} ${other}`).toBeLessThan(0.15);
    });
    const warmth = coarse.values.surfaceTemperature / fine.values.surfaceTemperature;
    expect(Math.abs(warmth - 1)).toBeLessThan(0.1);
    const wet = fine.values.wetYears;
    expect(Math.abs(coarse.values.wetYears - wet)).toBeLessThanOrEqual(0.1 * wet);
  });

  it('hardly depend on it over generated systems either', () => {
    const off: number[] = [];
    let missed = 0;
    for (let k = 1; k <= 40; k++) {
      const seed = `seed-${k}`;
      let ws: WorkingSystem = emptyWorkingSystem(seed);
      for (const [name, stage] of STAGES.slice(0, -1)) ws = stage(ws, stageRng(seed, name));
      const run = (finer?: number) =>
        evolveAll(ws, stageRng(seed, 'evolution'), STEADY, undefined, finer);
      const fine = run(FINER);
      for (const [id, { entries }] of run()) {
        const others = fine.get(id)!.entries;
        for (const event of new Set(entries.map((e) => e.event))) {
          if (/^air-|^polar-ice|^present-day/.test(event)) continue;
          const a = entries.filter((e) => e.event === event);
          const b = others.filter((e) => e.event === event);
          if (a.length !== b.length) missed++;
          else a.forEach((e, i) => off.push(Math.abs(e.time / b[i]!.time - 1)));
        }
      }
    }
    off.sort((p, q) => p - q);
    expect(off.length).toBeGreaterThan(1000);
    expect(missed / off.length).toBeLessThan(0.02);
    expect(off[Math.floor(off.length / 2)]).toBeLessThan(0.001);
    expect(off[Math.floor(off.length * 0.95)]).toBeLessThan(0.1);
  });

  it('come in order, in the body’s time, and replay to its last state', () => {
    for (const made of [EARTH, VENUS, MARS, MOON, EUROPA, TITAN, SUB_NEPTUNE]) {
      for (const formedTime of [1e6, 3.3e7, 6e8]) {
        for (let k = 0; k < 10; k++) {
          const late = { ...made, formedTime };
          const { entries, start, values } = evolveMade(late, { rules: RULES, seed: `s${k}` });
          let last = Math.max(formedTime, DISK.lifetime);
          for (const e of dated(entries)) {
            // In time order, not before the body was in place, and before today.
            expect(e.time, e.event).toBeGreaterThanOrEqual(last);
            expect(e.time, e.event).toBeLessThan(SUN.age);
            last = e.time;
          }
          expect(replay(start, entries)).toEqual(values);
        }
      }
    }
  });

  it('a disk that outlasts the first step holds a body’s first events to that step’s end', () => {
    const contexts = stepContexts(SUN, { disk: { ...DISK, lifetime: 1.9e7 } });
    const fixed = fixedOf(MARS);
    const body = { id: 'test', fixed, values: startingValues(fixed, SUN) };
    const { entries } = evolveBody(body, contexts, createRng('x'), RULES);
    expect(entries[0]!.time).toBe(contexts[0]!.time);
    for (const [k, e] of entries.entries()) {
      expect(e.time).toBeLessThanOrEqual(SUN.age);
      if (k > 0) expect(e.time).toBeGreaterThanOrEqual(entries[k - 1]!.time);
    }
  });

  it('plates begin at a date drawn inside the step, not while the crust founders', () => {
    let began = 0;
    for (let k = 0; k < 40; k++) {
      const { entries, contexts, fixed } = evolveMade(EARTH, { rules: RULES, seed: `p${k}` });
      const on = entries.find((e) => e.event === 'plates-began');
      if (!on) continue;
      began++;
      expect(contexts.some((c) => c.time === on.time)).toBe(false);
      expect(interiorHeat(fixed, on.time)).toBeGreaterThan(PLATES_HEAT);
      const overturns = entries.filter((e) => /^overturn-/.test(e.event) && e.time <= on.time);
      expect(overturns.at(-1)?.event ?? 'overturn-ended').toBe('overturn-ended');
    }
    expect(began).toBeGreaterThan(20);
  });
});
