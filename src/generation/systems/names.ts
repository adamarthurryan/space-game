/**
 * Names (decision 627): the star gets an invented name, and its planets are numbered outward
 * from it in Roman numerals, "Tavira I", "Tavira II", by their final distance (after migration).
 * Body IDs are not names: they stay `gen-p1`, `gen-p2`… in order of creation (S13-9), so an ID
 * and a numeral can differ.
 *
 * A planet's moons are lettered outward, "Tavira III a", and small bodies are numbered from the
 * largest: "Tavira A-1" for asteroids and dwarf planets, "Tavira C-1" for comets (S14-24,
 * decision 631).
 *
 * The star's name is built from syllables drawn from the seed's `names` stream, so it never
 * changes when another stage gains a draw.
 */

import { chance, int, pick, type Rng } from '../../foundation/math/rng';

/** Opening syllables: a consonant (or cluster) and a vowel. */
const ONSETS = [
  'b', 'c', 'd', 'f', 'g', 'h', 'k', 'l', 'm', 'n', 'p', 'r', 's', 't', 'v', 'z',
  'br', 'dr', 'kr', 'tr', 'st', 'th', 'sh', 'ch',
] as const; // prettier-ignore
const VOWELS = ['a', 'e', 'i', 'o', 'u', 'a', 'e', 'i', 'o', 'a', 'ia', 'ei'] as const;
/** Inner syllables: a single consonant, so names stay easy to say. */
const INNER = ['b', 'd', 'l', 'm', 'n', 'r', 's', 't', 'v', 'k', 'rr', 'll', 'nd'] as const;
/** Optional endings. */
const CODAS = ['n', 'r', 's', 'l'] as const;

/** Chance that the name starts with a bare vowel ("Aldera"), and that it ends in a consonant. */
const VOWEL_START = 0.15;
const CODA_CHANCE = 0.25;

/** An invented star name, e.g. "Tavira": two or three syllables, capitalised. */
export function starName(rng: Rng): string {
  const syllables = int(rng, 2, 3);
  let name = chance(rng, VOWEL_START) ? '' : pick(rng, ONSETS);
  name += pick(rng, VOWELS);
  for (let k = 1; k < syllables; k++) name += pick(rng, INNER) + pick(rng, VOWELS);
  if (chance(rng, CODA_CHANCE)) name += pick(rng, CODAS);
  return name.charAt(0).toUpperCase() + name.slice(1);
}

const NUMERALS: readonly (readonly [number, string])[] = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
  [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
]; // prettier-ignore

/** n ≥ 1 in Roman numerals: 1 → "I", 14 → "XIV". */
export function romanNumeral(n: number): string {
  if (!Number.isInteger(n) || n < 1) throw new RangeError(`romanNumeral: bad number ${n}`);
  let out = '';
  for (const [value, letters] of NUMERALS) {
    while (n >= value) {
      out += letters;
      n -= value;
    }
  }
  return out;
}

/** The name of the n-th planet out from the star (n from 1). */
export function planetName(star: string, n: number): string {
  return `${star} ${romanNumeral(n)}`;
}

/** The name of a planet's n-th moon outward (n from 1, at most 26). */
export function moonName(planet: string, n: number): string {
  if (!Number.isInteger(n) || n < 1 || n > 26) throw new RangeError(`moonName: bad number ${n}`);
  return `${planet} ${String.fromCharCode(96 + n)}`;
}

/** The name of the n-th largest asteroid or dwarf planet (n from 1). */
export const asteroidName = (star: string, n: number): string => `${star} A-${n}`;

/** The name of the n-th largest comet (n from 1). */
export const cometName = (star: string, n: number): string => `${star} C-${n}`;

/**
 * The name of a star's belt (S16b-16): "Tavira Belt", or "Tavira Outer Belt" for a Kuiper belt, or the
 * farther of two. A lone belt of rock past a compact system's last planet is no outer one.
 */
export const beltName = (star: string, isOuter: boolean): string =>
  isOuter ? `${star} Outer Belt` : `${star} Belt`;
