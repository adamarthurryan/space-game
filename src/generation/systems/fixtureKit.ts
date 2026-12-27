/**
 * Test support: the generator 11 baseline (S16b-63 in planning/sprint-16b.md; recorded at sprint
 * 16c's step 8, planning/sprint-16c.md). For a fixed list of seeds, hashes of each system as
 * generator 11 makes it, whole: every body's inputs (worlds with their traits, surface age and
 * processes going on today), the belts and rings, the summary's lists (its chains with the moons,
 * its dated episodes with the history), the star (companion and late life with it) and the history. It holds systems with a
 * companion or an evolved star as well as ordinary ones, and sets nothing aside.
 *
 * It replaced the generator 10 fixture, which sprint 16c's climate fixes (step 2) retired; that one
 * left out the world fields step 1 added, which this one includes.
 *
 * `fixtures/generator11.json` is written by `node scripts/systems/fixture.mjs` and checked by
 * `generator11.test.ts`. Write it again only for a change meant to alter systems, after comparing
 * the two versions and saying in the sprint's notes what moved. For a change meant to move only
 * some systems, or some facts, compare the rest with this file first.
 */

import type { BodySystem } from '../../model/system/body';
import { seedsOf } from './stats';
import type { GeneratedSystem } from './types';

/** The fixture's seeds: seed-1 to seed-300. */
export const FIXTURE_SEEDS: readonly string[] = seedsOf({ prefix: 'seed-', from: 1, count: 300 });

/** One seed's hashes, by part, so that a failure says what moved. */
export interface FixtureEntry {
  star: string;
  bodies: string;
  planets: string;
  moons: string;
  belts: string;
  rings: string;
  smallBodies: string;
  history: string;
}

export interface Fixture {
  generator: number;
  seeds: Record<string, FixtureEntry>;
}

/** What `buildBodySystem` derives: not inputs. */
const DERIVED = new Set(['major', 'soiRadius', 'childIds']);

/** JSON with every object's keys sorted, and undefined ones left out. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(sorted(value));
}

function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted);
  if (typeof value !== 'object' || value === null) return value;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value).sort())
    out[key] = sorted((value as Record<string, unknown>)[key]);
  return out;
}

/** 32-bit FNV-1a over a string's UTF-16 code units, from a given offset basis. */
function fnv1a(text: string, basis: number): number {
  let h = basis >>> 0;
  for (let k = 0; k < text.length; k++) {
    h ^= text.charCodeAt(k);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** A 64-bit hash, as 16 hex digits: two FNV-1a runs from different bases. */
export function hashText(text: string): string {
  const hex = (n: number) => n.toString(16).padStart(8, '0');
  return hex(fnv1a(text, 0x811c9dc5)) + hex(fnv1a(text, 0x01234567));
}

/** Each body's inputs, by id. */
function bodyInputs(system: BodySystem): unknown {
  return Object.keys(system.bodies)
    .sort()
    .map((id) => {
      const input: Record<string, unknown> = {};
      for (const [key, v] of Object.entries(system.bodies[id]!))
        if (!DERIVED.has(key)) input[key] = v;
      return input;
    });
}

/** A generated system's hashes. */
export function fixtureEntry({ system, summary, history }: GeneratedSystem): FixtureEntry {
  const hash = (value: unknown) => hashText(canonicalJson(value));
  return {
    star: hash(summary.star),
    bodies: hash(bodyInputs(system)),
    planets: hash(summary.planets),
    moons: hash([summary.moons, summary.chains]),
    belts: hash([summary.belts, system.belts ?? []]),
    rings: hash(summary.rings),
    smallBodies: hash(summary.smallBodies),
    history: hash([history, summary.episodes]),
  };
}
