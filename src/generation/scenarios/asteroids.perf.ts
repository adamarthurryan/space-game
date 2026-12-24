/**
 * The asteroids' cost on a trajectory (S8-21, S10-16): `npm run perf`, not part of `npm test`.
 * A main-belt crossing with the 500 asteroids' extra SOIs must stay within 4× the time without
 * them (or 50 ms). Wall-clock timing is the point here, so the determinism rule is lifted.
 */

/* eslint-disable no-restricted-properties */

import { describe, expect, it } from 'vitest';
import { AU_KM } from '../../foundation/math/units';
import { vec3 } from '../../foundation/math/vec3';
import { buildBodySystem, getBody } from '../../model/system/body';
import { computeTrajectory } from '../../model/sim/trajectory';
import { ASTEROIDS } from './data/asteroids';
import { generateRealSystem } from './realSystem';
import { SANDBOX_EPOCH_JD } from './scenario';

const sys = generateRealSystem(SANDBOX_EPOCH_JD);

describe('the asteroid sample (S8-21, S10-16)', () => {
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
    const time = (s: typeof sys) => {
      const t0 = performance.now();
      for (let k = 0; k < 5; k++) computeTrajectory(s, start);
      return performance.now() - t0;
    };
    time(sys);
    const a = time(without);
    const b = time(sys);
    console.log(`belt crossing: ${a.toFixed(1)} ms without asteroids, ${b.toFixed(1)} ms with`);
    expect(b).toBeLessThan(Math.max(4 * a, 50));
  });
});
