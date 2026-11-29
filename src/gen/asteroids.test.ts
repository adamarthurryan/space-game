import { describe, expect, it } from 'vitest';
import { AU_KM } from '../math/units';
import { norm, sub, vec3 } from '../math/vec3';
import { buildBodySystem, bodyWorldState, getBody, validateBodySystem } from '../sim/body';
import { computeTrajectory } from '../sim/trajectory';
import { ASTEROIDS } from './data/asteroids';
import { HORIZONS_ASTEROIDS } from './fixtures/horizonsAsteroids';
import { ASTEROID_DENSITY, asteroidInput, generateRealSystem } from './realSystem';
import { SANDBOX_EPOCH_JD } from './scenario';

const sys = generateRealSystem(SANDBOX_EPOCH_JD);

describe('the asteroid sample (S8-20, S8-21)', () => {
  it('builds a valid system with every row, IDs unique, deterministic', () => {
    expect(validateBodySystem(sys)).toEqual([]);
    expect(new Set(ASTEROIDS.map((a) => a.id)).size).toBe(ASTEROIDS.length);
    for (const a of ASTEROIDS) expect(getBody(sys, a.id).parentId).toBe('sun');
    expect(generateRealSystem(SANDBOX_EPOCH_JD)).toEqual(sys);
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
