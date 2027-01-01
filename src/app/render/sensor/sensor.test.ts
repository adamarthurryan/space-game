import { describe, expect, it } from 'vitest';
import { dot, norm } from '../../../foundation/math/vec3';
import { SENSOR_GRID, type FieldLimits, type View } from '../../../model/sensing';
import { dragged } from './sensorInput';
import { inPicture, lookAt, placeIn } from './sensorFrame';
import { ringShare } from '../planetRings';

const view = (field: number, offset: View['offset'] = [0, 0]): View => ({ field, offset });
const at = (x: number, y: number, z: number) => ({ x, y, z });

describe('where things are in a picture (sprint 16e)', () => {
  const target = at(3e8, -2e8, 4e7);

  it('has the target in the middle, with north up', () => {
    const frame = lookAt(target, view(0.01), 1200);
    const p = placeIn(frame, target, 7e4);
    expect(p.x).toBeCloseTo(600, 6);
    expect(p.y).toBeCloseTo(512, 6);
    expect(frame.up.z).toBeGreaterThan(0.9);
    expect(dot(frame.right, frame.up)).toBeCloseTo(0, 12);
    const wide = 2 * Math.asin(7e4 / norm(target));
    expect(2 * p.disc).toBeCloseTo((wide / 0.01) * SENSOR_GRID, 1);
  });

  it('moves it by the offset: looking to the right and up puts it left of and below the middle', () => {
    const p = placeIn(lookAt(target, view(0.01, [0.001, 0.002]), 1200), target, 1);
    expect(p.x).toBeCloseTo(600 - 102.4, 1);
    expect(p.y).toBeCloseTo(512 - 204.8, 1);
  });

  it('looks straight up too', () => {
    const p = placeIn(lookAt(at(0, 0, 1e6), view(0.1), 1024), at(0, 0, 1e6), 1e3);
    expect([p.x, p.y].map(Math.round)).toEqual([512, 512]);
  });

  it('knows what is out of it: beside it, behind, and all round when within', () => {
    const frame = lookAt(at(1e6, 0, 0), view(0.1), 1024);
    const has = (x: number, y: number, r = 10) => inPicture(frame, placeIn(frame, at(x, y, 0), r));
    expect(has(1e6, 0)).toBe(true);
    expect(has(1e6, 6e4)).toBe(false);
    expect(has(1e6, 6e4, 2e4)).toBe(true);
    expect(has(-1e6, 0)).toBe(false);
    expect(has(5, 0)).toBe(true);
  });
});

describe('a drag', () => {
  const limits: FieldLimits = { min: 1e-4, max: 0.1 };
  it('keeps what was under the pointer there, and the target within reach', () => {
    const v = dragged(view(0.01), 100, -50, 500, limits);
    expect(v.offset[0]).toBeCloseTo(-0.002, 12);
    expect(v.offset[1]).toBeCloseTo(-0.001, 12);
    expect(dragged(view(0.1), 1e5, 0, 500, limits).offset[0]).toBe(-0.05);
  });
});

describe("rings' light in real units", () => {
  it('a thin sheet gives back in proportion to its depth, alike from both sides', () => {
    const lit = ringShare(1e-4, 0.5, 0.5, true, 1);
    expect(ringShare(2e-4, 0.5, 0.5, true, 1) / lit).toBeCloseTo(2, 2);
    expect(ringShare(1e-4, 0.5, 0.5, false, 1) / lit).toBeCloseTo(1, 2);
  });
  it('a dense one is dark from behind, and less bright than white ground from the front', () => {
    expect(ringShare(5, 0.4, 0.4, false, 1)).toBeLessThan(0.01 * ringShare(5, 0.4, 0.4, true, 1));
    expect(ringShare(5, 1, 1, true, 0)).toBeCloseTo(1 / 3, 2);
  });
  it('has no step where the two sides of its formula meet', () => {
    expect(ringShare(0.5, 0.4, 0.40005, false, 1)).toBeCloseTo(
      ringShare(0.5, 0.4, 0.4003, false, 1),
      3,
    );
  });
});
