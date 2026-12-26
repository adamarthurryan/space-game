import { describe, expect, it } from 'vitest';
import { vec3 } from '../../foundation/math/vec3';
import { AU_KM } from '../../foundation/math/units';
import { KG_PER_EARTH_MASS } from '../../generation/systems/physical';
import { ringedSystem } from '../../model/system/testSystem';
import { BELT_ALPHA, beltAlpha, beltFade, beltLabelAnchor } from './beltBands';
import { createMapFrame } from './mapFrame';
import { setFrameCamera } from './projection';

const OUTER = 3.3 * AU_KM;
/** Looking at the star from `au` away, at `pitch` above the belt's plane. */
function frameAt(au: number, pitch = Math.PI / 2) {
  const f = createMapFrame(ringedSystem());
  const [c, s, d] = [Math.cos(pitch), Math.sin(pitch), au * AU_KM];
  setFrameCamera(
    f,
    { offset: vec3(0, -d * c, d * s), forward: vec3(0, c, -s), up: vec3(0, s, c) },
    (50 * Math.PI) / 180,
    1000,
    800,
  );
  return f;
}
const STAR = vec3(0, 0, 0);
const out = { x: 0, y: 0, depth: 0 };

describe('belt bands (S16b-26)', () => {
  it('a heavier belt is denser, within the limits', () => {
    const at = (m: number) => beltAlpha(m * KG_PER_EARTH_MASS);
    expect(at(1e-12)).toBeCloseTo(BELT_ALPHA.least);
    expect(at(10)).toBeCloseTo(BELT_ALPHA.most);
    expect(at(1e-3)).toBeGreaterThan(at(1e-4));
  });

  it('shows at the scale of the belt, and not close to a planet or from far away', () => {
    const fade = (au: number) => beltFade(OUTER, au * AU_KM, frameAt(au).camera);
    expect(fade(10)).toBe(1);
    expect(fade(1)).toBe(1);
    expect(fade(0.02)).toBe(0);
    expect(fade(500)).toBe(0);
  });

  it('puts the name at the outer edge, right of the star, else where there is room', () => {
    expect(beltLabelAnchor(frameAt(12), { outer: OUTER }, STAR, 60, out)).toBe(true);
    expect(out.x).toBeGreaterThan(600);
    expect(out.y).toBeCloseTo(400);
    // A wide name has no room at the right: above, where that is in view, else at the left.
    const wide = (pitch: number) =>
      beltLabelAnchor(frameAt(7, pitch), { outer: OUTER }, STAR, 200, out);
    expect(wide(0.6)).toBe(true);
    expect(out.x).toBeCloseTo(500);
    expect(wide(Math.PI / 2)).toBe(true);
    expect(out.x).toBeLessThan(120);
    // Inside the belt, none of its edge is near the middle.
    expect(beltLabelAnchor(frameAt(0.5), { outer: OUTER }, STAR, 60, out)).toBe(false);
  });

  it('seen edge on, still finds its side', () => {
    expect(beltLabelAnchor(frameAt(12, 0), { outer: OUTER }, STAR, 60, out)).toBe(true);
    expect(out.y).toBeCloseTo(400);
  });
});
