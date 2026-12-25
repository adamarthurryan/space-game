import { describe, expect, it } from 'vitest';
import { J2000_JD } from '../../foundation/math/time';
import { validateBodySystem } from '../../model/system/body';
import { generateSystem, runStages } from './generate';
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

  it('records the planets of a few seeds, rounded', () => {
    const planets = ['1', 'Tavira', 'sprint-13'].map((seed) => {
      const { summary } = generateSystem({ seed, epochJd: J2000_JD });
      const ws = runStages(seed);
      return {
        seed,
        counts: summary.counts,
        planets: ws.bodies.map(
          (b) =>
            `${b.kind} ${round(b.a, 3)} AU ${round(
              Object.values(b.mass).reduce((x, y) => x + y),
              3,
            )} M⊕`,
        ),
      };
    });
    expect(planets).toMatchInlineSnapshot(`
      [
        {
          "counts": {
            "gasGiants": 1,
            "iceGiants": 2,
            "planets": 9,
            "removed": 0,
          },
          "planets": [
            "rocky 0.189 AU 1.08 M⊕",
            "rocky 0.323 AU 1.74 M⊕",
            "rocky 0.573 AU 2.18 M⊕",
            "rocky 0.914 AU 2.07 M⊕",
            "rocky 1.7 AU 5.8 M⊕",
            "icy 2.43 AU 8.46 M⊕",
            "gas-giant 4.71 AU 123 M⊕",
            "ice-giant 13.8 AU 34.5 M⊕",
            "ice-giant 22.6 AU 15.4 M⊕",
          ],
          "seed": "1",
        },
        {
          "counts": {
            "gasGiants": 0,
            "iceGiants": 0,
            "planets": 10,
            "removed": 0,
          },
          "planets": [
            "rocky 0.17 AU 0.574 M⊕",
            "rocky 0.267 AU 0.204 M⊕",
            "rocky 0.481 AU 1.07 M⊕",
            "rocky 0.773 AU 0.652 M⊕",
            "rocky 1.49 AU 1.58 M⊕",
            "rocky 2.47 AU 0.807 M⊕",
            "icy 3.52 AU 5.47 M⊕",
            "icy 7.06 AU 6.22 M⊕",
            "icy 10.1 AU 7.72 M⊕",
            "icy 20.1 AU 3.99 M⊕",
          ],
          "seed": "Tavira",
        },
        {
          "counts": {
            "gasGiants": 2,
            "iceGiants": 0,
            "planets": 9,
            "removed": 0,
          },
          "planets": [
            "rocky 0.172 AU 1.46 M⊕",
            "rocky 0.316 AU 3.55 M⊕",
            "rocky 0.577 AU 3.62 M⊕",
            "rocky 1.07 AU 7.25 M⊕",
            "rocky 1.45 AU 4.23 M⊕",
            "rocky 2.21 AU 6.19 M⊕",
            "gas-giant 4.75 AU 214 M⊕",
            "gas-giant 13.7 AU 282 M⊕",
            "icy 32.7 AU 4.4 M⊕",
          ],
          "seed": "sprint-13",
        },
      ]
    `);
  });
});
