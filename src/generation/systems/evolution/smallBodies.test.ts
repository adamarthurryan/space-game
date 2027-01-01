import { describe, expect, it } from 'vitest';
import { createRng } from '../../../foundation/math/rng';
import { densityOf, EARTH_RADIUS_KM, smallMassOf, smallRadiusKm, totalMass } from '../physical';
import { ruleText } from '../types';
import type { SmallBodyGroup } from '../../../model/system/record';
import type { WorkingSmallBody } from '../types';
import {
  BROKEN_CORE_CHANCE,
  BROKEN_IRON_SHARE,
  dryOut,
  evolveSmallBodies,
  evolveSmallBody,
  ICE_LOSS_SHARE,
  ICE_LOSS_TEMPERATURE,
  isIcy,
} from './smallBodies';
import { lateTrack } from '../lateStar';
import { stepContexts } from './evolve';
import { DISK, SUN } from './testBodies';

const MAKE_UP = { iron: 0.3, rock: 0.7, water: 0, ices: 0, gas: 0 };
const SUN_HEAT = { earlyHeat: 1, age: 4.6e9 };

/** A hand-made small body of `radiusKm`, formed at `formedTime` years. */
function body(radiusKm: number, formedTime: number, group: SmallBodyGroup = 'inner-belt') {
  const b: WorkingSmallBody = {
    id: 'gen-a1',
    group,
    mass: smallMassOf(MAKE_UP, radiusKm),
    a: 2.5,
    e: 0.1,
    i: 0.1,
    formedAt: 2.5,
    formedTime,
  };
  return b;
}

const meltOfBody = (radiusKm: number, formedTime: number, earlyHeat = 1) =>
  evolveSmallBody(body(radiusKm, formedTime), { earlyHeat, age: 4.6e9 }, createRng('x')).body.melt;

describe('the small bodies’ pass (S15-30)', () => {
  it('melts them by size and the early heat left when they formed', () => {
    expect(meltOfBody(5, 1e5)).toBe('none');
    expect(meltOfBody(30, 1e5)).toBe('partial');
    expect(meltOfBody(200, 1e5)).toBe('full');
    // Formed late, the aluminium-26 has gone.
    expect(meltOfBody(200, 1e7)).toBe('none');
    // Less early heat: a body must be larger to melt.
    expect(meltOfBody(30, 1e5, 0.2)).toBe('none');
    expect(meltOfBody(200, 1e5, 0.2)).toBe('partial');
    expect(meltOfBody(200, 1e5, 5)).toBe('full');
  });

  it('makes half of melted belt bodies broken cores: iron-rich, smaller and denser', () => {
    let broken = 0;
    const n = 1000;
    for (let k = 0; k < n; k++) {
      const b = body(200, 1e5);
      const { body: out, entries } = evolveSmallBody(b, SUN_HEAT, createRng(`b${k}`));
      expect(out.melt).toBe('full');
      expect(entries[0]).toMatchObject({ event: 'melted-through', changes: { melt: 'full' } });
      if (!out.brokenCore) {
        expect(out.mass).toEqual(b.mass);
        continue;
      }
      broken++;
      expect(out.mass.iron).toBe(b.mass.iron);
      expect(out.mass.iron / totalMass(out.mass)).toBeCloseTo(BROKEN_IRON_SHARE, 9);
      const radius = smallRadiusKm(out.mass);
      expect(radius).toBeLessThan(smallRadiusKm(b.mass));
      const density = (m: typeof b.mass, km: number) =>
        densityOf(totalMass(m), km / EARTH_RADIUS_KM);
      expect(density(out.mass, radius)).toBeGreaterThan(1.5 * density(b.mass, 200));
      const entry = entries.find((e) => e.event === 'broken-core')!;
      expect(entry.time).toBeGreaterThanOrEqual(b.formedTime);
      expect(entry.time).toBeLessThanOrEqual(SUN_HEAT.age);
      // The orbit stays.
      expect({ ...out, mass: b.mass, melt: undefined, brokenCore: undefined }).toEqual({
        ...b,
        melt: undefined,
        brokenCore: undefined,
      });
    }
    expect(broken / n).toBeGreaterThan(BROKEN_CORE_CHANCE - 0.04);
    expect(broken / n).toBeLessThan(BROKEN_CORE_CHANCE + 0.04);
  });

  it('breaks a partly melted belt body too (it has an iron core; step 7 of sprint 16)', () => {
    let broken = 0;
    for (let k = 0; k < 400; k++) {
      const { body: out } = evolveSmallBody(body(30, 1e5), SUN_HEAT, createRng(`p${k}`));
      expect(out.melt).toBe('partial');
      if (out.brokenCore) broken++;
    }
    expect(broken / 400).toBeCloseTo(BROKEN_CORE_CHANCE, 1);
    // An unmelted one never.
    for (let k = 0; k < 100; k++) {
      expect(evolveSmallBody(body(5, 1e7), SUN_HEAT, createRng(`u${k}`)).body.brokenCore).toBe(
        false,
      );
    }
  });

  it('breaks no stray or comet', () => {
    for (let k = 0; k < 200; k++) {
      const rng = () => createRng(`c${k}`);
      for (const group of ['stray', 'comet'] as const) {
        expect(evolveSmallBody(body(200, 1e5, group), SUN_HEAT, rng()).body.brokenCore).toBe(false);
      }
    }
  });

  it('never melts a comet, however large and early: comets form late and far out', () => {
    for (const radiusKm of [5, 30, 200, 600]) {
      const { body: out, entries } = evolveSmallBody(
        body(radiusKm, 1e4, 'comet'),
        { earlyHeat: 5, age: 4.6e9 },
        createRng(`comet${radiusKm}`),
      );
      expect([out.melt, out.brokenCore, entries]).toEqual(['none', false, []]);
    }
    // A stray of the same size and date does melt.
    expect(evolveSmallBody(body(200, 1e4, 'stray'), SUN_HEAT, createRng('s')).body.melt).toBe(
      'full',
    );
  });

  it('melts an icy belt body only partly, so it never becomes a broken core (step 7b)', () => {
    const icy = { iron: 0.15, rock: 0.35, water: 0.5, ices: 0, gas: 0 };
    for (let k = 0; k < 50; k++) {
      const b = { ...body(200, 1e4), mass: smallMassOf(icy, 200) };
      expect(isIcy(b.mass)).toBe(true);
      const { body: out } = evolveSmallBody(b, { earlyHeat: 5, age: 4.6e9 }, createRng(`i${k}`));
      expect([out.melt, out.brokenCore]).toEqual(['partial', false]);
    }
    expect(isIcy(MAKE_UP)).toBe(false);
  });

  it('logs nothing for a body that never melted, and has a line for each event', () => {
    const { body: out, entries } = evolveSmallBody(body(5, 1e7), SUN_HEAT, createRng('x'));
    expect(entries).toEqual([]);
    expect([out.melt, out.brokenCore]).toEqual(['none', false]);
    for (const id of ['melted-partly', 'melted-through', 'broken-core']) {
      expect(ruleText(id)).not.toBe(id);
    }
  });

  it('draws each body from its own stream', () => {
    const a = { ...body(200, 1e5), id: 'gen-a1' };
    const b = { ...body(200, 1e5), id: 'gen-a2' };
    const both = evolveSmallBodies([a, b], SUN_HEAT, createRng('s'));
    const alone = evolveSmallBodies([b], SUN_HEAT, createRng('s'));
    expect(both[1]).toEqual(alone[0]);
  });
});

describe('drying out round a red giant (S16b-14)', () => {
  const icyComet: WorkingSmallBody = {
    ...body(5, 1e8, 'comet'),
    mass: { iron: 0, rock: 1e-9, water: 2e-9, ices: 1e-9, gas: 0 },
    a: 10,
    e: 0.5,
  };
  const sun = { ...SUN, age: SUN.lifetime * 1.1, late: lateTrack(SUN, 0.1) };

  it('turns a comet in a hot zone into an asteroid, its ices cut', () => {
    const contexts = stepContexts(sun, { disk: DISK });
    const { body: dried, entries } = dryOut(icyComet, contexts, sun.late.turnoff);
    expect(dried.dried).toBe(true);
    expect(dried.mass.water).toBeCloseTo(icyComet.mass.water * (1 - ICE_LOSS_SHARE), 20);
    expect(dried.mass.ices).toBeCloseTo(icyComet.mass.ices * (1 - ICE_LOSS_SHARE), 20);
    expect(dried.mass.rock).toBe(icyComet.mass.rock);
    expect(entries).toHaveLength(1);
    expect(entries[0]!.event).toBe('dried-out');
    expect(entries[0]!.time).toBeGreaterThan(sun.late.turnoff);
    expect(Number(entries[0]!.data!['temperature'])).toBeGreaterThan(ICE_LOSS_TEMPERATURE);
    expect(ruleText('dried-out')).not.toBe('dried-out');
    // The conversion makes it an asteroid that keeps its C number.
    expect(dried.group).toBe('comet');
  });

  it('leaves far or dry bodies alone, and changes nothing on the main sequence', () => {
    const contexts = stepContexts(sun, { disk: DISK });
    const far = { ...icyComet, a: 400, e: 0.1 };
    expect(dryOut(far, contexts, sun.late.turnoff).body).toBe(far);
    const rocky = body(5, 1e8);
    expect(dryOut(rocky, contexts, sun.late.turnoff).body).toBe(rocky);
    // A sungrazer on the main sequence is hot, but only a star past turnoff dries it.
    const grazer = { ...icyComet, a: 1, e: 0.9 };
    const main = stepContexts(SUN, { disk: DISK });
    expect(dryOut(grazer, main, SUN.age)).toEqual({ body: grazer, entries: [] });
  });
});
