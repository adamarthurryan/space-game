/**
 * The sprint 7 "done when" on the real system (planning/archive/sprint-7.md, test 29): Hohmann to Mars
 * from a 300 km circular Earth orbit finds the January 2031 window, Mars' 1.85° plane, and an
 * ejection of 3.3–3.7 km/s.
 */

import { describe, expect, it } from 'vitest';
import { createSandboxWorld } from '../../generation/scenarios/scenario';
import { DEG } from '../../foundation/math/units';
import { calendarFromJd, jdFromSimTime } from '../../foundation/math/time';
import { vec3 } from '../../foundation/math/vec3';
import { hohmannToTarget } from '../planning/transfer';
import { getBody } from '../../model/system/body';
import { setTarget, spawnShip } from './actions';

describe('Hohmann to Mars on the real system (S7-15)', () => {
  it('finds the window around the start of 2031, with an ejection of 3.3–3.7 km/s', () => {
    const w = createSandboxWorld();
    const earth = getBody(w.system, 'earth');
    const r = earth.radius + 300;
    const s = spawnShip(w, {
      designId: 'starship',
      orbit: {
        parentId: 'earth',
        t: w.clock.t,
        r: vec3(r, 0, 0),
        v: vec3(0, Math.sqrt(earth.mu / r), 0),
      },
    });
    if (!s.ok) throw new Error(s.error);
    setTarget(w, s.value, { kind: 'body', id: 'mars' });
    const res = hohmannToTarget(w, s.value, { capture: true });
    if (!res.ok) throw new Error(res.error);
    const dep = res.nodes[0]!;
    const date = calendarFromJd(jdFromSimTime(w.system.epochJd, dep.t));
    const read = (k: string) => res.info.readouts.find((x) => x.key === k)?.value;
    const months = (date.year - 2031) * 12 + (date.month - 1) + date.day / 30;
    expect(Math.abs(months)).toBeLessThan(2);
    // Earth is near perihelion in January and Mars near perihelion at arrival, so the transfer
    // between the real radii is cheaper than the circular 1 → 1.524 AU one (v∞ 2.95 km/s).
    expect(read('v∞')!).toBeGreaterThan(2.2);
    expect(read('v∞')!).toBeLessThan(3.1);
    const dv = Math.hypot(dep.dv.prograde, dep.dv.normal, dep.dv.radial);
    expect(dv).toBeGreaterThan(3.3);
    expect(dv).toBeLessThan(3.7);
    const inc = read('Relative inclination')! / DEG;
    expect(inc).toBeGreaterThan(1.8);
    expect(inc).toBeLessThan(1.9);
  });
});
