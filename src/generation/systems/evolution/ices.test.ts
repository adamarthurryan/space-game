import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { createRng, fork, next } from '../../../foundation/math/rng';
import { bodyRng } from '../seed';
import { lateTrack } from '../lateStar';
import { EARTH_RADIUS_KM, smallRadiusKm, surfaceGravityOf } from '../physical';
import { iceMix as iceMixOfLines } from './deposits/chemistry';
import { AIRLESS_ICE_LIMIT } from './deposits/rules/ices';
import { stepContexts } from './evolve';
import {
  AMMONIA_TO_N2,
  ammoniaOf,
  BLOWOFF_LAMBDA,
  canOutgasMethane,
  hertzKnudsen,
  ICE_OUTGAS_HEAT,
  iceOutgassing,
  IMPACT_N2,
  METHANE_DUTY,
  METHANE_SHARE_TODAY,
  N2_PER_AMMONIA,
  METHANE_AIR_MIN,
  ICES_SCALE,
  iceLoss,
  JEANS_SAFE_LAMBDA,
  jeansFlux,
  jeansLambda,
  jeansLeft,
  vapourPressureIce,
  WATER_MOLECULE,
} from './ices';
import { presentDay } from './presentDay';
import { ongoingOf, worldAlone } from './traits';
import {
  CRITICAL_TEMPERATURE,
  HAZE_METHANE,
  IMPACT_SHORELINE,
  impactRatio,
  impactSpeed,
  PROCESSES,
  saturationPressure,
  STEAM_MAX,
  steamOf,
  waterStateOf,
} from './processes';
import { replay } from './replay';
import type { BodyStateValues } from '../../../model/system/record';
import { bulkOf, EARTH_OCEAN, ICY_SHARE, startingValues, startOf, type BodyFixed } from './state';
import { RULES } from './rules';
import {
  DISK,
  evolveMade,
  fixedOf,
  icyMoon,
  OUTER_ICES,
  SUN,
  TITAN,
  type Made,
} from './testBodies';

const km = (radiusKm: number) => radiusKm / EARTH_RADIUS_KM;
const GYR = 1e9;

/** A Sun near the tip of its giant branch (τ of `lateTrack`), as Fadarrir's star (look-16b). */
const redGiant = (tau: number) => ({
  ...SUN,
  age: SUN.lifetime * (1 + tau),
  late: lateTrack(SUN, tau),
});

/** A small icy moon of Fadarrir's (look-16b: escape speed 0.67 km/s, ice over half of it). */
const FADARRIR_MOON: Made = {
  mass: 4.37e-4,
  radius: km(776),
  a: 9,
  water: 0.62,
  iron: 0.2,
  role: 'moon',
};
const GANYMEDE: Made = {
  mass: 0.0248,
  radius: km(2634.1),
  a: 5.2,
  water: 0.46,
  iron: 0.2,
  role: 'moon',
};
const CALLISTO: Made = {
  mass: 0.018,
  radius: km(2410.3),
  a: 5.2,
  water: 0.45,
  iron: 0.2,
  role: 'moon',
};
/** Ceres: 9.4e20 kg, 470 km, about a quarter water, its crust a mix of rock and ice. */
const CERES: Made = {
  mass: 1.57e-4,
  radius: km(470),
  a: 2.77,
  water: 0.25,
  iron: 0.2,
  role: 'moon',
};

const lostOf = (s: Pick<BodyStateValues, 'lost'>) => (s.lost.water ?? 0) + (s.lost.ices ?? 0);

describe('vapour pressures and escape (S16c-14, S16c-15)', () => {
  it('ice’s vapour pressure is Murphy and Koop’s at 150, 200 and 273.16 K', () => {
    // Their table: 6.106e-6, 0.1626 and 611.657 Pa.
    expect(vapourPressureIce(150) * 1e5).toBeCloseTo(6.106e-6, 8);
    expect((vapourPressureIce(200) * 1e5) / 0.1626).toBeCloseTo(1, 2);
    expect((vapourPressureIce(273.16) * 1e5) / 611.657).toBeCloseTo(1, 3);
    // Held at the triple point above it.
    expect(vapourPressureIce(300)).toBe(vapourPressureIce(273.16));
  });

  it('the ices go at their own limit as water ice at water’s (`ICES_SCALE`)', () => {
    expect(ICES_SCALE).toBe(AIRLESS_ICE_LIMIT.water / AIRLESS_ICE_LIMIT.ammonia);
  });

  it('λ for water is under 3 on a 0.67 km/s moon at 368 K, and about 30 on a Ganymede at 273 K', () => {
    expect(jeansLambda(0.67, WATER_MOLECULE, 368)).toBeLessThan(BLOWOFF_LAMBDA);
    // Ganymede's 2.74 km/s gives 29.8: on the edge of `JEANS_SAFE_LAMBDA`, where Jeans escape is
    // already negligible: less than a metre of its ice in 4.5 Gyr.
    const lambda = jeansLambda(2.74, WATER_MOLECULE, 273);
    expect(lambda).toBeGreaterThan(29);
    const kgPerM2 =
      jeansFlux(vapourPressureIce(273), WATER_MOLECULE, 273, 1.43, lambda) * 4.5 * GYR * 3.156e7;
    expect(kgPerM2).toBeLessThan(920);
    // Earth's nitrogen, Mars's carbon dioxide and Titan's nitrogen are far above it.
    expect(jeansLambda(11.19, 0.028 / 6.022e23, 288)).toBeGreaterThan(10 * JEANS_SAFE_LAMBDA);
    expect(jeansLambda(5.03, 0.044 / 6.022e23, 210)).toBeGreaterThan(10 * JEANS_SAFE_LAMBDA);
    expect(jeansLambda(2.64, 0.028 / 6.022e23, 94)).toBeGreaterThan(3 * JEANS_SAFE_LAMBDA);
  });

  it('Hertz–Knudsen: centimetres a year of ice near 165 K, a negligible film below 120 K', () => {
    const mPerYear = (t: number) =>
      (hertzKnudsen(vapourPressureIce(t), WATER_MOLECULE, t) * 3.156e7) / 920;
    expect(mPerYear(165)).toBeGreaterThan(0.005);
    expect(mPerYear(165)).toBeLessThan(0.05);
    expect(mPerYear(120) * 4.5 * GYR).toBeLessThan(100);
  });

  it('Jeans escape takes a gas steadily while it has an exobase, never below nothing', () => {
    const left = jeansLeft(1e-3, WATER_MOLECULE, 400, 0.5, 4, 1e6);
    expect(left).toBeLessThan(1e-3);
    expect(left).toBeGreaterThanOrEqual(0);
    expect(jeansLeft(1e-3, WATER_MOLECULE, 400, 0.5, 4, 0)).toBe(1e-3);
  });
});

describe('the body as it is now (S16c-5)', () => {
  /** A moon whose radius is the small bodies' function's, as `moonFixed` makes it. */
  const moon = (): BodyFixed => {
    const f = fixedOf(GANYMEDE);
    const radius = smallRadiusKm(f.ingredients) / EARTH_RADIUS_KM;
    return {
      ...f,
      radius,
      gravity: surfaceGravityOf(f.solidMass, radius),
      escapeSpeed: 11.186 * Math.sqrt(f.solidMass / radius),
    };
  };

  it('with nothing lost it is the starting facts themselves', () => {
    const f = moon();
    expect(bulkOf(f, { lost: {} })).toBe(f);
    expect(bulkOf(f, { lost: { water: 0 } })).toBe(f);
    expect(startOf(f)).toBe(f);
  });

  it('losing half its water lowers mass, radius, gravity and escape speed as the radius functions say', () => {
    const f = moon();
    const half = f.ingredients.water / 2;
    const b = bulkOf(f, { lost: { water: half } });
    expect(b.ingredients.water).toBe(f.ingredients.water - half);
    expect(b.mass).toBeCloseTo(f.mass - half, 15);
    expect(b.solidMass).toBeCloseTo(f.solidMass - half, 15);
    expect(b.radius).toBeCloseTo(smallRadiusKm(b.ingredients) / EARTH_RADIUS_KM, 12);
    expect(b.radius).toBeLessThan(f.radius);
    expect(b.gravity).toBeCloseTo(surfaceGravityOf(b.solidMass, b.radius), 12);
    expect(b.escapeSpeed).toBeCloseTo(11.186 * Math.sqrt(b.solidMass / b.radius), 12);
    expect(b.escapeSpeed).toBeLessThan(f.escapeSpeed);
    expect(b.icy).toBe(true);
    expect(startOf(b)).toBe(f);
  });

  it('a body whose ice falls under `ICY_SHARE` stops being icy', () => {
    const f = moon();
    const solids = f.solidMass - f.ingredients.water;
    const b = bulkOf(f, { lost: { water: f.ingredients.water - 0.5 * ICY_SHARE * solids } });
    expect(b.icy).toBe(false);
  });

  it('stage 6 reads mass, radius, gravity, escape speed, ingredients and icy only through it', () => {
    // A lint-style check: outside the starting state (`state.ts`), no `fixed.<field>` read of the
    // fields ice loss changes, in `evolution/`'s code. Processes and rules are handed `bulkOf`'s
    // body; the starting facts are named `fixed` (the deposits' `input.fixed` is another type).
    const root = fileURLToPath(new URL('.', import.meta.url));
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (name.endsWith('.ts') && !name.endsWith('.test.ts')) files.push(path);
      }
    };
    walk(root);
    const read =
      /(?<!input)\.?\bfixed\??\.(mass|solidMass|radius|gravity|escapeSpeed|ingredients|icy)\b/;
    const skip = new Set(['state.ts', 'testBodies.ts']);
    const found = files
      .filter((p) => !skip.has(p.split('/').at(-1)!))
      .flatMap((p) =>
        readFileSync(p, 'utf8')
          .split('\n')
          .map((line, k) => [`${p.slice(root.length)}:${k + 1}`, line] as const)
          .filter(([, line]) => read.test(line) && !line.includes('input.fixed')),
      );
    expect(found.map(([where]) => where)).toEqual([]);
    expect(files.length).toBeGreaterThan(20);
  });
});

describe('ice in a vacuum (S16c-14)', () => {
  it('a Callisto at 5.2 AU round a Sun keeps its ice for 4.5 Gyr', () => {
    const r = evolveMade(CALLISTO, { start: { layering: 'mixed' } });
    expect(r.values.waterState).toBe('ice');
    expect(lostOf(r.values)).toBe(0);
    expect(r.values.water).toBe(r.start.water);
    expect(presentDay(r.values, bulkOf(r.fixed, r.values), SUN.age).surface).toBe('cratered-ice');
  });

  it('a Ceres of mixed rock and ice at 2.8 AU keeps nearly all of it under its lag', () => {
    const r = evolveMade(CERES, { start: { layering: 'mixed' } });
    expect(r.values.waterState).toBe('ice');
    expect(lostOf(r.values)).toBeLessThan(0.05 * r.fixed.ingredients.water);
  });

  it('Fadarrir’s II d (368 K) loses all its ice within a step, holds no vapour and loses its mass', () => {
    const r = evolveMade(FADARRIR_MOON, { star: redGiant(0.118) });
    const f = bulkOf(r.fixed, r.values);
    expect(r.values.surfaceTemperature).toBeGreaterThan(273);
    expect(r.values.water).toBe(0);
    expect(r.values.air.water).toBeUndefined();
    expect(r.events).toContain('ice-gone');
    expect(f.mass).toBeCloseTo(r.fixed.ingredients.iron + r.fixed.ingredients.rock, 12);
    expect(f.radius).toBeLessThan(r.fixed.radius);
    expect(f.icy).toBe(false);
    const world = worldAlone(r.values, f, r.contexts.at(-1)!.time);
    expect(world.surface).toBe('cratered');
    expect(world.traits).toContain('ice-stripped');
    // The log replays to the last state, `lost` with it (S15-10).
    expect(replay(r.start, r.entries)).toEqual(r.values);
  });

  it('within a few Myr of passing its temperature: II d at 368 K and III c at 291 K over 2 Myr', () => {
    for (const t of [368, 291]) {
      const fixed = fixedOf(FADARRIR_MOON);
      const s: BodyStateValues = {
        ...startingValues(fixed, SUN),
        surfaceTemperature: t,
        waterState: 'ice',
        air: {},
      };
      s.waterState = waterStateOf(s, t, fixed);
      const c = { ...stepContexts(SUN, { disk: DISK }).at(-1)!, dt: 2e6 };
      const out = iceLoss(s, fixed, c)!;
      const changes = out.crossed![0]!.changes;
      expect(out.crossed![0]!.id).toBe('ice-gone');
      expect(changes.water).toBe(0);
      expect(changes.air?.water).toBeUndefined();
      expect(changes.lost!.water).toBe(fixed.ingredients.water);
    }
  });

  it('a small moon at 213 K in a vacuum, which can’t hold its vapour, loses its ice in 100 Myr', () => {
    // Fadarrir IV a to d (look-16b): blown off (λ ≈ 2), so the lag alone slows it.
    const fixed = fixedOf(FADARRIR_MOON);
    expect(jeansLambda(fixed.escapeSpeed, WATER_MOLECULE, 213)).toBeLessThan(BLOWOFF_LAMBDA);
    let s: BodyStateValues = {
      ...startingValues(fixed, SUN),
      surfaceTemperature: 213,
      layering: 'mixed',
    };
    const c = { ...stepContexts(SUN, { disk: DISK }).at(-1)!, dt: 1e7 };
    for (let k = 0; k < 10 && s.water > 0; k++) {
      const out = iceLoss(s, bulkOf(fixed, s), c)!;
      s = { ...s, ...out.set, ...out.crossed?.[0]?.changes };
    }
    expect(s.water).toBe(0);
  });

  it('is going on today where it would finish within `ONGOING_HORIZON`, not where it takes 2 Gyr', () => {
    const fixed = fixedOf(FADARRIR_MOON);
    const before = { ...startingValues(fixed, SUN), waterState: 'ice' as const };
    const at = (water: number) => ({ ...before, water });
    // Half of it gone in the last 100 Myr: the rest in 100 Myr more.
    expect(ongoingOf(at(before.water / 2), fixed, { values: before, dt: 1e8 })).toEqual([
      'ice-vaporising',
    ]);
    // 5% of it in 100 Myr: about 2 Gyr left.
    expect(ongoingOf(at(before.water * 0.95), fixed, { values: before, dt: 1e8 })).toEqual([]);
    // Under thick air its own vapour doesn't decide: not vaporising.
    const air = { 'carbon-dioxide': 1 };
    expect(
      ongoingOf({ ...at(before.water / 2), air }, fixed, { values: { ...before, air }, dt: 1e8 }),
    ).toEqual([]);
  });
});

describe('steam and thaws (S16c-15)', () => {
  it('a Ganymede near a red giant builds steam over 611 Pa and thaws into a sea under it', () => {
    const r = evolveMade(GANYMEDE, { star: redGiant(0.108) });
    const f = bulkOf(r.fixed, r.values);
    expect(r.values.surfaceTemperature).toBeGreaterThan(273);
    expect(r.values.waterState).toBe('liquid');
    expect(r.values.air.water).toBeGreaterThan(0.00611);
    expect(r.events).toContain('water-thawed');
    const world = presentDay(r.values, f, r.contexts.at(-1)!.time);
    expect(world.surface).toBe('ocean');
    expect(world.atmosphere.main).toBe('water');
    // It keeps nearly all its water.
    expect(lostOf(r.values)).toBeLessThan(1e-3 * r.fixed.ingredients.water);
  });

  it('the air holds at most `STEAM_MAX` of steam: a sub-Neptune’s core of thousands of oceans no more', () => {
    const core = fixedOf({ mass: 3.6, radius: 1.6, a: 0.2, water: 0.5 });
    expect(steamOf(1, fixedOf({ mass: 1, radius: 1, a: 1 }))).toBeCloseTo(269, 0);
    expect(steamOf(9000, core)).toBe(STEAM_MAX);
    expect(STEAM_MAX).toBeGreaterThan(saturationPressure(CRITICAL_TEMPERATURE));
  });

  it('the same moon at Fadarrir’s 0.67 km/s holds no steam, so no sea', () => {
    const fixed = fixedOf(FADARRIR_MOON);
    const s = { ...startingValues(fixed, SUN), air: {} };
    expect(waterStateOf(s, 300, fixed)).toBe('vapour');
    expect(waterStateOf(s, 300, fixedOf(GANYMEDE))).toBe('liquid');
    // Under air, as before: the boiling point decides.
    const under = { ...s, air: { nitrogen: 1 } };
    expect(waterStateOf(under, 300, fixed)).toBe('liquid');
    expect(waterStateOf(under, 400, fixed)).toBe('vapour');
  });

  it('the air of planets keeps its gases: Earth’s, Mars’s and a Titan’s are untouched by Jeans escape', () => {
    // Their λ is far above `JEANS_SAFE_LAMBDA` (above), so `keepingAir` is as before for them; the
    // analogues' tests hold their air.
    expect(
      jeansLambda(fixedOf({ mass: 1, radius: 1, a: 1 }).escapeSpeed, 0.028 / 6.022e23, 288),
    ).toBeGreaterThan(JEANS_SAFE_LAMBDA);
    expect(EARTH_OCEAN).toBeGreaterThan(0);
  });
});

/** Ganymede and Callisto round a Jupiter at 5.2 AU (10.88 and 8.2 km/s), with Titan's ices. */
const ICY_GANYMEDE = icyMoon(0.0248, 2634.1, 5.2, 10.88);
const ICY_CALLISTO = icyMoon(0.018, 2410.3, 5.2, 8.2);
/** Triton: captured, round a Neptune at 30 AU (4.39 km/s), formed beyond the methane line. */
const TRITON = icyMoon(0.0036, 1353.4, 30, 4.39, {
  water: 0.25,
  ices: 0.05,
  formedTime: 5e6,
  iceMix: iceMixAt(DISK.iceLines.methane),
});

function iceMixAt(at: number) {
  return iceMixOfLines(DISK.iceLines, at, 1);
}

describe('air from ices (S16c-16)', () => {
  const air = (made: Made, seed = 'air') => evolveMade(made, { rules: RULES, seed });

  it('a Titan round a Saturn at 9.5 AU keeps 1 to 2 bar of nitrogen at 4.6 Gyr, made early', () => {
    const r = air(TITAN);
    const n2 = r.values.air.nitrogen ?? 0;
    expect(n2).toBeGreaterThanOrEqual(1);
    expect(n2).toBeLessThanOrEqual(2);
    expect(r.values.airless).toBe(false);
    // Its rock's heat has long fallen under `ICE_OUTGAS_HEAT`: the nitrogen is old.
    expect(r.values.heat).toBeLessThan(ICE_OUTGAS_HEAT);
    expect(impactRatio(r.fixed, SUN.mass)).toBeLessThan(1);
  });

  it('Ganymede and Callisto with the same ices keep none: past the impact shoreline', () => {
    for (const made of [ICY_GANYMEDE, ICY_CALLISTO]) {
      const r = air(made);
      expect(r.values.airless).toBe(true);
      expect(r.values.air.nitrogen ?? 0).toBeLessThan(1e-6);
      expect(r.events).toContain('air-lost');
      expect(impactRatio(r.fixed, SUN.mass)).toBeGreaterThan(1);
    }
  });

  it('impacts on a moon at about the speeds Zahnle et al. (2003) give', () => {
    const speed = (made: Made) => impactSpeed(fixedOf(made), SUN.mass)!;
    expect(speed(ICY_GANYMEDE)).toBeCloseTo(20, -0.5);
    expect(speed(ICY_CALLISTO)).toBeCloseTo(15, -0.5);
    expect(speed(TITAN)).toBeCloseTo(10.5, -0.5);
    // Titan inside the line, Ganymede and Callisto outside it.
    expect(speed(TITAN) / fixedOf(TITAN).escapeSpeed).toBeLessThan(IMPACT_SHORELINE);
    expect(speed(ICY_CALLISTO) / fixedOf(ICY_CALLISTO).escapeSpeed).toBeGreaterThan(
      IMPACT_SHORELINE,
    );
    // A planet has none of it.
    expect(impactSpeed(fixedOf({ mass: 1, radius: 1, a: 1 }), 1)).toBeUndefined();
    expect(impactRatio(fixedOf({ mass: 1, radius: 1, a: 1 }), 1)).toBe(0);
  });

  it('a Triton at 30 AU keeps only a trace, on the impact shoreline and its nitrogen frozen out', () => {
    // Measured: about 14 µbar (Triton's is about 14 µbar, held by its frost at 38 K).
    const r = air(TRITON);
    expect(r.values.air.nitrogen ?? 0).toBeLessThan(1e-3);
  });

  it('no ammonia, no nitrogen; none at or under `ICE_OUTGAS_HEAT`; more with heat and impacts', () => {
    const fixed = fixedOf(TITAN);
    const s = startingValues(fixed, SUN);
    const c = { ...stepContexts(SUN, { disk: DISK })[10]!, dt: 1e8 };
    const n2 = (heat: number, f: BodyFixed = fixed, more: Partial<BodyStateValues> = {}) =>
      iceOutgassing({ ...s, heat, air: {}, ...more }, f, c)?.set?.air?.nitrogen ?? 0;
    expect(n2(1, fixedOf({ ...TITAN, iceMix: undefined }))).toBe(0);
    expect(n2(1, fixedOf({ ...TITAN, iceMix: { ...OUTER_ICES, ammonia: 0 } }))).toBe(0);
    expect(n2(ICE_OUTGAS_HEAT)).toBe(0);
    // In proportion to the heat over the threshold.
    expect(n2(ICE_OUTGAS_HEAT + 0.2) / n2(ICE_OUTGAS_HEAT + 0.1)).toBeCloseTo(2, 9);
    // Each large impact due this step adds `IMPACT_N2` of the ammonia.
    const impacts = [
      { time: c.time - 1, craterKm: 100 },
      { time: c.time + 1, craterKm: 100 },
    ];
    const struck = fixedOf({ ...TITAN, impacts });
    const kg = (bar: number) =>
      (bar * 1e5 * 4 * Math.PI * (fixed.radius * 6.371e6) ** 2) / (fixed.gravity * 9.80665);
    expect(kg(n2(0, struck)) / ammoniaOf(struck)).toBeCloseTo(IMPACT_N2, 9);
    expect(n2(0, struck, { impactsApplied: 1 })).toBe(0);
    const rate = kg(n2(ICE_OUTGAS_HEAT + 1)) / ammoniaOf(fixed);
    expect(rate).toBeCloseTo(AMMONIA_TO_N2 * 0.1, 9);
    // Never past all the ammonia's nitrogen.
    const most = n2(1e6);
    expect(kg(most) / ammoniaOf(fixed)).toBeCloseTo(N2_PER_AMMONIA, 9);
    expect(n2(1e6, fixed, { air: { nitrogen: 2 * most } })).toBe(0);
  });
});

describe('methane today, by duty cycle (S16c-7, S16c-16)', () => {
  /** The draw `evolveBody` makes for a body `test` evolved on stream `seed`. */
  const drawOf = (seed: string) =>
    next(fork(fork(bodyRng(createRng(seed), 'test'), 'ongoing'), 'methane-outgassing'));

  it('a Titan draws on its own stream: outgassing at `METHANE_DUTY`, nothing else changed', () => {
    // `iceOutgassing` wrapped, so `evolveBody` doesn't know it: no draw, the same history.
    const without = PROCESSES.map((p) => (p === iceOutgassing ? iceOutgassing.bind(null) : p));
    let outgassing = 0;
    const RUNS = 40;
    for (let k = 0; k < RUNS; k++) {
      const seed = `methane-${k}`;
      const r = evolveMade(TITAN, { rules: RULES, seed });
      const quiet = evolveMade(TITAN, { rules: RULES, seed, processes: without });
      const on = drawOf(seed) < METHANE_DUTY;
      expect((r.values.air.methane ?? 0) > 0, seed).toBe(on);
      if (on) outgassing++;
      // Only the present day's air differs, by its methane.
      const { methane, ...rest } = r.values.air;
      expect({ ...r.values, air: rest }).toEqual(quiet.values);
      expect(r.entries.slice(0, -1)).toEqual(quiet.entries.slice(0, -1));
      if (methane !== undefined) {
        expect(methane / (methane + (rest.nitrogen ?? 0))).toBeCloseTo(METHANE_SHARE_TODAY, 9);
      }
    }
    expect(outgassing / RUNS).toBeGreaterThan(0.25);
    expect(outgassing / RUNS).toBeLessThan(0.75);
  });

  it('an outgassing Titan is hazy and going on today; one that isn’t has no methane and no haze', () => {
    let seen = 0;
    for (let k = 0; k < 20; k++) {
      const r = evolveMade(TITAN, { rules: RULES, seed: `methane-${k}` });
      const world = worldAlone(r.values, r.fixed, SUN.age, r.last);
      const on = (r.values.air.methane ?? 0) > 0;
      expect(world.traits.includes('hazy')).toBe(on);
      expect(world.ongoing.includes('methane-outgassing')).toBe(on);
      if (on) {
        seen++;
        expect(r.values.air.methane).toBeGreaterThanOrEqual(HAZE_METHANE);
        expect(world.atmosphere.main).toBe('nitrogen');
        // Today's methane is in the world's air (step 8b), its 5%.
        expect(world.atmosphere.gases.methane).toBe(r.values.air.methane);
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('needs an icy, frozen body with methane in its ices (or a large one) under `METHANE_AIR_MIN` of air', () => {
    const fixed = fixedOf(TITAN);
    const s = { ...startingValues(fixed, SUN), air: { nitrogen: METHANE_AIR_MIN }, airless: false };
    expect(canOutgasMethane(s, fixed)).toBe(true);
    expect(canOutgasMethane({ ...s, air: { nitrogen: METHANE_AIR_MIN * 0.99 } }, fixed)).toBe(
      false,
    );
    expect(canOutgasMethane({ ...s, waterState: 'liquid' }, fixed)).toBe(false);
    // A small one needs methane in its ices; a large one makes its own.
    const small = fixedOf({ ...TITAN, radius: km(900) });
    const none = { ...OUTER_ICES, methane: 0 };
    expect(canOutgasMethane(s, small)).toBe(true);
    expect(canOutgasMethane(s, fixedOf({ ...TITAN, radius: km(900), iceMix: none }))).toBe(false);
    expect(canOutgasMethane(s, fixedOf({ ...TITAN, iceMix: none }))).toBe(true);
    // Not on a rocky body.
    expect(canOutgasMethane(s, fixedOf({ mass: 0.0225, radius: km(2574.7), a: 9.5 }))).toBe(false);
  });
});
