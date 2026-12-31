import { describe, expect, it } from 'vitest';
import { DEG } from '../../foundation/math/units';
import { SANDBOX_EPOCH_JD } from '../../generation/scenarios/scenario';
import { generateRealSystem } from '../../generation/scenarios/realSystem';
import { airHeight } from '../../model/surface/airHeight';
import { getBody } from '../../model/system/body';
import { twilightOf } from './bodyStyle';
import { caught, limbLight, skyLight } from './twilight';

const real = generateRealSystem(SANDBOX_EPOCH_JD);
const of = (id: string) => twilightOf(real, getBody(real, id), null)!;
/** Lux on ground square to the Sun, over the Earth's air. */
const SUNLIGHT = 133_000;
const down = (deg: number) => -Math.sin(deg * DEG);

describe('twilight (sprint 16d, closing changes)', () => {
  it("stands as high as the real worlds' air does", () => {
    const km = (id: string) => getBody(real, id).radius / airHeight(real, id)!.gas;
    // Aloft: 7 to 8 km on the Earth, 4 to 6 at Venus's cloud tops, about 11 on Mars, 27 on Jupiter.
    expect(km('earth')).toBeCloseTo(7.4, 0);
    expect(Math.abs(km('venus') - 5)).toBeLessThan(2.5);
    expect(Math.abs(km('mars') - 11)).toBeLessThan(1.5);
    expect(Math.abs(km('jupiter') - 27)).toBeLessThan(12);
    expect(getBody(real, 'titan').radius / airHeight(real, 'titan')!.smog).toBeCloseTo(45, -1);
    expect(airHeight(real, 'moon')).toBeNull();
    expect(airHeight(real, 'mercury')).toBeNull();
  });

  it("falls as the Earth's does: some 400 lux at sunset and 3 with the Sun 6° down, within about twice", () => {
    const lux = (deg: number) => SUNLIGHT * skyLight(down(deg), of('earth').ground)[1];
    // The Sun's upper edge sets with its middle 0.8° down.
    expect(lux(0.8)).toBeGreaterThan(200);
    expect(lux(0.8)).toBeLessThan(800);
    expect(lux(6)).toBeGreaterThan(1.7);
    expect(lux(6)).toBeLessThan(6);
    expect(lux(12)).toBeLessThan(0.01);
    // Blue outlasts red.
    const [r, , b] = skyLight(down(4), of('earth').ground);
    expect(b).toBeGreaterThan(1.5 * r);
  });

  it('lasts far longer on Titan than on the Earth, and fades with no step', () => {
    const [titan, earth] = [of('titan').limb, of('earth').limb];
    // At 10° down Titan's smog still catches a few hundredths of full sunlight, and the Earth's air nothing.
    expect(caught(down(10), titan)).toBeGreaterThan(0.015);
    expect(caught(down(10), earth)).toBeLessThan(1e-6);
    for (const tall of [titan, earth, 2600]) {
      let before = caught(1, tall);
      expect(before).toBeCloseTo(1, 1);
      for (let up = 0.99; up > -0.5; up -= 0.01) {
        const now = caught(up, tall);
        expect(now).toBeLessThanOrEqual(before);
        // By day it is Lambert's cosine, but for the last few degrees.
        if (up > 0.35) expect(Math.abs(now / up - 1)).toBeLessThan(0.15);
        before = now;
      }
      expect(caught(-1e-6, tall) / caught(1e-6, tall)).toBeCloseTo(1, 3);
      expect(limbLight(1, tall)).toBeGreaterThan(0.9);
      expect(limbLight(down(40), tall)).toBeLessThan(1e-3);
    }
  });

  it('needs air, and is the weaker the less there is', () => {
    expect(skyLight(0, { tall: 850, depth: [0, 0, 0], ozone: [0, 0, 0] })).toEqual([0, 0, 0]);
    const at = (d: number) => skyLight(0, { tall: 850, depth: [d, d, d], ozone: [0, 0, 0] })[0];
    expect(at(0.001)).toBeLessThan(at(0.01));
    // Never more than half of what the air there catches.
    for (const d of [0.01, 0.1, 1, 10]) expect(at(d)).toBeLessThan(0.5 * caught(0, 850));
    expect(twilightOf(real, getBody(real, 'moon'), null)).toBeNull();
  });

  it('adds next to nothing by day, where light through the air is counted already', () => {
    for (const d of [0.05, 0.3, 2, 20])
      for (const up of [0.3, 0.6, 1])
        expect(skyLight(up, { tall: 850, depth: [d, d, d], ozone: [0, 0, 0] })[0]).toBeLessThan(
          0.03,
        );
  });
});
