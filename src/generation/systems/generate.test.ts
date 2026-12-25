import { describe, expect, it } from 'vitest';
import { J2000_JD } from '../../foundation/math/time';
import { validateBodySystem } from '../../model/system/body';
import { generateSystem } from './generate';
import { STAR_ID } from './types';

const round = (x: number, digits = 4) => Number(x.toPrecision(digits));

describe('generateSystem (S13-1)', () => {
  it('the same seed gives a deep-equal result; 42 and "42" are the same seed', () => {
    const a = generateSystem({ seed: 'Tavira', epochJd: J2000_JD });
    expect(generateSystem({ seed: 'Tavira', epochJd: J2000_JD })).toEqual(a);
    expect(generateSystem({ seed: ' 42 ', epochJd: J2000_JD })).toEqual(
      generateSystem({ seed: String(42), epochJd: J2000_JD }),
    );
    expect(generateSystem({ seed: 'other', epochJd: J2000_JD }).summary).not.toEqual(a.summary);
  });

  it('gives a valid system with a star, and survives a JSON round trip', () => {
    const g = generateSystem({ seed: 'abc', epochJd: J2000_JD });
    expect(validateBodySystem(g.system)).toEqual([]);
    const star = g.system.bodies[STAR_ID]!;
    expect(star.star?.type).toBe(g.summary.star.type);
    expect(g.history[STAR_ID]!.length).toBeGreaterThan(0);
    expect(JSON.parse(JSON.stringify(g))).toEqual(g);
  });

  it('refuses a bad seed', () => {
    expect(() => generateSystem({ seed: 'a/b', epochJd: J2000_JD })).toThrow(RangeError);
    expect(() => generateSystem({ seed: '', epochJd: J2000_JD })).toThrow(RangeError);
  });

  it('records a few seeds, so an accidental change shows up', () => {
    const facts = ['1', 'Tavira', 'sprint-13'].map((seed) => {
      const { star, disk } = generateSystem({ seed, epochJd: J2000_JD }).summary;
      return {
        seed,
        type: star.type,
        mass: round(star.mass),
        age: round(star.age, 3),
        metallicity: round(star.metallicity, 3),
        earlyHeat: round(star.earlyHeat, 3),
        diskMass: round(disk.mass, 3),
        diskLifetime: round(disk.lifetime, 3),
        innerEdge: round(disk.innerEdge, 3),
        outerEdge: round(disk.outerEdge, 3),
      };
    });
    expect(facts).toMatchInlineSnapshot(`
      [
        {
          "age": 7240000000,
          "diskLifetime": 4160000,
          "diskMass": 0.0143,
          "earlyHeat": 2.72,
          "innerEdge": 0.035,
          "mass": 0.8842,
          "metallicity": 0.896,
          "outerEdge": 32.2,
          "seed": "1",
          "type": "K",
        },
        {
          "age": 6840000000,
          "diskLifetime": 1140000,
          "diskMass": 0.00448,
          "earlyHeat": 1.79,
          "innerEdge": 0.0491,
          "mass": 0.9869,
          "metallicity": 0.967,
          "outerEdge": 57.3,
          "seed": "Tavira",
          "type": "G",
        },
        {
          "age": 4020000000,
          "diskLifetime": 8140000,
          "diskMass": 0.0107,
          "earlyHeat": 1.44,
          "innerEdge": 0.0452,
          "mass": 0.9855,
          "metallicity": 1.33,
          "outerEdge": 48.3,
          "seed": "sprint-13",
          "type": "G",
        },
      ]
    `);
  });
});
