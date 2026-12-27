import { describe, expect, it } from 'vitest';
import { next } from '../../foundation/math/rng';
import { J2000_JD } from '../../foundation/math/time';
import { validateBodySystem } from '../../model/system/body';
import { totalOf } from './cores';
import { convertSystem } from './convert';
import { emptyWorkingSystem, generateSystem, STAGES, summaryOf } from './generate';
import { stageRng } from './seed';
import { evolutionStage } from './evolution/evolve';
import type { DepositRule } from './evolution/deposits/rule';
import { BULK_CRUST, bodyTonnes, regionalTonnes, SETTING_SHAPE } from './evolution/deposits/size';
import { RULES } from './evolution/rules';
import { PROCESSES } from './evolution/processes';
import { STAR_ID, type WorkingSystem } from './types';

const round = (x: number, digits = 4) => Number(x.toPrecision(digits));

describe('generateSystem (S13-1)', () => {
  it('the same seed gives a deep-equal result; 42 and "42" are the same seed', () => {
    const a = generateSystem({ seed: 'Tavira', epochJd: J2000_JD });
    expect(generateSystem({ seed: 'Tavira', epochJd: J2000_JD })).toEqual(a);
    expect(generateSystem({ seed: ' 42 ', epochJd: J2000_JD })).toEqual(
      generateSystem({ seed: String(42), epochJd: J2000_JD }),
    );
    expect(generateSystem({ seed: 'other', epochJd: J2000_JD }).summary).not.toEqual(a.summary);
  });

  it('gives a valid system with a star, and survives a JSON round trip', () => {
    const g = generateSystem({ seed: 'abc', epochJd: J2000_JD });
    expect(validateBodySystem(g.system)).toEqual([]);
    const { planets, moons, smallBodies } = g.summary;
    const made = [...planets, ...moons, ...smallBodies].map((b) => b.id);
    expect(moons.length).toBeGreaterThan(0);
    expect(Object.keys(g.system.bodies)).toEqual([STAR_ID, ...made]);
    const star = g.system.bodies[STAR_ID]!;
    expect(star.star?.type).toBe(g.summary.star.type);
    expect(g.history[STAR_ID]!.length).toBeGreaterThan(0);
    expect(JSON.parse(JSON.stringify(g))).toEqual(g);
  });

  it('refuses a bad seed', () => {
    expect(() => generateSystem({ seed: 'a/b', epochJd: J2000_JD })).toThrow(RangeError);
    expect(() => generateSystem({ seed: '', epochJd: J2000_JD })).toThrow(RangeError);
  });

  it('records a few seeds, so an accidental change shows up', () => {
    const facts = ['1', 'Tavira', 'sprint-13'].map((seed) => {
      const { star, disk } = generateSystem({ seed, epochJd: J2000_JD }).summary;
      return {
        seed,
        type: star.type,
        mass: round(star.mass),
        age: round(star.age, 3),
        metallicity: round(star.metallicity, 3),
        earlyHeat: round(star.earlyHeat, 3),
        diskMass: round(disk.mass, 3),
        diskLifetime: round(disk.lifetime, 3),
        innerEdge: round(disk.innerEdge, 3),
        outerEdge: round(disk.outerEdge, 3),
      };
    });
    expect(facts).toMatchInlineSnapshot(`
      [
        {
          "age": 7720000000,
          "diskLifetime": 2410000,
          "diskMass": 0.0214,
          "earlyHeat": 2.72,
          "innerEdge": 0.035,
          "mass": 0.8842,
          "metallicity": 0.896,
          "outerEdge": 32.2,
          "seed": "1",
          "type": "K",
        },
        {
          "age": 7720000000,
          "diskLifetime": 500000,
          "diskMass": 0.00202,
          "earlyHeat": 1.79,
          "innerEdge": 0.0491,
          "mass": 0.9869,
          "metallicity": 0.967,
          "outerEdge": 57.3,
          "seed": "Tavira",
          "type": "G",
        },
        {
          "age": 4120000000,
          "diskLifetime": 6040000,
          "diskMass": 0.0116,
          "earlyHeat": 1.44,
          "innerEdge": 0.0452,
          "mass": 0.9855,
          "metallicity": 1.33,
          "outerEdge": 48.3,
          "seed": "sprint-13",
          "type": "G",
        },
      ]
    `);
  });

  it('stage 5 leaves every planet’s μ and orbit exactly as they were (S14-2)', () => {
    for (const seed of ['1', 'Tavira', 'sprint-13', '5', '42', '85']) {
      // Before stage 5, and after it (stage 6 may strip an envelope, S15-16).
      let before = emptyWorkingSystem(seed);
      let bombarded = before;
      for (const [name, stage] of STAGES) {
        if (name === 'evolution') break;
        if (name === 'bombardment') before = bombarded;
        bombarded = stage(bombarded, stageRng(seed, name));
      }
      expect(before.bodies.length).toBeGreaterThan(0);
      // The conversion needs each planet's present day: stage 6 with no processes or rules makes
      // it from the starting values, changing no mass.
      const converted = (ws: WorkingSystem) =>
        convertSystem(evolutionStage(ws, stageRng(seed, 'evolution'), [], []), J2000_JD).system;
      const settled = converted(before);
      const after = converted(bombarded);
      for (const { id } of before.bodies) {
        expect(after.bodies[id]!.mu, `${seed} ${id}`).toBe(settled.bodies[id]!.mu);
        expect(after.bodies[id]!.orbit, `${seed} ${id}`).toEqual(settled.bodies[id]!.orbit);
      }
    }
  });

  it('records the planets of a few seeds, rounded', () => {
    const planets = ['1', 'Tavira', 'sprint-13'].map((seed) => {
      const { system, summary } = generateSystem({ seed, epochJd: J2000_JD });
      return {
        seed,
        name: summary.name,
        migration: summary.migration,
        counts: summary.counts,
        planets: summary.planets.map((p) => {
          const b = system.bodies[p.id]!;
          const day = (2 * Math.PI) / b.rotation!.wRate / 3600;
          return [
            `${p.name} (${p.id}) ${p.kind} ${round(p.a, 3)} AU e ${round(b.orbit!.e, 2)} ${round(totalOf(p.mass), 3)} M⊕`,
            `${round(p.radius, 3)} R⊕ ${Math.round(p.temperature)} K`,
            `${p.locked ? 'locked' : 'free'} day ${round(day, 3)} h atm ${round(b.atmosphereHeight, 3)} km ${b.world!.surface}`,
          ].join(', ');
        }),
      };
    });
    expect(planets).toMatchInlineSnapshot(`
      [
        {
          "counts": {
            "asteroids": 27,
            "comets": 7,
            "dwarfPlanets": 2,
            "gasGiants": 1,
            "iceGiants": 1,
            "moons": 10,
            "planets": 7,
            "removed": 0,
          },
          "migration": "none",
          "name": "Goka",
          "planets": [
            "Goka I (gen-p1) rocky 0.189 AU e 0.018 1.77 M⊕, 1.18 R⊕ 511 K, locked day 763 h atm 0 km volcanic",
            "Goka II (gen-p2) sub-neptune 0.323 AU e 0.084 2.88 M⊕, 2.25 R⊕ 391 K, locked day 1710 h atm 1000 km gaseous",
            "Goka III (gen-p3) sub-neptune 0.573 AU e 0.024 3.58 M⊕, 1.92 R⊕ 293 K, free day -29.5 h atm 1000 km gaseous",
            "Goka IV (gen-p4) sub-neptune 0.914 AU e 0.12 3.44 M⊕, 2.25 R⊕ 233 K, free day 31.8 h atm 1000 km gaseous",
            "Goka V (gen-p5) sub-neptune 1.7 AU e 0.011 9.49 M⊕, 2.01 R⊕ 170 K, free day 9.71 h atm 1000 km gaseous",
            "Goka VI (gen-p6) gas-giant 6.85 AU e 0.086 883 M⊕, 10.7 R⊕ 85 K, free day 10.9 h atm 1000 km gaseous",
            "Goka VII (gen-p7) ice-giant 29.1 AU e 0.05 26 M⊕, 4.96 R⊕ 41 K, free day 27.7 h atm 1000 km gaseous",
          ],
          "seed": "1",
        },
        {
          "counts": {
            "asteroids": 38,
            "comets": 7,
            "dwarfPlanets": 2,
            "gasGiants": 0,
            "iceGiants": 0,
            "moons": 0,
            "planets": 10,
            "removed": 0,
          },
          "migration": "compact-chain",
          "name": "Feba",
          "planets": [
            "Feba I (gen-p1) rocky 0.0703 AU e 0 0.261 M⊕, 0.702 R⊕ 947 K, locked day 164 h atm 0 km cratered",
            "Feba II (gen-p2) rocky 0.0815 AU e 0.0039 0.0927 M⊕, 0.531 R⊕ 879 K, locked day 205 h atm 0 km cratered",
            "Feba III (gen-p3) rocky 0.0946 AU e 0.0083 0.485 M⊕, 0.826 R⊕ 816 K, locked day 257 h atm 0 km cratered",
            "Feba IV (gen-p4) rocky 0.11 AU e 0.03 0.296 M⊕, 0.719 R⊕ 758 K, locked day 321 h atm 0 km cratered",
            "Feba V (gen-p5) rocky 0.133 AU e 0.0081 0.72 M⊕, 0.928 R⊕ 689 K, locked day 428 h atm 0 km cratered",
            "Feba VI (gen-p6) rocky 0.154 AU e 0.023 0.367 M⊕, 0.764 R⊕ 639 K, locked day 535 h atm 0 km cratered",
            "Feba VII (gen-p7) rocky 0.187 AU e 0.047 1.08 M⊕, 1.01 R⊕ 581 K, locked day 713 h atm 0 km cratered",
            "Feba VIII (gen-p8) rocky 0.263 AU e 0.053 1.37 M⊕, 1.1 R⊕ 490 K, locked day 1190 h atm 358 km volcanic",
            "Feba IX (gen-p9) icy 10.1 AU e 0.1 3.51 M⊕, 1.76 R⊕ 79 K, free day 22.5 h atm 28.4 km icy",
            "Feba X (gen-p10) icy 20.1 AU e 0.049 0.176 M⊕, 0.838 R⊕ 56 K, free day 8.75 h atm 39.8 km cratered-ice",
          ],
          "seed": "Tavira",
        },
        {
          "counts": {
            "asteroids": 42,
            "comets": 13,
            "dwarfPlanets": 1,
            "gasGiants": 2,
            "iceGiants": 0,
            "moons": 12,
            "planets": 9,
            "removed": 0,
          },
          "migration": "none",
          "name": "Ibille",
          "planets": [
            "Ibille I (gen-p1) rocky 0.172 AU e 0.055 1.59 M⊕, 1.13 R⊕ 605 K, locked day 630 h atm 0 km volcanic",
            "Ibille II (gen-p2) sub-neptune 0.316 AU e 0.047 3.91 M⊕, 2.25 R⊕ 446 K, locked day 1570 h atm 1000 km gaseous",
            "Ibille III (gen-p3) sub-neptune 0.577 AU e 0.013 3.95 M⊕, 1.76 R⊕ 330 K, free day 23.5 h atm 1000 km gaseous",
            "Ibille IV (gen-p4) sub-neptune 1.07 AU e 0.052 7.95 M⊕, 2.14 R⊕ 242 K, free day 11.6 h atm 1000 km gaseous",
            "Ibille V (gen-p5) sub-neptune 1.45 AU e 0.06 4.62 M⊕, 1.74 R⊕ 208 K, free day 26.2 h atm 1000 km gaseous",
            "Ibille VI (gen-p6) sub-neptune 2.21 AU e 0.032 6.78 M⊕, 2.03 R⊕ 169 K, free day 10.2 h atm 1000 km gaseous",
            "Ibille VII (gen-p7) gas-giant 4.75 AU e 0.077 214 M⊕, 11.4 R⊕ 115 K, free day 17.8 h atm 1000 km gaseous",
            "Ibille VIII (gen-p8) gas-giant 13.7 AU e 0.065 273 M⊕, 11.3 R⊕ 68 K, free day 21.8 h atm 1000 km gaseous",
            "Ibille IX (gen-p9) icy 32 AU e 0.017 7.7 M⊕, 2.3 R⊕ 44 K, free day 38 h atm 3.42 km icy",
          ],
          "seed": "sprint-13",
        },
      ]
    `);
  });
});

/** A hand-made deposit table that places something on nearly every body, reading every part of
 *  the input, for the generator 8 equality test (S16-7). */
const BUSY: readonly DepositRule[] = [
  {
    id: 'busy-rock',
    material: 'silicate-rock',
    applies: () => true,
    when: (input) => input.past.melt !== 'none' || input.fixed.mass > 0,
    odds: 1,
    grade: 'bulk',
    setting: (input) => (input.world ? 'crust' : 'body'),
    tonnes: (input, rng) =>
      input.world ? regionalTonnes(input, BULK_CRUST, rng) : bodyTonnes(input.fixed, 0.5),
    rests: ['melt'],
  },
  {
    id: 'busy-metal',
    material: 'iron-nickel',
    applies: (input) => input.role === 'small-body',
    when: () => true,
    odds: (input) => Math.min(0.9, 0.5 * input.chemistry.elements.sulfur),
    grade: (input, rng) => (input.past.brokenCore || next(rng) < 0.5 ? 'rich' : 'lean'),
    setting: 'body',
    tonnes: (input) => bodyTonnes(input.fixed, 0.1),
    rests: ['brokenCore'],
  },
  {
    id: 'busy-craters',
    material: 'sulfide-ore',
    applies: (input) => input.world !== undefined,
    when: (input) => input.past.impacts.length > 0,
    each: (input) => input.past.impacts.map((i, k) => ({ key: `c${k}`, craterKm: i.craterKm })),
    odds: 0.5,
    grade: 'lean',
    setting: 'crater',
    tonnes: (input, rng, instance) =>
      regionalTonnes(input, SETTING_SHAPE.crater, rng, instance?.craterKm),
    rests: ['impacts'],
  },
];

/** Removes every `deposits` key in place, and returns `x`. */
function withoutDeposits<T>(x: T): T {
  if (Array.isArray(x)) for (const y of x) withoutDeposits(y);
  else if (typeof x === 'object' && x !== null) {
    const o = x as Record<string, unknown>;
    delete o['deposits'];
    for (const v of Object.values(o)) withoutDeposits(v);
  }
  return x;
}

describe('the deposit step (S16-7)', () => {
  it('changes nothing but the deposits: generator 8 equality over 200 seeds', () => {
    let placed = 0;
    for (let k = 0; k < 200; k++) {
      const seed = `equal-${k}`;
      let before = emptyWorkingSystem(seed);
      for (const [name, stage] of STAGES.slice(0, -1)) before = stage(before, stageRng(seed, name));
      const made = (deposits: readonly DepositRule[] | null) => {
        const ws = evolutionStage(before, stageRng(seed, 'evolution'), RULES, PROCESSES, deposits);
        const converted = convertSystem(ws, J2000_JD);
        return { ws, system: converted.system, summary: summaryOf(ws, converted) };
      };
      const skipped = made(null);
      const busy = made(BUSY);
      placed += Object.keys(busy.ws.deposits).length;
      expect(skipped.ws.deposits).toEqual({});
      // With today's empty table, the step changes nothing at all.
      if (k < 20) expect(made([])).toEqual(skipped);
      expect(withoutDeposits(busy), seed).toEqual(withoutDeposits(skipped));
    }
    expect(placed).toBeGreaterThan(200 * 20);
  });
});
