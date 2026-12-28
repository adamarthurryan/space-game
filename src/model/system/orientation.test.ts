import { describe, expect, it } from 'vitest';
import { cross, norm, scale, sub, type Vec3 } from '../../foundation/math/vec3';
import { getBody, type Body } from './body';
import { bodyOrientation, longitudeOf } from './orientation';
import { syntheticSystem } from './testSystem';

// Checked against the real Earth, Venus and Uranus in `app/render/bodyOrientation.test.ts`.

const close = (a: Vec3, b: Vec3) => expect(norm(sub(a, b))).toBeLessThan(1e-12);

/** A body turning once in 1000 s (backwards if `retrograde`), its pole askew. */
function spinner(retrograde = false): Body {
  const wRate = ((retrograde ? -1 : 1) * 2 * Math.PI) / 1000;
  const system = syntheticSystem();
  return {
    ...getBody(system, system.rootId),
    rotation: { pole: { poleRa: 1.2, poleDec: 0.7 }, w0: 0.4, wRate },
  };
}

describe('the body-fixed frame (S8b-5)', () => {
  it('gives east longitudes from the prime meridian, whatever the height above the equator', () => {
    const b = bodyOrientation(spinner(), 123);
    const east = cross(b.y, b.x);
    expect(longitudeOf(b, b.x)).toBeCloseTo(0, 12);
    expect(longitudeOf(b, east)).toBeCloseTo(Math.PI / 2, 12);
    expect(longitudeOf(b, scale(east, -3))).toBeCloseTo(-Math.PI / 2, 12);
    expect(longitudeOf(b, sub(east, scale(b.y, 5)))).toBeCloseTo(Math.PI / 2, 12);
  });

  it('turns under a fixed direction: its longitude falls, or rises on a retrograde body', () => {
    for (const [retrograde, moved] of [
      [false, -Math.PI / 2],
      [true, Math.PI / 2],
    ] as const) {
      const body = spinner(retrograde);
      const fixed = bodyOrientation(body, 0).x;
      expect(longitudeOf(bodyOrientation(body, 250), fixed)).toBeCloseTo(moved, 10);
      close(bodyOrientation(body, 1000).x, fixed);
    }
  });
});
