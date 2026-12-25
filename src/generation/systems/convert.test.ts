import { describe, expect, it } from 'vitest';
import { J2000_JD } from '../../foundation/math/time';
import { AU_KM, DEG, SECONDS_PER_HOUR, TWO_PI } from '../../foundation/math/units';
import { angleBetween, negate } from '../../foundation/math/vec3';
import { planePole } from '../../foundation/orbital/frames';
import { bodyPole, validateBodySystem } from '../../model/system/body';
import { starFor } from './cloud';
import {
  atmosphereHeightOf,
  convertSystem,
  DAY_HOURS,
  equilibriumTemperature,
  GIANT_ATMOSPHERE_KM,
  isLocked,
  orbitPole,
  poleOf,
  ROCKY_ATMOSPHERE_KM,
} from './convert';
import { iceLinesFor } from './disk';
import { emptyWorkingSystem, runStages } from './generate';
import type { Ingredient, StarFacts, WorkingBody, WorkingSystem } from './types';

const sun = starFor('G', 1, 4.6e9, 1, 1);
const redDwarf = starFor('M', 0.3, 5e9, 1, 1);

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

const handMade = (star: StarFacts, bodies: WorkingBody[]): WorkingSystem => ({
  ...emptyWorkingSystem('conv'),
  star,
  disk: { mass: 0.01, lifetime: 5e6, innerEdge: 0.03, outerEdge: 50, iceLines: iceLinesFor(1) },
  bodies,
});

describe('the rules', () => {
  it('equilibrium temperature: about 255 K for the Earth, falling as 1/√a', () => {
    expect(equilibriumTemperature(1, 1)).toBeCloseTo(255, 0);
    expect(equilibriumTemperature(1, 4)).toBeCloseTo(255 / 2, 0);
  });

  it('locks planets close to the star (S13-23)', () => {
    expect(isLocked(body(1, 'rocky', 1, 1), sun)).toBe(false);
    expect(isLocked(body(1, 'rocky', 0.1, 1), sun)).toBe(true);
    expect(isLocked(body(1, 'gas-giant', 0.05, 10, 300), sun)).toBe(true); // a hot Jupiter
    expect(isLocked(body(1, 'gas-giant', 5, 10, 300), sun)).toBe(false);
    // Round a red dwarf, its temperate zone is locked.
    expect(isLocked(body(1, 'rocky', 0.1, 1), redDwarf)).toBe(true);
  });

  it('gives placeholder atmospheres (S13-24)', () => {
    expect(atmosphereHeightOf('gas-giant', 300, 100)).toBe(GIANT_ATMOSPHERE_KM);
    expect(atmosphereHeightOf('ice-giant', 15, 50)).toBe(GIANT_ATMOSPHERE_KM);
    expect(atmosphereHeightOf('rocky', 1, 255)).toBe(ROCKY_ATMOSPHERE_KM);
    expect(atmosphereHeightOf('rocky', 0.3, 255)).toBe(0);
    expect(atmosphereHeightOf('rocky', 1, 100)).toBe(0);
    expect(atmosphereHeightOf('icy', 2, 100)).toBe(0);
    expect(atmosphereHeightOf('icy', 2, 200)).toBe(ROCKY_ATMOSPHERE_KM);
    expect(atmosphereHeightOf('icy', 0.3, 200)).toBe(0);
  });

  it('converts a pole to RA and Dec, which `BodyRotation` reads back', () => {
    for (const v of [orbitPole(0, 0), orbitPole(30 * DEG, 1), orbitPole(170 * DEG, 4)]) {
      const back = planePole(poleOf(v));
      expect(angleBetween(back, v)).toBeLessThan(1e-12);
    }
    // The map plane's pole is the ecliptic pole: RA 270°, Dec 66.56°.
    const p = poleOf({ x: 0, y: 0, z: 1 });
    expect(p.poleRa / DEG).toBeCloseTo(270, 9);
    expect(p.poleDec / DEG).toBeCloseTo(66.56, 2);
  });
});

describe('convertSystem (S13-1, S13-23 to S13-25)', () => {
  const ws = handMade(sun, [
    body(2, 'rocky', 1, 1),
    body(1, 'rocky', 0.08, 0.5),
    body(3, 'gas-giant', 5, 10, 300),
  ]);
  const { system, planets, name } = convertSystem(ws, J2000_JD);

  it('makes a valid system with orbits from a, e and i in the map plane', () => {
    expect(validateBodySystem(system)).toEqual([]);
    expect(system.bodies['gen-star']!.name).toBe(name);
    expect(system.bodies['gen-star']!.star?.type).toBe('G');
    for (const b of ws.bodies) {
      const o = system.bodies[b.id]!.orbit!;
      expect(o.a).toBeCloseTo(b.a * AU_KM, 3);
      expect(o.e).toBe(b.e);
      expect(o.i).toBe(b.i);
      expect(o.plane).toBeUndefined();
      for (const x of [o.lan, o.argp, o.meanAnomaly]) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThan(TWO_PI);
      }
    }
    // Numbered outward, whatever the IDs.
    expect(planets.map((p) => p.id)).toEqual(['gen-p1', 'gen-p2', 'gen-p3']);
    expect(system.bodies['gen-p2']!.name).toBe(`${name} II`);
    expect(planets.map((p) => p.kind)).toEqual(['rocky', 'rocky', 'gas-giant']);
  });

  it('a locked planet spins once per orbit about its orbit pole', () => {
    const inner = system.bodies['gen-p1']!;
    expect(planets[0]!.locked).toBe(true);
    expect(inner.rotation!.wRate).toBeCloseTo(inner.orbit!.meanMotion, 15);
    const pole = orbitPole(inner.orbit!.i, inner.orbit!.lan);
    expect(angleBetween(bodyPole(inner)!, pole)).toBeLessThan(1e-9);
  });

  it('a free planet has a day of 8 to 40 hours', () => {
    expect(planets[1]!.locked).toBe(false);
    const day = TWO_PI / Math.abs(system.bodies['gen-p2']!.rotation!.wRate) / SECONDS_PER_HOUR;
    expect(day).toBeGreaterThanOrEqual(DAY_HOURS[0]);
    expect(day).toBeLessThanOrEqual(DAY_HOURS[1]);
  });

  it('needs the star, and leaves its input unchanged', () => {
    const before = structuredClone(ws);
    convertSystem(ws, J2000_JD);
    expect(ws).toEqual(before);
    expect(() => convertSystem(emptyWorkingSystem('x'), J2000_JD)).toThrow(/star/);
  });

  it("a body's draws come from its own stream (S13-3)", () => {
    const fewer = convertSystem({ ...ws, bodies: ws.bodies.slice(0, 2) }, J2000_JD).system;
    expect(fewer.bodies['gen-p2']!.orbit).toEqual(system.bodies['gen-p2']!.orbit);
    expect(fewer.bodies['gen-p2']!.rotation).toEqual(system.bodies['gen-p2']!.rotation);
  });
});

describe('spins over many seeds (S13-23)', () => {
  const systems = Array.from({ length: 200 }, (_, k) =>
    convertSystem(runStages(`spin-${k}`), J2000_JD),
  );
  const free = systems.flatMap(({ system, planets }) =>
    planets.filter((p) => !p.locked).map((p) => system.bodies[p.id]!),
  );

  it('tilts are usually small, a few retrograde', () => {
    // The spin axis is the pole, or its opposite for a retrograde rate.
    const tilts = free.map((b) => {
      const pole = bodyPole(b)!;
      const axis = b.rotation!.wRate > 0 ? pole : negate(pole);
      return angleBetween(axis, orbitPole(b.orbit!.i, b.orbit!.lan));
    });
    const sorted = [...tilts].sort((a, b) => a - b);
    expect(sorted[Math.floor(sorted.length / 2)]! / DEG).toBeLessThan(15);
    const retrograde = free.filter((b) => b.rotation!.wRate < 0).length / free.length;
    expect(retrograde).toBeGreaterThan(0.01);
    expect(retrograde).toBeLessThan(0.1);
  });

  it('locked planets lie inside the free ones', () => {
    let locked = 0;
    for (const { planets } of systems) {
      const flags = planets.map((p) => p.locked);
      locked += flags.filter(Boolean).length;
      const firstFree = flags.indexOf(false);
      if (firstFree >= 0) expect(flags.lastIndexOf(true)).toBeLessThan(firstFree);
    }
    expect(locked).toBeGreaterThan(0);
  });
});
