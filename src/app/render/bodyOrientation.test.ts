import { describe, expect, it } from 'vitest';
import { generateRealSystem } from '../../generation/scenarios/realSystem';
import { SANDBOX_EPOCH_JD } from '../../generation/scenarios/scenario';
import { jdFromCalendar, simTimeFromJd } from '../../foundation/math/time';
import { DEG } from '../../foundation/math/units';
import { cross, dot, norm, sub, type Vec3 } from '../../foundation/math/vec3';
import { planeToEcliptic } from '../../foundation/orbital/frames';
import { bodyPole, bodyWorldState, getBody, type Body } from '../../model/system/body';
import { bodyOrientation, longitudeOf, type BodyBasis } from '../../model/system/orientation';

const sys = generateRealSystem(SANDBOX_EPOCH_JD);
const earth = getBody(sys, 'earth');
const close = (a: Vec3, b: Vec3, tol = 1e-12) => expect(norm(sub(a, b))).toBeLessThan(tol);
const at = (b: Body, t: number) => bodyOrientation(b, t);

/** Rotation angle of the basis about the pole, from its prime meridian. */
const spinOf = (b: BodyBasis, ref: Vec3) => Math.atan2(dot(cross(ref, b.x), b.y), dot(ref, b.x));

// `model/system/orientation.ts`, against the real system, which only layers above it may import.
describe('bodyOrientation (S8b-5)', () => {
  it('is a right-handed orthonormal basis with +Y on the pole', () => {
    for (const id of ['earth', 'venus', 'uranus', 'moon', 'jupiter']) {
      const body = getBody(sys, id);
      const b = at(body, 12_345);
      close(b.y, bodyPole(body)!);
      for (const v of [b.x, b.y, b.z]) expect(norm(v)).toBeCloseTo(1, 12);
      expect(dot(b.x, b.y)).toBeCloseTo(0, 12);
      close(cross(b.x, b.y), b.z);
    }
  });

  it('puts the prime meridian at Q turned by W₀ at t = 0', () => {
    const rot = earth.rotation!;
    const q = planeToEcliptic(rot.pole, { x: 1, y: 0, z: 0 });
    expect(spinOf(at(earth, 0), q)).toBeCloseTo(
      rot.w0 > Math.PI ? rot.w0 - 2 * Math.PI : rot.w0,
      10,
    );
  });

  it('comes back after one sidereal day, and turns the other way for retrograde rotators', () => {
    const day = (2 * Math.PI) / earth.rotation!.wRate;
    close(at(earth, day).x, at(earth, 0).x, 1e-9);
    const q = { x: 1, y: 0, z: 0 };
    for (const [id, sign] of [
      ['earth', 1],
      ['venus', -1],
      ['uranus', -1],
    ] as const) {
      const body = getBody(sys, id);
      const step = 1e-3 / Math.abs(body.rotation!.wRate);
      const ref = planeToEcliptic(body.rotation!.pole, q);
      const d = spinOf(at(body, step), ref) - spinOf(at(body, 0), ref);
      expect(Math.sign(d), id).toBe(sign);
    }
  });

  it('keeps the ecliptic pole for a body without rotation data', () => {
    const fixed: Body = { ...earth, id: 'fictional' };
    delete fixed.rotation;
    const b = at(fixed, 1e6);
    close(b.y, { x: 0, y: 0, z: 1 });
    close(b.x, { x: 1, y: 0, z: 0 });
  });

  it('lines the map up with the real Earth: the Sun is over Greenwich near noon UTC', () => {
    // 2030-03-20 12:00 UTC, near the March equinox. The equation of time (about −7.5 min) puts
    // the sub-solar point about 2° east of Greenwich.
    const t = simTimeFromJd(
      sys.epochJd,
      jdFromCalendar({ year: 2030, month: 3, day: 20, hour: 12, minute: 0, second: 0 }),
    );
    expect(t).toBeGreaterThan(0);
    const toSun = sub(bodyWorldState(sys, 'sun', t).r, bodyWorldState(sys, 'earth', t).r);
    const lon = longitudeOf(at(earth, t), toSun) / DEG;
    expect(Math.abs(lon - 1.9)).toBeLessThan(2);
    // And at 18:00 UTC it is over the Pacific's edge, 90° west.
    const lon6 = longitudeOf(at(earth, t + 6 * 3600), toSun) / DEG;
    expect(Math.abs(lon6 - (1.9 - 90))).toBeLessThan(2.5);
  });
});
