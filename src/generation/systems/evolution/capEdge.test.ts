import { describe, expect, it } from 'vitest';
import { DEG, TWO_PI } from '../../../foundation/math/units';
import { CAP_FREEZING, capEdgeOf, temperatureAcross, type CapInput } from './capEdge';

/** Earth: 240 W/m² taken in, its air's nitrogen (oxygen isn't among a world's `gases`). */
const EARTH: CapInput = {
  temperature: 288,
  atmosphere: { pressure: 1.013, gases: { nitrogen: 0.78 } },
  sunlight: 240,
  tilt: 23.44 * DEG,
  spin: TWO_PI / 86_164,
};
const edge = (more: Partial<CapInput> = {}) => capEdgeOf({ ...EARTH, ...more });

describe('the polar caps of a world with seas (S16d-12)', () => {
  it('puts Earth’s at about 66°', () => {
    expect(edge()).toBeGreaterThan(64);
    expect(edge()).toBeLessThan(69);
  });

  it('is where the year’s mean falls to freezing, and colder all the way to the pole', () => {
    const across = temperatureAcross(EARTH);
    const at = (latitude: number) => across(Math.sin(latitude * DEG));
    expect(at(edge()!)).toBeCloseTo(CAP_FREEZING, 6);
    for (let l = Math.ceil(edge()!); l < 90; l++) expect(at(l + 1), `${l}°`).toBeLessThan(at(l));
    // The whole world's mean is the one it was given: each term's over the sphere is nothing.
    const n = 2000;
    let sum = 0;
    for (let k = 0; k < n; k++) sum += across((k + 0.5) / n);
    expect(sum / n).toBeCloseTo(EARTH.temperature, 3);
  });

  it('shrinks them with tilt, to none once the poles get sun enough, whichever way it spins', () => {
    expect(edge({ tilt: 0 })!).toBeLessThan(edge()!);
    for (const tilt of [40, 54, 60, 90, 120, 140]) {
      expect(edge({ tilt: tilt * DEG }), `${tilt}°`).toBeUndefined();
    }
    expect(edge({ tilt: Math.PI - EARTH.tilt })).toBeCloseTo(edge()!, 9);
  });

  it('gives none to a warm world, nor to one frozen to the equator, and more to a colder one', () => {
    expect(edge({ temperature: 300 })).toBeUndefined();
    expect(edge({ temperature: 240 })).toBeUndefined();
    expect(edge({ temperature: 280 })!).toBeLessThan(edge()! - 10);
  });

  it('gives none where thick air or a slow spin evens the heat out', () => {
    expect(edge({ atmosphere: { pressure: 10, gases: { nitrogen: 10 } } })).toBeUndefined();
    expect(edge({ spin: EARTH.spin / 10 })).toBeUndefined();
    // Thinner air carries less, so the poles are colder.
    expect(edge({ atmosphere: { pressure: 0.3, gases: { nitrogen: 0.3 } } })!).toBeLessThan(
      edge()!,
    );
    // Without any it is still a number.
    expect(edge({ atmosphere: { pressure: 0, gases: {} } })).toBeGreaterThan(0);
  });
});
