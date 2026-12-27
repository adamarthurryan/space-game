/**
 * Test support: the generator 10 baseline (S16b-63 in planning/sprint-16b.md). For a fixed list of
 * seeds, hashes of each system as generator 10 makes it, whole: every body's inputs, the belts and
 * rings, the summary's lists, the star (companion and late life with it) and the history. It holds
 * systems with a companion or an evolved star as well as ordinary ones, and sets nothing aside.
 *
 * It replaced the generator 9 fixture, which showed that sprint 16b's companions, red giants, belts
 * and rings moved nothing else in an ordinary system, until S16b-60 and S16b-61 changed ordinary
 * systems on purpose.
 *
 * `fixtures/generator10.json` is written by `node scripts/systems/fixture.mjs` and checked by
 * `generator10.test.ts`. Write it again only for a change meant to alter systems, after comparing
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

/**
 * The world facts sprint 16c's step 1 added (the surface age, traits and processes going on today),
 * left out of the hashes so that generator 10's recorded systems still match: step 1 adds the
 * fields without changing what the generator makes. Retired with `generator10.json` in step 2.
 */
const STEP_1_WORLD_FIELDS = new Set(['surfaceAge', 'traits', 'ongoing']);

/** `value` with each `world` object's step 1 fields left out. */
function withoutNewWorldFields(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutNewWorldFields);
  if (typeof value !== 'object' || value === null) return value;
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value)) {
    if (key === 'world' && typeof v === 'object' && v !== null) {
      out[key] = Object.fromEntries(
        Object.entries(v).filter(([field]) => !STEP_1_WORLD_FIELDS.has(field)),
      );
    } else out[key] = withoutNewWorldFields(v);
  }
  return out;
}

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
  const hash = (value: unknown) => hashText(canonicalJson(withoutNewWorldFields(value)));
  return {
    star: hash(summary.star),
    bodies: hash(bodyInputs(system)),
    planets: hash(summary.planets),
    moons: hash(summary.moons),
    belts: hash([summary.belts, system.belts ?? []]),
    rings: hash(summary.rings),
    smallBodies: hash(summary.smallBodies),
    history: hash(history),
  };
}
