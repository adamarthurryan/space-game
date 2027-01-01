/**
 * Older saves brought up to date (S16e-8 in planning/sprint-16e.md): the first version with a migration is
 * 8, before worlds had a `field`, a `salt` and `onceMolten`. `fromSave` calls it; nothing else should.
 *
 * Those three say how a world is, so they aren't made up for it: the seed's system is made again, and only
 * if each world comes out as the save has it are its three facts copied over. That works because generator 15
 * makes the same systems as 14, but for them. A later generator that doesn't will find them different, and
 * such a save is then refused, as it was before there were migrations. So are those of generators before 14.
 */

import { generateSystem } from '../../generation/systems/generate';
import { GENERATOR_VERSION } from '../../generation/systems/types';
import type { Body, BodySystem, WorldFacts } from '../../model/system/body';

/** The save versions with a way to this one. The save list shows them as it does this version's. */
export const MIGRATED_VERSIONS: readonly number[] = [8];

/** The generator of the saves of version 8 that can be brought over. */
const GENERATOR_BEFORE = 14;

const OTHER_GENERATOR =
  "Saved by an older version of the game, whose systems were made in another way: it can't be loaded";

type New = 'field' | 'salt' | 'onceMolten';
const withoutNew = ({ field: _f, salt: _s, onceMolten: _m, ...rest }: WorldFacts) => {
  void _f;
  void _s;
  void _m;
  return rest satisfies Omit<WorldFacts, New>;
};

/** Sines and powers differ in their last digits from browser to browser. */
const ROUNDING = 1e-9;

/** Whether two values of plain data are the same, numbers to rounding. */
function alike(a: unknown, b: unknown): boolean {
  if (typeof a === 'number' && typeof b === 'number') {
    return Object.is(a, b) || Math.abs(a - b) <= ROUNDING * Math.max(Math.abs(a), Math.abs(b));
  }
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return a === b;
  const keys = Object.keys(a);
  return (
    Array.isArray(a) === Array.isArray(b) &&
    keys.length === Object.keys(b).length &&
    keys.every((k) => k in b && alike(a[k as never], b[k as never]))
  );
}

const sameWorld = (saved: Body, made: Body | undefined): boolean =>
  made?.world !== undefined &&
  alike(saved.mu, made.mu) &&
  alike(saved.radius, made.radius) &&
  alike(saved.rotation, made.rotation) &&
  alike(withoutNew(saved.world!), withoutNew(made.world));

/**
 * A save of version 8 with the facts of version 9: a new file, with the one given unchanged, or why not.
 * What else a save should be is for `fromSave` to check; here a file that isn't one passes as it is, or throws.
 */
export function migrateFrom8(file: Record<string, unknown>): Record<string, unknown> | string {
  const copy = structuredClone(file);
  const params = copy['scenarioParams'] as { kind?: string; seed?: string; generator?: number };
  const system = (copy['world'] as { system: BodySystem }).system;
  const worlds = Object.values(system.bodies).filter((b) => b.world);
  if (worlds.length > 0) {
    if (params.kind !== 'generated' || params.generator !== GENERATOR_BEFORE)
      return OTHER_GENERATOR;
    const made = generateSystem({ seed: String(params.seed), epochJd: system.epochJd }).system;
    if (!worlds.every((b) => sameWorld(b, made.bodies[b.id]))) return OTHER_GENERATOR;
    for (const b of worlds) {
      const { field, salt, onceMolten } = made.bodies[b.id]!.world!;
      b.world = { ...b.world!, field, onceMolten, ...(salt === undefined ? {} : { salt }) };
    }
    // The same system, so its history can be made again.
    params.generator = GENERATOR_VERSION;
  }
  return { ...copy, version: 9 };
}
