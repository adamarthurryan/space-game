import { describe, expect, it } from 'vitest';
import type { Rings } from '../../model/system/body';
import { FAINT_ALPHA, ringStripPixels, STRIP_TEXELS } from './planetRings';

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
