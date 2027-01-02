import { describe, expect, it } from 'vitest';
import { dot, norm } from '../../../foundation/math/vec3';
import { SENSOR_GRID, type FieldLimits, type View } from '../../../model/sensing';
import { dragged } from './sensorInput';
import {
  angleBetweenBases,
  inPicture,
  lookAt,
  meets,
  offsetAt,
  partOf,
  placeIn,
  seenTurned,
} from './sensorFrame';
import { ringLight, ringShare } from '../planetRings';
import { coversOf } from './pointCovers';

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

  it('a place clicked on is a place in the sky: there again however the view then goes, close and wide', () => {
    for (const field of [1e-5, 1]) {
      const from = view(field, [0.1 * field, -0.2 * field]);
      const offset = offsetAt(from, 1200, 900, 300);
      const marked = { offset, size: field / 10 };
      const middle = (v: View) => {
        const { left, right, low, high } = partOf(marked, v, 1200)!;
        return [(left + right) / 2, (low + high) / 2, right - left];
      };
      const [x, y, wide] = middle(from);
      expect([x, y].map((v) => v!.toFixed(3))).toEqual(['900.000', '300.000']);
      expect(wide! / 102.4).toBeCloseTo(1, 0);
      // As a body there is.
      const body = lookAt(target, { field, offset }, 1200).forward;
      const other = view(field * 1.5, [0, 0.1 * field]);
      const p = placeIn(lookAt(target, other, 1200), body, 0);
      expect(middle(other)[0]).toBeCloseTo(p.x, 3);
      expect(middle(other)[1]).toBeCloseTo(p.y, 3);
      expect(partOf(marked, view(field / 20, [-field / 4, 0]), 1200)).toBeNull();
    }
    const part = { left: 10, right: 20, low: 10, high: 20 };
    expect(meets(part, { x: 15, y: 15, disc: 1 })).toBe(true);
    expect(meets(part, { x: 24, y: 23, disc: 5.1 })).toBe(true);
    expect(meets(part, { x: 24, y: 23, disc: 4.9 })).toBe(false);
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

describe('how far a body turns in the eyes of a ship (sprint 16e, step 14)', () => {
  /** A body's axes once it has turned by an angle about the ecliptic's north. */
  const turned = (w: number) => ({
    x: at(Math.cos(w), Math.sin(w), 0),
    y: at(0, 0, 1),
    z: at(Math.sin(w), -Math.cos(w), 0),
  });
  const from = (w: number, side: number) =>
    seenTurned(turned(w), at(1e6 * Math.cos(side), 1e6 * Math.sin(side), 0));

  it('is its spin, seen from one place, however small', () => {
    expect(angleBetweenBases(from(1, 0), from(1.3, 0))).toBeCloseTo(0.3, 12);
    expect(angleBetweenBases(from(1, 0), from(1 + 1e-9, 0)) / 1e-9).toBeCloseTo(1, 5);
    expect(angleBetweenBases(from(1, 0), from(1, 0))).toBe(0);
  });
  it('is the change of side of one that stands still, and nothing for one that keeps its face to the ship', () => {
    expect(angleBetweenBases(from(1, 0), from(1, -0.2))).toBeCloseTo(0.2, 12);
    expect(angleBetweenBases(from(1, 0), from(1.2, 0.2))).toBeCloseTo(0, 12);
  });
  it('counts from over its pole too', () => {
    const over = (w: number) => seenTurned(turned(w), at(1, 0, -1e9));
    expect(angleBetweenBases(over(0), over(0.1))).toBeCloseTo(0.1, 12);
  });
  it('is nothing known of a body far from the picture', () => {
    expect(angleBetweenBases(null, from(1, 0))).toBe(0);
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
  it('a lump of ice shines back two times as much as a matt ball, and no more than it gets in all', () => {
    expect(ringShare(5, 1, 1, true, 0, true) / ringShare(5, 1, 1, true, 0)).toBeCloseTo(1.98, 1);
    const n = 2000;
    let sum = 0;
    // A thin sheet's share is the light sent back by its depth over four cosines.
    for (let k = 0; k < n; k++) {
      const phase = ((k + 0.5) * Math.PI) / n;
      sum += ringShare(1e-6, 1, 1, true, phase, true) * Math.sin(phase) * (Math.PI / n) * 0.5;
    }
    expect((sum * 4) / 1e-6).toBeCloseTo(1, 3);
  });
  it("Saturn's B ring has most of the light that Hubble saw from it, short of what crowding adds", () => {
    const rings = {
      inner: 74_658,
      outer: 136_780,
      kind: 'bright',
      composition: 'ice',
      mass: 1.5e19,
      opticalDepth: 1,
    } as const;
    // 6° from behind the eye Hubble saw 0.426 of white ground at 814 nm from 4.5° high, and 0.558 from 26° (Salo and French 2010, table 5). Ours has
    // one value for both, by their albedo of 0.57: 0.34, which is 0.80 and 0.61 of them.
    const s = Math.sin((26 * Math.PI) / 180);
    const sheet = ringShare(2, s, s, true, (6 * Math.PI) / 180, true);
    expect(0.57 * sheet).toBeGreaterThan(0.32);
    expect(0.57 * sheet).toBeLessThan(0.36);
    // Its own strip and one made here come out alike there.
    expect(ringLight(rings, false).mean[0]).toBeCloseTo(0.457, 3);
    expect(ringLight(rings, true).by[1]! * 0.181).toBeCloseTo(0.383, 3);
    expect(ringLight({ ...rings, composition: 'rock' }, false).by).toEqual([1, 1, 1]);
  });
  it('has no step where the two sides of its formula meet', () => {
    expect(ringShare(0.5, 0.4, 0.40005, false, 1)).toBeCloseTo(
      ringShare(0.5, 0.4, 0.4003, false, 1),
      3,
    );
  });
});

describe('what bodies too small for a disc hide (sprint 16e, step 14e)', () => {
  const size = 20;
  const places = (hidden: Map<number, number>) =>
    [...hidden].map(([k, h]) => ({ x: (k % size) + 0.5, y: Math.floor(k / size) + 0.5, h }));
  it('is as large as they are, where they are, and never more than a pixel holds', () => {
    for (const disc of [0.05, 0.29, 0.5, 1, 1.25])
      for (const [x, y] of [
        [10, 10],
        [7.31, 9.78],
        [8.5, 8.5],
      ] as const) {
        // prettier-ignore
        const all = places(coversOf([{ x, y, disc, share: 1 }], size, size));
        const area = all.reduce((a, p) => a + p.h, 0);
        expect(area).toBeCloseTo(Math.PI * disc * disc, 9);
        expect(all.reduce((a, p) => a + p.h * p.x, 0) / area).toBeCloseTo(x, 1);
        expect(all.reduce((a, p) => a + p.h * p.y, 0) / area).toBeCloseTo(y, 1);
        expect(Math.max(...all.map((p) => p.h))).toBeLessThan(1.02);
      }
  });
  it('is shared out along a trail, and cut off at the picture’s edge', () => {
    const along = [4.5, 8.5].map((x) => ({ x, y: 5.5, disc: 0.2, share: 0.5 }));
    const all = places(coversOf(along, size, size));
    expect(all.filter((p) => p.h > 0).map((p) => p.h)).toEqual([0.02 * Math.PI, 0.02 * Math.PI].map((v) => expect.closeTo(v, 9))); // prettier-ignore
    expect(coversOf([{ x: -3, y: 5, disc: 1, share: 1 }], size, size).size).toBe(0);
  });
});
