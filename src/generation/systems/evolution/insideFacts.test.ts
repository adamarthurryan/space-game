/** The three facts of sprint 16e (S16e-8): how a field, an ocean's salt and melting follow from what made them. */

import { describe, expect, it } from 'vitest';
import { G } from '../../../foundation/math/units';
import { MAJOR_MASS_THRESHOLD_KG } from '../../../model/system/body';
import type { HistoryEntry } from '../../../model/system/record';
import { generateSystem } from '../generate';
import { dynamoOf, strengthOf, type Dynamo } from './fieldStrength';
import { onceMoltenOf, SETTING_YEARS } from './onceMolten';
import { MOLTEN_SURFACE } from './processes';
import { RULES } from './rules';
import { saltOf } from './salt';
import { EARTH, evolveMade, icyMoon, SUN } from './testBodies';

const DAY = (2 * Math.PI) / 86164;
const earthBody = { mu: 5.9722e24 * G, radius: 6371 };

describe('field strength', () => {
  const core: Dynamo = { kind: 'core', radius: 3.48e6, density: 1.1e4, flow: 0.079, work: 0.31 };
  const at = (d: Dynamo, spin = DAY) => strengthOf(d, earthBody, spin);

  it('goes as the cube root of the heat that works, and not by spin until it is slow', () => {
    // Fast, so that more heat doesn't tangle it.
    expect(at({ ...core, flow: 8 * 0.079 }, 9 * DAY) / at(core, 9 * DAY)).toBeCloseTo(2, 9);
    expect(at(core, 9 * DAY)).toBe(at(core));
    // A slow one is tangled: 0.35 of it at most is a dipole, to the 11/10.
    expect(at(core, DAY / 200) / at(core)).toBeCloseTo(0.35 ** 1.1, 9);
  });

  it('is a Sun-like 4.8 kG / 2√2 for a body like the Sun, as Reiners & Christensen have it', () => {
    const sun = { mu: 1.989e30 * G, radius: 695_700 };
    const tesla = strengthOf({ kind: 'envelope', heat: 3.828e26 }, sun, DAY);
    expect(tesla / (0.48 / (2 * Math.SQRT2))).toBeCloseTo(1, 1);
  });

  it('needs the field stage 6 found, but for worlds under hydrogen', () => {
    const { values, fixed } = evolveMade(EARTH, { rules: RULES });
    expect(dynamoOf({ ...values, field: false }, fixed, SUN.age)).toBeUndefined();
    expect(dynamoOf({ ...values, field: true }, fixed, SUN.age)?.kind).toBe('core');
    expect(dynamoOf({ ...values, field: false, envelope: 0.02 }, fixed, SUN.age)?.kind).toBe(
      'envelope',
    );
  });
});

describe('an ocean’s salt', () => {
  const { values, fixed } = evolveMade(EARTH, { rules: RULES, start: { water: 1 } });
  it('stays while the water goes, up to what water holds', () => {
    const salt = (water: number) => saltOf({ ...values, water }, fixed, SUN.age);
    // This Earth has 4% more rock than the real one.
    expect(Math.abs(salt(1) - 0.0363)).toBeLessThan(0.001);
    expect(salt(0.25) / salt(1)).toBeCloseTo(4, 9);
    expect(salt(0.001)).toBe(0.36);
  });
  it('is stronger under ice, which leaves it behind', () => {
    const moon = evolveMade(icyMoon(0.0225, 2574.7, 9.5, 5.57), { rules: RULES });
    const under = { ...moon.values, subsurfaceOcean: true };
    const all = saltOf({ ...under, subsurfaceOcean: false }, moon.fixed, SUN.age);
    expect(saltOf(under, moon.fixed, SUN.age)).toBeGreaterThan(all);
  });
});

describe('once molten', () => {
  const { values, fixed } = evolveMade(EARTH, { rules: RULES });
  const until = (
    v: Partial<typeof values> = {},
    f: Partial<typeof fixed> = {},
    e: Partial<HistoryEntry>[] = [],
  ) =>
    onceMoltenOf({ ...values, ...v }, { ...fixed, ...f }, SUN.age, 1, e as HistoryEntry[])?.until;
  const blow = (share: number) => ({
    giantImpact: { time: 6e7, share, outcome: 'knocked-over' as const },
  });

  it('by the heat of forming, a giant impact, a lost envelope or its star, whichever was last', () => {
    expect(until()).toBe(fixed.formedTime + SETTING_YEARS);
    expect(until({ melt: 'none' })).toBeUndefined();
    expect(until({ melt: 'none' }, { origin: 'impact' })).toBe(1e7);
    expect(until({}, blow(0.1))).toBe(6.5e7);
    // One too small to melt more than half its crust.
    expect(until({}, blow(0.04))).toBe(1e7);
    expect(until({}, {}, [{ event: 'envelope-lost', time: 3e8 }])).toBe(3.05e8);
    expect(until({}, {}, [{ event: 'surface-set', time: 2e9 }])).toBe(2e9);
    expect(until({ surfaceTemperature: MOLTEN_SURFACE })).toBe(SUN.age);
  });

  it('isn’t known under hydrogen', () => {
    expect(until({ envelope: 0.02 })).toBeUndefined();
    expect(until({}, { kind: 'gas-giant' })).toBeUndefined();
  });
});

describe('generated worlds', () => {
  it('have all three where they should, and never set after today', () => {
    let salty = 0;
    for (let n = 1; n <= 40; n++) {
      const { system, record } = generateSystem({ seed: `seed-${n}`, epochJd: 2_451_545 });
      for (const b of Object.values(system.bodies)) {
        const w = b.world;
        if (!w) continue;
        expect(b.mu / G).toBeGreaterThan(MAJOR_MASS_THRESHOLD_KG / 2);
        expect(w.salt !== undefined).toBe(w.ocean !== 'none');
        if (w.salt !== undefined) salty++;
        if (w.onceMolten) {
          expect(w.onceMolten.until).toBeLessThanOrEqual(record.summary.star.age);
        }
      }
    }
    expect(salty).toBeGreaterThan(20);
  });
});
