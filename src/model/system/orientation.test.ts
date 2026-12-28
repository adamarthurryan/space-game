import { describe, expect, it } from 'vitest';
import { add, cross, norm, normalize, scale, sub, type Vec3 } from '../../foundation/math/vec3';
import { eclipticToEquatorial } from '../../foundation/orbital/frames';
import { bodyLocalState, getBody, type Body } from './body';
import { bodyOrientation, longitudeOf, starTilt } from './orientation';
import { ringedSystem, syntheticSystem } from './testSystem';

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

describe('the tilt to the star (S16d-12)', () => {
  it('is against the planet’s orbit, a moon’s too, and past 90° for a backward spin', () => {
    const system = ringedSystem();
    const { r, v } = bodyLocalState(system, 'giant', 0);
    const n = normalize(cross(r, v));
    // The orbit's pole leant over by 0.5 rad.
    const lean = normalize(cross(n, { x: 1, y: 0, z: 0 }));
    const axis = eclipticToEquatorial(add(scale(n, Math.cos(0.5)), scale(lean, Math.sin(0.5))));
    const pole = { poleRa: Math.atan2(axis.y, axis.x), poleDec: Math.asin(axis.z) };
    for (const id of ['giant', 'giant-moon']) {
      getBody(system, id).rotation = { pole, w0: 0, wRate: 1e-4 };
      expect(starTilt(system, id), id).toBeCloseTo(0.5, 10);
      getBody(system, id).rotation = { pole, w0: 0, wRate: -1e-4 };
      expect(starTilt(system, id), id).toBeCloseTo(Math.PI - 0.5, 10);
    }
    delete getBody(system, 'giant').rotation;
    expect(starTilt(system, 'giant')).toBeUndefined();
    expect(starTilt(system, 'star')).toBeUndefined();
  });
});
