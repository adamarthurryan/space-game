/**
 * Test support: the generator 9 fixture (step 1 of sprint 16b, planning/sprint-16b.md). For a fixed
 * list of seeds, hashes of each system's body inputs and of its summary's planets, moons, belts and
 * small bodies, as generator 9 made them, so that later changes can show they moved nothing else
 * in a system without a companion or an evolved star. Rings, belts' populations, a star's phase
 * and the companion are set aside: they are what sprint 16b adds.
 *
 * `fixtures/generator9.json` is written by `node scripts/systems/fixture.mjs` and checked by
 * `generator9.test.ts`. Never rewrite it after the generator changes: it records generator 9.
 */

import type { BodySystem } from '../../model/system/body';
import { seedsOf } from './stats';
import type { GeneratedSystem } from './types';

/** The fixture's seeds: seed-1 to seed-300. */
export const FIXTURE_SEEDS: readonly string[] = seedsOf({ prefix: 'seed-', from: 1, count: 300 });

/** One seed's hashes. */
export interface FixtureEntry {
  bodies: string;
  planets: string;
  moons: string;
  belts: string;
  smallBodies: string;
}

export interface Fixture {
  generator: number;
  seeds: Record<string, FixtureEntry>;
}

/** What `buildBodySystem` derives: not inputs. */
const DERIVED = new Set(['major', 'soiRadius', 'childIds']);

/** Keys set aside at any depth: what sprint 16b adds (rings, belts' populations, a star's phase). */
const ADDED = new Set(['rings', 'population', 'phase']);

/** The companion star's id, set aside (S16b-9). */
const COMPANION_ID = 'gen-companion';

/** JSON with every object's keys sorted and the set-aside keys dropped. */
export function canonicalJson(value: unknown, drop: ReadonlySet<string> = ADDED): string {
  return JSON.stringify(sorted(value, drop));
}

function sorted(value: unknown, drop: ReadonlySet<string>): unknown {
  if (Array.isArray(value)) return value.map((v) => sorted(v, drop));
  if (typeof value !== 'object' || value === null) return value;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value).sort()) {
    if (drop.has(key)) continue;
    out[key] = sorted((value as Record<string, unknown>)[key], drop);
  }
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

/** Each body's inputs, by id, without the companion. */
function bodyInputs(system: BodySystem): unknown {
  const ids = Object.keys(system.bodies)
    .filter((id) => id !== COMPANION_ID)
    .sort();
  return ids.map((id) => {
    const body = system.bodies[id]!;
    const input: Record<string, unknown> = {};
    for (const [key, v] of Object.entries(body)) if (!DERIVED.has(key)) input[key] = v;
    return input;
  });
}

/** A generated system's hashes. */
export function fixtureEntry(g: GeneratedSystem): FixtureEntry {
  const { summary } = g;
  return {
    bodies: hashText(canonicalJson(bodyInputs(g.system))),
    planets: hashText(canonicalJson(summary.planets)),
    moons: hashText(canonicalJson(summary.moons)),
    belts: hashText(canonicalJson(summary.belts)),
    smallBodies: hashText(canonicalJson(summary.smallBodies)),
  };
}

/** Whether a seed is one the fixture still speaks for: no companion and a main-sequence star. */
export function fixtureApplies(g: GeneratedSystem): boolean {
  return g.summary.star.companion === undefined && g.summary.star.late === undefined;
}
