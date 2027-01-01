/**
 * The analogues (planning/sprint-15.md, "Tests"; step 7): hand-made starting states for bodies of
 * the solar system round a 4.6 billion year old Sun, each evolved through stage 6's processes and
 * rules over many streams. "Usually like them" means at least `PASS_SHARE` of the runs meet the
 * plan's description of the body today.
 */

import { describe, expect, it } from 'vitest';
import { G } from '../../foundation/math/units';
import { RULES } from './evolution/rules';
import { COMPLEX_LIFE_YEARS, OXYGEN_LIFE_YEARS, SENTIENT_LIFE_YEARS } from './evolution/rules/life';
import type { BodyStateValues, HistoryEntry } from '../../model/system/record';
import { FREE_E, IO_E, tidalHeatOf } from './evolution/state';
import { OCEAN_HEAT } from './evolution/processes';
import {
  EARTH,
  evolveMade,
  MARS,
  MOON,
  rockyWater,
  SUN,
  TITAN,
  type Made,
} from './evolution/testBodies';
import { presentDay } from './evolution/presentDay';
import { dynamoOf, strengthOf } from './evolution/fieldStrength';
import { onceMoltenOf } from './evolution/onceMolten';
import { PLUME_DUTY, worldAlone } from './evolution/traits';
import {
  LIFE_STATES,
  lifeReached,
  type OngoingProcess,
  type WorldFacts,
  type WorldTrait,
} from '../../model/system/body';

const RUNS = 200;
const PASS_SHARE = 0.7;
const JUPITER = 317.8;
const km = (radiusKm: number) => radiusKm / 6371;

interface Run {
  start: BodyStateValues;
  values: BodyStateValues;
  world: WorldFacts;
  events: string[];
  entries: HistoryEntry[];
}

/** The share of `RUNS` streams in which `test` holds for `made` evolved with every rule. */
function passShare(name: string, made: Made, test: (r: Run) => boolean): number {
  let passed = 0;
  for (let k = 0; k < RUNS; k++) {
    const out = evolveMade(made, { rules: RULES, seed: `analogue-${name}-${k}` });
    const world = presentDay(out.values, out.fixed, SUN.age);
    if (test({ ...out, world })) passed++;
  }
  return passed / RUNS;
}

const GYR = 1e9;
const volcanismOverBefore = (r: Run, time: number) =>
  !r.values.volcanic && r.values.volcanicEnd !== undefined && r.values.volcanicEnd < time;

const MERCURY: Made = {
  mass: 0.0553,
  radius: 0.383,
  a: 0.387,
  iron: 0.7,
  water: rockyWater(0.001, 0.0553),
};
const VENUS: Made = { mass: 0.815, radius: 0.949, a: 0.723, water: rockyWater(1, 0.815) };
/**
 * A Galilean moon of a Jupiter, the hand-made Jovian system of S16c-12: formed a few million years in,
 * as a giant's disk moons now do, its tides from its own eccentricity: Io's, Europa's and Ganymede's
 * forced by their chain, Callisto's free (`FREE_E`).
 */
const galilean = (
  radiusKm: number,
  distanceKm: number,
  mass: number,
  water: number,
  e: number,
): Made => ({
  mass,
  radius: km(radiusKm),
  a: 5.2,
  water,
  iron: 0.2,
  role: 'moon',
  formedTime: 4e6,
  tidalHeat: tidalHeatOf(JUPITER, radiusKm, distanceKm, e),
  ...(e > FREE_E
    ? { chain: { freeHeat: tidalHeatOf(JUPITER, radiusKm, distanceKm, FREE_E) } }
    : {}),
});
const IO = galilean(1821.6, 421_700, 0.015, 0, IO_E);
const EUROPA = galilean(1560.8, 671_034, 0.008, 0.08, 0.009);
const GANYMEDE = galilean(2634.1, 1_070_412, 0.0248, 0.46, 0.0013);
const CALLISTO = galilean(2410.3, 1_882_709, 0.018, 0.45, FREE_E);

describe("the analogues' branching events (sprint 16c's step 12)", () => {
  /** How often each trait and process comes out, over `RUNS` streams. */
  const shares = (name: string, made: Made, start: Partial<BodyStateValues> = {}) => {
    const n = new Map<string, number>();
    for (let k = 0; k < RUNS; k++) {
      const out = evolveMade(made, { rules: RULES, seed: `analogue-${name}-${k}`, start });
      const w = worldAlone(out.values, out.fixed, SUN.age, out.last);
      for (const x of [...w.traits, ...w.ongoing]) n.set(x, (n.get(x) ?? 0) + 1 / RUNS);
    }
    return (x: WorldTrait | OngoingProcess) => n.get(x) ?? 0;
  };
  const near = (x: number, y: number) => expect(x).toBeCloseTo(y, 9);

  it('fields: Mercury, a Ganymede and an Earth with plates have one; Venus, Mars and the Moon had', () => {
    near(shares('mercury', MERCURY)('magnetic-field'), 1);
    expect(shares('earth', EARTH)('magnetic-field')).toBeGreaterThan(PASS_SHARE);
    near(shares('ganymede', GANYMEDE, { layering: 'layered' })('magnetic-field'), 1);
    for (const [name, made] of [
      ['venus', VENUS],
      ['mars', MARS],
      ['moon', MOON],
    ] as const) {
      near(shares(name, made)('dead-field'), 1);
    }
    for (const [name, made] of [
      ['io', IO],
      ['europa', EUROPA],
      ['callisto', CALLISTO],
    ] as const) {
      const of = shares(name, made, made === IO ? {} : { layering: 'layered' });
      near(of('magnetic-field') + of('dead-field'), 0);
    }
  });

  it('Venus was overturned, Earth froze over at times, and Mars was once wet', () => {
    expect(shares('venus', VENUS)('overturned')).toBeGreaterThan(0.95);
    const earth = shares('earth', EARTH);
    expect(earth('snowball-past')).toBeGreaterThan(0.5);
    // Going on now: about 0.5 a Gyr × 35 Myr.
    expect(earth('snowball')).toBeLessThan(0.06);
    near(shares('mars', MARS)('once-wet'), 1);
    near(shares('moon', MOON)('once-wet'), 0);
  });

  it('Enceladus and Europa are cryovolcanic, with plumes at times; Ganymede and Callisto not', () => {
    const enceladus: Made = {
      ...galilean(252.1, 238_000, 1.8e-5, 0.4, 0.0047),
      a: 9.5,
      tidalHeat: tidalHeatOf(95.2, 252.1, 238_000, 0.0047),
    };
    for (const [name, made, on] of [
      ['enceladus', enceladus, 1],
      ['europa', EUROPA, 1],
      ['ganymede', GANYMEDE, 0],
      ['callisto', CALLISTO, 0],
    ] as const) {
      const of = shares(name, made, { layering: 'layered' });
      near(of('cryovolcanic'), on);
      expect(Math.abs(of('plumes') - on * PLUME_DUTY)).toBeLessThan(0.1);
    }
  });
});

describe("the analogues' fields, salt and melting (S16e-8)", () => {
  const KG_EARTH = 5.9722e24;
  const HOUR = 3600;
  /** µT on the magnetic equator of a body turning once in `hours`, the median of its runs with a field. */
  function field(
    name: string,
    made: Made,
    hours: number,
    more: Parameters<typeof evolveMade>[1] = {},
  ) {
    const found: number[] = [];
    for (let k = 0; k < 40; k++) {
      const { values, fixed } = evolveMade(made, {
        rules: RULES,
        seed: `analogue-${name}-${k}`,
        ...more,
      });
      const dynamo = dynamoOf(values, fixed, SUN.age);
      if (!dynamo) continue;
      const body = { mu: fixed.mass * KG_EARTH * G, radius: fixed.radius * 6371 };
      found.push(1e6 * strengthOf(dynamo, body, (2 * Math.PI) / (hours * HOUR)));
    }
    found.sort((a, b) => a - b);
    return found[found.length >> 1];
  }
  const giant = (kind: 'gas-giant' | 'ice-giant', mass: number, radiusKm: number, a: number) =>
    [
      { mass, radius: km(radiusKm), a, envelope: kind === 'gas-giant' ? 0.9 : 0.1 } satisfies Made,
      { fixed: { kind } },
    ] as const;

  it('fields: the Earth, Jupiter, Uranus and Ganymede near the measured ones; Venus and Mars none', () => {
    // µT, by the law alone: no constant is fitted to a world's field. Measured ones from `REAL_FIELDS` in
    // `aurora.ts`, and Ganymede's 719 nT (Kivelson, Khurana & Volwerk 2002, Icarus 157, 507).
    const within = (x: number | undefined, measured: number, factor: number) => {
      expect(x! / measured).toBeGreaterThan(1 / factor);
      expect(x! / measured).toBeLessThan(factor);
    };
    within(field('earth', EARTH, 23.93), 29.8, 1.3);
    const [jupiter, asGas] = giant('gas-giant', 317.8, 69_911, 5.2);
    within(field('jupiter', jupiter, 9.925, asGas), 417, 1.3);
    const [uranus, asIce] = giant('ice-giant', 14.54, 25_362, 19.2);
    within(field('uranus', uranus, 17.24, asIce), 22.8, 1.5);
    const separated = { start: { layering: 'layered' } } as const;
    within(field('ganymede', GANYMEDE, 171.7, separated), 0.72, 2.5);
    expect(field('venus', VENUS, 5832)).toBeUndefined();
    expect(field('mars', MARS, 24.6)).toBeUndefined();
  });

  it('fields that fit poorly: Mercury, Saturn and Neptune come too strong', () => {
    // Mercury's 0.195 µT (Anderson et al. 2011, Science 333, 1859) is some 12 times less than the law's: see `fieldStrength.ts`.
    const mercury = field('mercury', MERCURY, 1407.6)! / 0.195;
    expect(mercury).toBeGreaterThan(5);
    expect(mercury).toBeLessThan(15);
    const [saturn, asGas] = giant('gas-giant', 95.16, 58_232, 9.5);
    expect(field('saturn', saturn, 10.66, asGas)! / 21.1).toBeLessThan(2.5);
    const [neptune, asIce] = giant('ice-giant', 17.15, 24_622, 30);
    expect(field('neptune', neptune, 16.1, asIce)! / 13.3).toBeLessThan(3);
  });

  it("salt: the Earth's sea some 36 g to the kg of water, and oceans under ice fresher", () => {
    const salt = (name: string, made: Made, start: Partial<BodyStateValues> = {}) => {
      const found: number[] = [];
      for (let k = 0; k < 40; k++) {
        const { values, fixed } = evolveMade(made, {
          rules: RULES,
          seed: `analogue-${name}-${k}`,
          start,
        });
        const world = presentDay(values, fixed, SUN.age);
        expect(world.salt !== undefined).toBe(world.ocean !== 'none');
        if (world.salt !== undefined) found.push(world.salt * 1000);
      }
      found.sort((a, b) => a - b);
      return found[found.length >> 1]!;
    };
    expect(Math.abs(salt('earth', EARTH) - 36)).toBeLessThan(5);
    // Europa's is only known to be over 1 (Hand & Chyba 2007, Icarus 189, 424).
    const europa = salt('europa', EUROPA);
    expect(europa).toBeGreaterThan(1);
    expect(europa).toBeLessThan(30);
    // A Titan's is spread through far more water.
    expect(salt('titan', TITAN, { layering: 'layered' })).toBeLessThan(europa);
  });

  it('once molten: the Earth, the Moon, Mars and Mercury early; the icy moons never', () => {
    const until = (made: Made) => {
      const { values, fixed, entries } = evolveMade(made, { rules: RULES });
      return onceMoltenOf(values, fixed, SUN.age, SUN.mass, entries)?.until;
    };
    for (const made of [EARTH, MOON, MARS, MERCURY]) expect(until(made)).toBe(1e7);
    for (const made of [EUROPA, GANYMEDE, CALLISTO]) expect(until(made)).toBeUndefined();
  });
});

describe("the analogues' life (S16c-34)", () => {
  const lives = (name: string, made: Made, start: Partial<BodyStateValues> = {}) =>
    Array.from({ length: RUNS }, (_, k) =>
      evolveMade(made, { rules: RULES, seed: `analogue-${name}-${k}`, start }),
    );
  type Out = ReturnType<typeof lives>[number];
  const dates = (runs: Out[], event: string) =>
    runs.flatMap((r) => r.entries.find((e) => e.event === event)?.time ?? []).sort((p, q) => p - q);
  const middle = (times: number[]) => times[times.length >> 1]! / GYR;

  const STAGE_YEARS = [OXYGEN_LIFE_YEARS, COMPLEX_LIFE_YEARS];

  it('Earth: life in every run whose seas last, as far on as its extinctions leave time for', () => {
    const runs = lives('earth', EARTH);
    const wet = runs.filter((r) => r.values.waterState === 'liquid' || r.values.snowballUntil > 0);
    expect(wet.length / RUNS).toBeGreaterThan(0.8);
    for (const r of wet) {
      // Each stage its years, from the last or from an extinction since: nothing else counts.
      let stage = 1;
      let clock = r.entries.find((e) => e.event === 'simple-life')!.time;
      const extinctions = r.entries.filter((e) => e.event === 'life-reset').map((e) => e.time);
      for (const until of [...extinctions, SUN.age]) {
        for (const years of STAGE_YEARS.slice(stage - 1)) {
          if (until - clock < years) break;
          clock += years;
          stage += 1;
        }
        clock = until;
      }
      // Oxygen too, but in a run whose snowballs never left it a billion years between them.
      expect(r.events.includes('oxygen-life')).toBe(stage >= 2);
      // Sentient life comes by chance, and never sooner than its years.
      const sentient = r.entries.find((e) => e.event === 'sentient-life')?.time;
      expect(r.values.life).toBe(sentient === undefined ? LIFE_STATES[stage] : 'sentient');
      if (sentient === undefined) continue;
      const complex = r.entries.find((e) => e.event === 'complex-life')!.time;
      const last = Math.max(complex, ...extinctions.filter((x) => x < sentient));
      expect(sentient - last).toBeGreaterThanOrEqual(SENTIENT_LIFE_YEARS);
    }
    // Snowballs, 1.65 a run, hold it back: 152 of the 200 reach complex life (the plan asked for
    // all), 17 are still making oxygen today, and 28 never had life (step 14c).
    expect(dates(runs, 'complex-life').length / RUNS).toBeGreaterThan(0.7);
    expect(dates(runs, 'oxygen-life').length / wet.length).toBeGreaterThan(0.98);
    // Billions of years after the Sun formed (the real ones: 0.8 to 1, about 2.2, and 3 to 4).
    expect(middle(dates(runs, 'simple-life'))).toBeCloseTo(0.8, 0);
    expect(Math.abs(middle(dates(runs, 'oxygen-life')) - 2.1)).toBeLessThan(0.3);
    expect(Math.abs(middle(dates(runs, 'complex-life')) - 3.3)).toBeLessThan(0.4);
    for (const r of wet) {
      const world = presentDay(r.values, r.fixed, SUN.age);
      if (lifeReached(r.values.life, 'oxygen-making')) {
        expect(world.atmosphere.oxygen).toBe(true);
      }
    }
  });

  it('Mars: life while its seas last, none since they froze; Venus: none', () => {
    for (const r of lives('mars', MARS)) {
      expect(r.values.life).toBe('none');
      const ended = r.entries.find((e) => e.event === 'life-ended')!;
      expect(ended.data).toEqual({ cause: 'froze' });
      expect(ended.time).toBe(r.entries.find((e) => e.event === 'water-froze')!.time);
    }
    for (const r of lives('venus', VENUS)) expect(r.values.life).toBe('none');
  });

  it('Europa: under its ice, simple and then complex; Ganymede’s ocean doesn’t touch its rock', () => {
    for (const r of lives('europa', EUROPA, { layering: 'layered' })) {
      expect(r.values).toMatchObject({ life: 'none' });
      expect(['complex', 'sentient']).toContain(r.values.lifeUnderIce);
      expect(r.events).not.toContain('oxygen-life');
    }
    for (const r of lives('ganymede', GANYMEDE, { layering: 'layered' })) {
      expect(r.values).toMatchObject({ subsurfaceOcean: true, lifeUnderIce: 'none' });
    }
  });
});

describe(`the analogues (at least ${PASS_SHARE * 100}% of ${RUNS} runs each)`, () => {
  it('Mercury: airless, dry, cratered or volcanic, its volcanoes silent before 3 Gyr', () => {
    const share = passShare(
      'mercury',
      MERCURY,
      (r) =>
        r.world.atmosphere.main === 'none' &&
        r.values.water === 0 &&
        r.world.ocean === 'none' &&
        (r.world.surface === 'cratered' || r.world.surface === 'volcanic') &&
        volcanismOverBefore(r, 3 * GYR),
    );
    expect(share).toBeGreaterThanOrEqual(PASS_SHARE);
  });

  it('Venus: a runaway greenhouse, over 30 bar of carbon dioxide, no water, over 500 K', () => {
    const share = passShare(
      'venus',
      VENUS,
      (r) =>
        r.values.runaway &&
        (r.values.air['carbon-dioxide'] ?? 0) > 30 &&
        r.world.atmosphere.main === 'carbon-dioxide' &&
        r.values.water === 0 &&
        r.world.temperature > 500,
    );
    expect(share).toBeGreaterThanOrEqual(PASS_SHARE);
  });

  it('Earth: liquid water for over 3.5 Gyr, nitrogen near 1 bar, temperate, plate tectonics', () => {
    const share = passShare(
      'earth',
      EARTH,
      (r) =>
        r.values.waterState === 'liquid' &&
        r.world.ocean === 'surface' &&
        r.values.wetYears > 3.5 * GYR &&
        r.world.atmosphere.main === 'nitrogen' &&
        r.world.atmosphere.pressure! > 0.5 &&
        r.world.atmosphere.pressure! < 2 &&
        r.world.temperature > 273 &&
        r.world.temperature < 310 &&
        r.values.tectonics === 'plate',
    );
    expect(share).toBeGreaterThanOrEqual(PASS_SHARE);
  });

  it('Mars: air under 0.1 bar, once wet and now dry or frozen, ice under the soil, volcanoes silent', () => {
    const share = passShare(
      'mars',
      MARS,
      (r) =>
        r.world.atmosphere.pressure! < 0.1 &&
        r.values.wetYears > 0 &&
        (r.values.waterState === 'ice' || r.values.waterState === 'none') &&
        r.world.ocean === 'none' &&
        r.world.ice.subsurface &&
        volcanismOverBefore(r, 4.6 * GYR),
    );
    expect(share).toBeGreaterThanOrEqual(PASS_SHARE);
  });

  it('the Moon: a magma ocean, lava plains, airless, its volcanoes silent before 3 Gyr', () => {
    const share = passShare(
      'moon',
      MOON,
      (r) =>
        r.start.melt === 'full' &&
        r.events.includes('lava-plains') &&
        r.world.atmosphere.main === 'none' &&
        volcanismOverBefore(r, 3 * GYR),
    );
    expect(share).toBeGreaterThanOrEqual(PASS_SHARE);
  });

  it('Io: volcanic today', () => {
    expect(passShare('io', IO, (r) => r.world.volcanic && r.world.surface === 'volcanic')).toBe(1);
  });

  it('Europa: an ocean under its ice today, not volcanic', () => {
    const share = passShare(
      'europa',
      EUROPA,
      (r) => r.world.ocean === 'under-ice' && r.world.surface === 'icy' && !r.world.volcanic,
    );
    expect(share).toBe(1);
  });

  // Made here without its layering draw, so unseparated: no ocean. Separated, as the real one is,
  // its rock's heat keeps one (`insulatedOcean`, sprint 16c's step 8; `processes.test.ts`).
  it('Ganymede: under `OCEAN_HEAT` today, unseparated, so no ocean under its ice, not volcanic, and old ice (S16c-12, S16c-18)', () => {
    const share = passShare(
      'ganymede',
      GANYMEDE,
      (r) =>
        r.values.heat < OCEAN_HEAT &&
        !r.world.volcanic &&
        r.world.ocean === 'none' &&
        r.world.surface === 'cratered-ice',
    );
    expect(share).toBe(1);
  });

  it('Callisto: neither volcanic nor an ocean under ice, never melted through, no lava plains, old ice', () => {
    const share = passShare(
      'callisto',
      CALLISTO,
      (r) =>
        !r.world.volcanic &&
        r.world.ocean === 'none' &&
        r.world.surface === 'cratered-ice' &&
        r.start.melt !== 'full' &&
        !r.events.includes('lava-plains'),
    );
    expect(share).toBe(1);
  });
});
