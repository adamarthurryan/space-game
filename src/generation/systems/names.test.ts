import { describe, expect, it } from 'vitest';
import { J2000_JD } from '../../foundation/math/time';
import { generateSystem } from './generate';
import { asteroidName, cometName, moonName, planetName, romanNumeral, starName } from './names';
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

  it('letters moons and numbers small bodies (decision 631)', () => {
    expect(moonName('Tavira III', 1)).toBe('Tavira III a');
    expect(moonName('Tavira III', 26)).toBe('Tavira III z');
    for (const n of [0, 27, 1.5]) expect(() => moonName('Tavira III', n)).toThrow(RangeError);
    expect(asteroidName('Tavira', 1)).toBe('Tavira A-1');
    expect(cometName('Tavira', 12)).toBe('Tavira C-12');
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
      const {
        system,
        record: { summary },
      } = generateSystem({ seed: `names-${k}`, epochJd: J2000_JD });
      expect(system.bodies[system.rootId]!.name).toBe(summary.name);
      const outward = system.bodies[system.rootId]!.childIds.filter(
        (id) => system.bodies[id]!.class === 'planet',
      );
      outward.forEach((id, n) => {
        expect(system.bodies[id]!.name).toBe(`${summary.name} ${romanNumeral(n + 1)}`);
        expect(summary.planets[n]!.id).toBe(id);
        if (id !== `gen-p${n + 1}`) differ++;
      });
    }
    expect(differ).toBeGreaterThan(0);
  });
});
