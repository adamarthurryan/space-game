import { describe, expect, it } from 'vitest';
import { densityOf, giantRadius, radiusOf, solidRadius, surfaceGravityOf } from './physical';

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
