import { describe, expect, it } from 'vitest';
import { AU_KM } from '../math/units';
import { norm, sub, vec3 } from '../math/vec3';
import { buildBodySystem, bodyWorldState, getBody, validateBodySystem } from '../sim/body';
import { computeTrajectory } from '../sim/trajectory';
import { ASTEROIDS, SBDB_FETCHED, SBDB_SAMPLE_FETCHED } from './data/asteroids';
import { HORIZONS_ASTEROIDS } from './fixtures/horizonsAsteroids';
import {
  ASTEROID_DEFAULT_DIAMETER,
  ASTEROID_DENSITY,
  asteroidInput,
  diameterFromH,
  generateRealSystem,
} from './realSystem';
import { SANDBOX_EPOCH_JD } from './scenario';

const sys = generateRealSystem(SANDBOX_EPOCH_JD);

/** Sprint 8's 30 (S8-20), first and in this order: number and ID. */
const SAMPLE: readonly [number, string][] = [
  [1, 'ceres'],
  [2, 'pallas'],
  [3, 'juno'],
  [4, 'vesta'],
  [5, 'astraea'],
  [6, 'hebe'],
  [7, 'iris'],
  [10, 'hygiea'],
  [16, 'psyche'],
  [21, 'lutetia'],
  [52, 'europa-52'],
  [87, 'sylvia'],
  [243, 'ida'],
  [253, 'mathilde'],
  [951, 'gaspra'],
  [433, 'eros'],
  [1036, 'ganymed'],
  [1566, 'icarus'],
  [1862, 'apollo'],
  [3200, 'phaethon'],
  [4179, 'toutatis'],
  [25143, 'itokawa'],
  [65803, 'didymos'],
  [99942, 'apophis'],
  [101955, 'bennu'],
  [162173, 'ryugu'],
  [469219, 'kamooalewa'],
  [624, 'hektor'],
  [588, 'achilles'],
  [2060, 'chiron'],
];

/** Mean motion of a heliocentric orbit of semi-major axis a (AU), deg/d (Gaussian constant). */
const meanMotion = (a: number) => (0.01720209895 / Math.PI) * 180 * a ** -1.5;

describe('the asteroid sample (S8-20, S8-21, S10-16)', () => {
  it('has 500 rows, IDs and numbers unique, and builds a valid, deterministic system', () => {
    expect(ASTEROIDS).toHaveLength(500);
    expect(new Set(ASTEROIDS.map((a) => a.id)).size).toBe(500);
    expect(new Set(ASTEROIDS.map((a) => a.number)).size).toBe(500);
    expect(validateBodySystem(sys)).toEqual([]);
    for (const a of ASTEROIDS) expect(getBody(sys, a.id).parentId).toBe('sun');
    expect(generateRealSystem(SANDBOX_EPOCH_JD)).toEqual(sys);
    // An ID or a name never takes a planet's or a moon's.
    const names = ASTEROIDS.map((a) => getBody(sys, a.id).name);
    expect(new Set(Object.values(sys.bodies).map((b) => b.name)).size).toBe(
      Object.keys(sys.bodies).length,
    );
    expect(names).toContain('85 Io');
    expect(names).toContain('106 Dione');
    expect(getBody(sys, 'io-85').class).toBe('asteroid');
    expect(getBody(sys, 'io').class).toBe('moon');
  });

  it("keeps sprint 8's 30 first and unchanged", () => {
    expect(ASTEROIDS.slice(0, 30).map((a) => [a.number, a.id])).toEqual(SAMPLE);
    expect(SBDB_SAMPLE_FETCHED).toBe('2026-11-29');
    expect(SBDB_FETCHED).toBe('2026-12-01');
    // Pinned values of the 30 as sprint 8 fetched them.
    const ceres = ASTEROIDS[0]!;
    expect([ceres.epochJd, ceres.a, ceres.e]).toEqual([
      2461200.5, 2.765552595034094, 0.07969229514816586,
    ]);
    expect(ASTEROIDS.find((a) => a.id === 'bennu')!.epochJd).toBe(2455562.5);
    expect(ASTEROIDS.find((a) => a.id === 'kamooalewa')!.diameter).toBeUndefined();
    expect(ASTEROIDS.slice(0, 30).every((a) => a.h === undefined)).toBe(true);
  });

  it('then has 300 main-belt asteroids, 150 near-Earth asteroids and 20 Jupiter trojans', () => {
    const q = (a: (typeof ASTEROIDS)[number]) => a.a * (1 - a.e);
    const belt = ASTEROIDS.slice(30, 330);
    const nea = ASTEROIDS.slice(330, 480);
    const trojans = ASTEROIDS.slice(480);
    expect(trojans).toHaveLength(20);
    for (const a of belt) {
      expect(a.a, a.id).toBeGreaterThan(2);
      expect(a.a, a.id).toBeLessThan(4.6);
      expect(q(a), a.id).toBeGreaterThan(1.3);
      expect(a.diameter, a.id).toBeGreaterThan(50);
    }
    // Largest first.
    expect(belt[0]!.id).toBe('interamnia');
    for (const a of nea) expect(q(a), a.id).toBeLessThan(1.3);
    for (const a of trojans) {
      expect(a.a, a.id).toBeGreaterThan(5);
      expect(a.a, a.id).toBeLessThan(5.5);
    }
  });

  it('has every element in range, n consistent with a', () => {
    for (const a of ASTEROIDS) {
      expect(a.e, a.id).toBeGreaterThanOrEqual(0);
      expect(a.e, a.id).toBeLessThan(1);
      expect(a.i, a.id).toBeGreaterThanOrEqual(0);
      expect(a.i, a.id).toBeLessThanOrEqual(180);
      for (const deg of [a.om, a.w, a.ma]) {
        expect(deg, a.id).toBeGreaterThanOrEqual(0);
        expect(deg, a.id).toBeLessThan(360);
      }
      expect(a.n / meanMotion(a.a), a.id).toBeCloseTo(1, 3);
      expect(a.epochJd, a.id).toBeGreaterThan(2440000);
      if (a.gm !== undefined) expect(a.gm, a.id).toBeGreaterThan(0);
      if (a.diameter !== undefined) expect(a.diameter, a.id).toBeGreaterThan(0);
      // H only where there is no diameter.
      if (a.h !== undefined) expect(a.diameter, a.id).toBeUndefined();
    }
  });

  it('estimates a missing diameter from H at an albedo of 0.14', () => {
    const row = ASTEROIDS.find((a) => a.id === 'a16960')!;
    expect(row.name).toBe('1998 QS52');
    expect(getBody(sys, 'a16960').name).toBe('1998 QS52');
    expect(row.diameter).toBeUndefined();
    expect(getBody(sys, 'a16960').radius).toBeCloseTo(diameterFromH(row.h!) / 2, 12);
    // Kamoʻoalewa's H (24.3) would give about the default it has.
    expect(diameterFromH(24.3) / ASTEROID_DEFAULT_DIAMETER).toBeCloseTo(1, 0);
    expect(diameterFromH(15)).toBeGreaterThan(1);
    expect(diameterFromH(15)).toBeLessThan(5);
  });

  it('keeps Ceres a dwarf planet, numbers a name another body has, and spells Kamoʻoalewa', () => {
    expect(getBody(sys, 'ceres').class).toBe('dwarf-planet');
    expect(getBody(sys, 'vesta').class).toBe('asteroid');
    expect(getBody(sys, 'europa-52').name).toBe('52 Europa');
    expect(getBody(sys, 'europa').name).toBe('Europa');
    expect(getBody(sys, 'kamooalewa').name).toBe('Kamoʻoalewa');
  });

  it('is major (with an SOI) above 10¹⁹ kg, by SBDB GM or the default density', () => {
    const major = ASTEROIDS.filter((a) => getBody(sys, a.id).major).map((a) => a.id);
    expect(major.sort()).toEqual(
      [
        'ceres',
        'pallas',
        'juno',
        'vesta',
        'hygiea',
        'psyche',
        'europa-52',
        'sylvia',
        'hektor',
        // Sprint 10's (S10-16).
        'bamberga',
        'camilla',
        'cybele',
        'davida',
        'doris',
        'eunomia',
        'euphrosyne',
        'interamnia',
        'patientia',
        'thisbe',
        'ursula',
      ].sort(),
    );
    expect(getBody(sys, 'ceres').soiRadius! / 1e4).toBeCloseTo(7.7, 0);
    expect(getBody(sys, 'bennu').soiRadius).toBeUndefined();
  });

  it('takes μ from the diameter at ASTEROID_DENSITY when SBDB has no GM', () => {
    const row = ASTEROIDS.find((a) => a.id === 'juno')!;
    expect(row.gm).toBeUndefined();
    const r = (row.diameter! / 2) * 1000;
    const mass = ASTEROID_DENSITY * (4 / 3) * Math.PI * r ** 3;
    expect(asteroidInput(row, SANDBOX_EPOCH_JD).mu / (6.6743e-20 * mass)).toBeCloseTo(1, 12);
  });

  it('matches Horizons at the element epoch, and stays plausible ten years on (two-body drift)', () => {
    // Vesta, Eros and Bennu (sprint 8), Interamnia, 2001 CP44 and Patroclus (sprint 10).
    expect(new Set(HORIZONS_ASTEROIDS.map((v) => v.id)).size).toBe(6);
    for (const v of HORIZONS_ASTEROIDS) {
      const row = ASTEROIDS.find((a) => a.id === v.id)!;
      const s = generateRealSystem(v.jd);
      const r = bodyWorldState(s, v.id, 0).r;
      const miss = norm(sub(r, vec3(...v.r))) / AU_KM;
      if (v.jd === row.epochJd) expect(miss, v.id).toBeLessThan(1e-5);
      else expect(miss, v.id).toBeLessThan(0.1);
    }
  });

  it('keeps a main-belt crossing cheap with the extra SOIs (logged, loose bound)', () => {
    const without = buildBodySystem(
      sys.epochJd,
      Object.values(sys.bodies).filter((b) => !ASTEROIDS.some((a) => a.id === b.id)),
    );
    // An ellipse from 1 to 3.2 AU, in the ecliptic.
    const rp = AU_KM;
    const ra = 3.2 * AU_KM;
    const mu = getBody(sys, 'sun').mu;
    const vp = Math.sqrt(mu * (2 / rp - 2 / (rp + ra)));
    const start = { parentId: 'sun', t: 0, r: vec3(rp, 0, 0), v: vec3(0, vp, 0) };
    // A wall-clock measurement in a test, not sim time.
    /* eslint-disable no-restricted-properties */
    const time = (s: typeof sys) => {
      const t0 = performance.now();
      for (let k = 0; k < 5; k++) computeTrajectory(s, start);
      return performance.now() - t0;
    };
    /* eslint-enable no-restricted-properties */
    time(sys);
    const a = time(without);
    const b = time(sys);
    console.log(`belt crossing: ${a.toFixed(1)} ms without asteroids, ${b.toFixed(1)} ms with`);
    expect(b).toBeLessThan(Math.max(4 * a, 50));
  });
});
