import { Color, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Rings } from '../../model/system/body';
import {
  createRingMesh,
  FAINT_ALPHA,
  lightRings,
  ringStripPixels,
  STRIP_TEXELS,
  type RingLight,
} from './planetRings';

const bright: Rings = {
  inner: 1.3,
  outer: 2.4,
  kind: 'bright',
  composition: 'ice',
  mass: 1e19,
  opticalDepth: 1,
};
const faint: Rings = { ...bright, kind: 'faint', composition: 'dust', opticalDepth: 1e-5 };
const alphas = (p: Uint8Array) => Array.from({ length: STRIP_TEXELS }, (_, i) => p[4 * i + 3]!);
const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;

describe('ring strips (S16b-27)', () => {
  it('are the same for the same planet, and differ between planets', () => {
    expect(ringStripPixels('gen-p7', bright)).toEqual(ringStripPixels('gen-p7', bright));
    expect(ringStripPixels('gen-p7', bright)).not.toEqual(ringStripPixels('gen-p8', bright));
  });

  it('bright rings have bands and gaps, and thicken with depth; faint ones are an even sheet', () => {
    const b = alphas(ringStripPixels('gen-p7', bright));
    expect(mean(b)).toBeGreaterThan(100);
    const middle = b.slice(50, -50);
    expect(Math.max(...middle) - Math.min(...middle)).toBeGreaterThan(80);
    expect(mean(alphas(ringStripPixels('gen-p7', { ...bright, opticalDepth: 0.3 })))).toBeLessThan(
      mean(b),
    );
    const f = alphas(ringStripPixels('gen-p7', faint));
    expect(Math.max(...f)).toBeLessThanOrEqual(255 * FAINT_ALPHA.most);
    expect(Math.min(...f.slice(110, -110))).toBe(Math.max(...f));
    expect(Math.max(...f)).toBeGreaterThan(0);
  });

  it('takes its colour from what the rings are made of', () => {
    const red = (r: Rings) => ringStripPixels('x', { ...r, kind: 'faint' })[0]!;
    expect(red(bright)).toBeGreaterThan(red({ ...bright, composition: 'dust' }));
    expect(red({ ...bright, composition: 'dust' })).toBeGreaterThan(
      red({ ...bright, composition: 'rock' }),
    );
  });
});

describe("bright rings' light (S16b-65)", () => {
  // The planet 100 km along x, its pole along +y; a star 30° over its equator, a companion under it.
  const planet = { position: new Vector3(100, 0, 0), quaternion: new Quaternion() };
  const star: RingLight = {
    position: new Vector3(100 + 1e6 * Math.cos(Math.PI / 6), 5e5, 0),
    color: new Color(1, 0.5, 0.25),
    intensity: 3,
  };
  const companion: RingLight = {
    position: new Vector3(100, -1e9, 0),
    color: new Color(1, 1, 1),
    intensity: 0.6,
  };
  const colour = (y: number, lights: RingLight[]) => {
    const mesh = createRingMesh(1.2, 2.4);
    lightRings(mesh, planet, { x: 100, y, z: 50 }, 0.12, lights);
    return mesh.material.color;
  };
  const own = new Color(0x8c8c8c).r;

  it('is the Lambert term of the side the camera sees, over their own', () => {
    const lit = colour(200, [star, companion]);
    expect(lit.r).toBeCloseTo(own + (0.12 + 3 * 0.5) / Math.PI, 5);
    expect(lit.g).toBeCloseTo(own + (0.12 + 3 * 0.5 * 0.5) / Math.PI, 5);
    // From below, only the companion lights them.
    const under = colour(-200, [star, companion]);
    expect(under.r).toBeCloseTo(own + (0.12 + 0.6) / Math.PI, 5);
    expect(under.b).toBeCloseTo(under.r, 6);
    expect(colour(-200, [star]).r).toBeCloseTo(own + 0.12 / Math.PI, 5);
  });
});
