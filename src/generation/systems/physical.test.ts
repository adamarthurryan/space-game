import { describe, expect, it } from 'vitest';
import {
  coreRadius,
  densityOf,
  EARTH_RADIUS_KM,
  ENVELOPE_GAS_FRACTION,
  envelopeThickness,
  fluxFactor,
  giantRadius,
  neptunianRadius,
  REFERENCE_CONDITIONS,
  THIN_ENVELOPE_MIN,
  radiusOf,
  smallMassOf,
  smallRadiusKm,
  solidRadius,
  surfaceGravityOf,
  totalMass,
} from './physical';

const rocky = (mass: number, iron = 0.32) => ({
  iron: mass * iron,
  rock: mass * (1 - iron),
  water: 0,
  ices: 0,
  gas: 0,
});

describe('radius from mass and ingredients (S13-22)', () => {
  it('an Earth-mass rocky world is about 1 R⊕, and an iron-rich one smaller', () => {
    expect(radiusOf(rocky(1))).toBeCloseTo(1, 1);
    expect(radiusOf(rocky(1, 0.7))).toBeLessThan(radiusOf(rocky(1)));
    // Mars (0.107 M⊕, 0.53 R⊕) and a 5 M⊕ super-Earth (~1.5 R⊕).
    expect(radiusOf(rocky(0.107, 0.25))).toBeCloseTo(0.55, 1);
    expect(radiusOf(rocky(5))).toBeCloseTo(1.55, 1);
  });

  it('ice makes a world larger: about 1.25× at half ice', () => {
    const half = { iron: 0.16, rock: 0.34, water: 0.4, ices: 0.1, gas: 0 };
    expect(radiusOf(half) / radiusOf(rocky(1))).toBeCloseTo(1.25, 2);
    expect(solidRadius(1, 0.3, 1)).toBeGreaterThan(solidRadius(1, 0.3, 0.5));
  });

  it('Neptune-like: about 3.9 R⊕ at 17 M⊕ with a thin envelope', () => {
    const neptune = { iron: 1, rock: 3, water: 8, ices: 2.5, gas: 2.5 };
    expect(radiusOf(neptune)).toBeGreaterThan(3.7);
    expect(radiusOf(neptune)).toBeLessThan(4.1);
  });

  it('no planet with a thin envelope outgrows the giants, however heavy', () => {
    const thin = { iron: 100, rock: 300, water: 800, ices: 300, gas: 200 };
    expect(radiusOf(thin)).toBeLessThan(12);
  });

  it('gas giants are nearly flat: about 11 R⊕ from Saturn to many Jupiters', () => {
    const giant = (mass: number) => ({ iron: 3, rock: 7, water: 0, ices: 0, gas: mass - 10 });
    expect(radiusOf(giant(317.8))).toBeCloseTo(11.21, 1);
    expect(giantRadius(3 * 317.8)).toBeGreaterThan(10.5);
    expect(giantRadius(3 * 317.8)).toBeLessThan(11.21);
    // Saturn (95 M⊕, 9.4 R⊕) comes out within about 15%.
    expect(Math.abs(radiusOf(giant(95)) - 9.45) / 9.45).toBeLessThan(0.15);
  });

  it('is continuous where the Neptunian and Jovian curves meet, and zero for no mass', () => {
    let last = 0;
    for (let m = 20; m < 3000; m *= 1.02) {
      const r = giantRadius(m);
      expect(Math.abs(r - last) < 0.3 || last === 0).toBe(true);
      last = r;
    }
    expect(radiusOf({ iron: 0, rock: 0, water: 0, ices: 0, gas: 0 })).toBe(0);
  });

  it('density and gravity', () => {
    expect(densityOf(1, 1)).toBeCloseTo(5.514, 3);
    expect(densityOf(317.8, 11.21)).toBeCloseTo(1.24, 1);
    expect(surfaceGravityOf(1, 1)).toBe(1);
    expect(surfaceGravityOf(317.8, 11.21)).toBeCloseTo(2.53, 1);
  });
});

describe('radius with a thin envelope (S15-17, Lopez & Fortney 2014)', () => {
  /** `mass` M⊕ with `share` of it hydrogen, on a core of Earth's make-up or half ice. */
  const withGas = (mass: number, share: number, ice = 0) => {
    const solids = mass * (1 - share);
    return {
      iron: solids * (1 - ice) * 0.32,
      rock: solids * (1 - ice) * 0.68,
      water: solids * ice,
      ices: 0,
      gas: mass * share,
    };
  };
  const cold = { flux: 0.01, age: 5e9 };
  const hot = { flux: 300, age: 1e9 };

  it('follows their equation 3: 2.06 R⊕ at 1 M⊕, 5%, Earth’s flux and 5 Gyr', () => {
    expect(envelopeThickness(1, 0.05, REFERENCE_CONDITIONS)).toBeCloseTo(2.06, 9);
    expect(envelopeThickness(5, 0.05, REFERENCE_CONDITIONS)).toBeCloseTo(2.06 * 5 ** -0.21, 9);
    const at = (over: object) => envelopeThickness(5, 0.01, { ...REFERENCE_CONDITIONS, ...over });
    expect(at({ flux: 100 }) / at({})).toBeCloseTo(100 ** 0.044, 9);
    expect(at({ age: 2.5e9 }) / at({})).toBeCloseTo(0.5 ** -0.11, 9);
  });

  it('a 5 M⊕ planet with 1% hydrogen is near 2 to 2.5 R⊕', () => {
    for (const conditions of [REFERENCE_CONDITIONS, cold, { flux: 100, age: 5e9 }]) {
      const r = radiusOf(withGas(5, 0.01), conditions);
      expect(r).toBeGreaterThan(2);
      expect(r).toBeLessThan(2.5);
    }
    // More gas, more flux and youth make it larger; the bare core is smaller.
    expect(radiusOf(withGas(5, 0.03))).toBeGreaterThan(radiusOf(withGas(5, 0.01)));
    expect(radiusOf(withGas(5, 0.01), hot)).toBeGreaterThan(radiusOf(withGas(5, 0.01)));
    expect(coreRadius(withGas(5, 0.01))).toBeLessThan(1.6);
  });

  it('joins the Neptunian curve without a jump at ENVELOPE_GAS_FRACTION', () => {
    for (const mass of [3, 11, 15, 25]) {
      for (const conditions of [REFERENCE_CONDITIONS, cold, hot]) {
        const at = (share: number) => radiusOf(withGas(mass, share, 0.5), conditions);
        const top = ENVELOPE_GAS_FRACTION;
        expect(at(top)).toBeCloseTo(neptunianRadius(mass), 9);
        expect(Math.abs(at(top * (1 - 1e-9)) - at(top))).toBeLessThan(1e-6);
        // Steps of 1% in the share move it by under 0.1 R⊕, from the least envelope to past the top.
        let last = at(THIN_ENVELOPE_MIN * 1.0001);
        for (let share = THIN_ENVELOPE_MIN * 1.01; share < 0.2; share *= 1.01) {
          const r = at(share);
          expect(Math.abs(r - last), `${mass} M⊕ at ${share}`).toBeLessThan(0.1);
          last = r;
        }
      }
    }
  });

  it('is the solid radius with no envelope, and nearly so at the least envelope', () => {
    const bare = withGas(5, 0);
    expect(radiusOf(bare, hot)).toBe(radiusOf(bare));
    expect(radiusOf(bare)).toBeCloseTo(coreRadius(bare), 12);
    const least = radiusOf(withGas(5, THIN_ENVELOPE_MIN * 1.0001));
    expect(least - radiusOf(bare)).toBeGreaterThan(0);
    expect(least - radiusOf(bare)).toBeLessThan(0.3);
  });
});

describe('radius of moons and small bodies, from a density (S14-21)', () => {
  const KG = 1 / 5.972e24; // Earth masses per kg
  const density = (m: Parameters<typeof smallRadiusKm>[0]) =>
    densityOf(m.iron + m.rock + m.water + m.ices + m.gas, smallRadiusKm(m) / EARTH_RADIUS_KM);
  const pure = (over: Partial<Parameters<typeof smallRadiusKm>[0]>) => ({
    iron: 0,
    rock: 0,
    water: 0,
    ices: 0,
    gas: 0,
    ...over,
  });

  it('mixes the ingredients by volume', () => {
    const mass = 1e22 * KG;
    expect(density(pure({ iron: mass }))).toBeCloseTo(7.8, 1);
    expect(density(pure({ rock: mass }))).toBeCloseTo(3.3, 1);
    expect(density(pure({ water: mass }))).toBeCloseTo(0.95, 1);
    expect(density(pure({ ices: mass }))).toBeCloseTo(1, 1);
    // Half rock, half water ice by mass: 2 / (1 / 3.3 + 1 / 0.95).
    expect(density(pure({ rock: mass / 2, water: mass / 2 }))).toBeCloseTo(1.475, 2);
  });

  it('is near the Moon and Ganymede for their make-up', () => {
    const moon = 7.35e22 * KG;
    expect(smallRadiusKm(pure({ iron: 0.05 * moon, rock: 0.95 * moon })) / 1737).toBeCloseTo(1, 1);
    const ganymede = 1.482e23 * KG;
    const icy = pure({ iron: 0.15 * ganymede, rock: 0.4 * ganymede, water: 0.45 * ganymede });
    expect(Math.abs(smallRadiusKm(icy) / 2634 - 1)).toBeLessThan(0.1);
  });

  it('bodies under 10¹⁹ kg are 20% hollow', () => {
    expect(density(rocky(0.99e19 * KG, 0)) / density(rocky(1.01e19 * KG, 0))).toBeCloseTo(0.8, 6);
    // 5 km of rubble weighs about 1.4 × 10¹⁵ kg.
    expect(smallRadiusKm(rocky(1.38e15 * KG, 0))).toBeCloseTo(5, 1);
  });

  it('the mass from a radius is the inverse, on both sides of 10¹⁹ kg', () => {
    const icy = pure({ iron: 1, rock: 2, water: 4, ices: 0.5 });
    let hollow = 0;
    let solid = 0;
    for (const makeUp of [rocky(1), icy, pure({ water: 3 })]) {
      for (let radius = 1; radius < 3000; radius *= 1.07) {
        const m = smallMassOf(makeUp, radius);
        expect(smallRadiusKm(m) / radius).toBeCloseTo(1, 9);
        expect(m.iron / totalMass(m)).toBeCloseTo(makeUp.iron / totalMass(makeUp), 12);
        if (totalMass(m) < 1e19 * KG) hollow++;
        else solid++;
      }
    }
    expect(Math.min(hollow, solid)).toBeGreaterThan(50);
  });
});

describe('the light over an eccentric orbit (S16c-9)', () => {
  it('is 1 on a round orbit and 1/√(1 − e²) otherwise', () => {
    expect(fluxFactor(0)).toBe(1);
    expect(fluxFactor(0.9)).toBeCloseTo(2.294, 3);
  });
});
