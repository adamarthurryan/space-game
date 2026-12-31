import { describe, expect, it } from 'vitest';
import { TWO_PI } from '../../foundation/math/units';
import { scale } from '../../foundation/math/vec3';
import { bodyLocalState, buildBodySystem, type Body, type BodyInput } from '../system/body';
import { bodyOrientation, longitudeOf } from '../system/orientation';
import { moonMeanMotion, syntheticSystem, testWorlds } from '../system/testSystem';
import { surfaceFrameOf } from './frame';
import { surfaceInputOf } from './input';

/** The synthetic system with its moon spinning at `rate`, on an orbit in the ecliptic. */
function spinning(rate: number) {
  // The ecliptic's pole, RA and Dec.
  const pole = { poleRa: (270 * Math.PI) / 180, poleDec: (66.56071 * Math.PI) / 180 };
  const inputs = Object.values(syntheticSystem(0.7).bodies).map((b): BodyInput => {
    const input: Partial<Body> = { ...b };
    delete input.major;
    delete input.soiRadius;
    delete input.childIds;
    if (b.id === 'moon') {
      input.rotation = { pole, w0: 2, wRate: rate };
      input.world = testWorlds().callisto;
    }
    return input as BodyInput;
  });
  return buildBodySystem(2_451_545, inputs);
}
const turn = (a: number, b: number) => Math.abs(Math.sin((a - b) / 2));

describe('a locked body’s frame (S16d-16)', () => {
  it('faces its planet at any time, and leads along its orbit', () => {
    const system = spinning(moonMeanMotion);
    const { facing, leading, dayside } = surfaceFrameOf(system, 'moon');
    expect(dayside).toBeUndefined();
    for (const t of [0, 1e5, 1.234e6]) {
      const { r, v } = bodyLocalState(system, 'moon', t);
      const basis = bodyOrientation(system.bodies['moon']!, t);
      expect(turn(facing!, longitudeOf(basis, scale(r, -1)))).toBeLessThan(1e-6);
      expect(turn(leading!, longitudeOf(basis, v))).toBeLessThan(1e-6);
    }
    // West of the facing point, as the Moon's.
    expect(turn(leading!, facing! - TWO_PI / 4)).toBeLessThan(1e-9);
  });

  it('a free spinner has none, nor a body without a spin', () => {
    expect(surfaceFrameOf(spinning(3 * moonMeanMotion), 'moon')).toEqual({});
    expect(surfaceFrameOf(syntheticSystem(), 'moon')).toEqual({});
  });

  it('the input holds the body’s own facts, and none is made for a body without a world', () => {
    const system = spinning(moonMeanMotion);
    const input = surfaceInputOf(system, 'moon')!;
    expect(input.world).toBe(system.bodies['moon']!.world);
    expect(input.gravity).toBeCloseTo(1.624, 2);
    expect(input.dayHours).toBeCloseTo(TWO_PI / moonMeanMotion / 3600, 6);
    expect(surfaceInputOf(system, 'planet')).toBeNull();
    // Plain data, as the worker gets it.
    expect(JSON.parse(JSON.stringify(input))).toEqual(input);
  });
});
