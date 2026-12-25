import { describe, expect, it } from 'vitest';
import { J2000_JD } from '../../foundation/math/time';
import { generateSystem } from './generate';
import { planetName, romanNumeral, starName } from './names';
import { stageRng } from './seed';

describe('names (decision 627)', () => {
  it('writes Roman numerals', () => {
    const want = [
      'I',
      'II',
      'III',
      'IV',
      'V',
      'VI',
      'VII',
      'VIII',
      'IX',
      'X',
      'XI',
      'XII',
      'XIII',
      'XIV',
    ];
    expect(want.map((_, k) => romanNumeral(k + 1))).toEqual(want);
    expect(romanNumeral(1994)).toBe('MCMXCIV');
    expect(() => romanNumeral(0)).toThrow(RangeError);
    expect(planetName('Tavira', 2)).toBe('Tavira II');
  });

  it('invents a capitalised star name, the same for the same seed', () => {
    const names = Array.from({ length: 200 }, (_, k) => starName(stageRng(`n${k}`, 'names')));
    for (const name of names) expect(name).toMatch(/^[A-Z][a-z]{2,13}$/);
    expect(new Set(names).size).toBeGreaterThan(190);
    expect(starName(stageRng('x', 'names'))).toBe(starName(stageRng('x', 'names')));
  });

  it('names the star, and numbers planets outward by final distance, whatever their IDs', () => {
    // Over a few seeds, some with bodies removed in migration, so IDs and numerals differ.
    let differ = 0;
    for (let k = 0; k < 40; k++) {
      const { system, summary } = generateSystem({ seed: `names-${k}`, epochJd: J2000_JD });
      expect(system.bodies[system.rootId]!.name).toBe(summary.name);
      const outward = system.bodies[system.rootId]!.childIds;
      outward.forEach((id, n) => {
        expect(system.bodies[id]!.name).toBe(`${summary.name} ${romanNumeral(n + 1)}`);
        expect(summary.planets[n]!.id).toBe(id);
        if (id !== `gen-p${n + 1}`) differ++;
      });
    }
    expect(differ).toBeGreaterThan(0);
  });
});
