// The texture folder (decisions S8b-1 and S8b-2 in planning/archive/sprint-8b.md, test S8b-T1): its size,
// a credit for every file, and a map for every body of the real system.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const here = dirname(fileURLToPath(import.meta.url));
const dir = resolve(here, '../public/textures');
/** The real system's body IDs, read from its data (this file can't import src/). */
const bodyIds = [
  ...readFileSync(resolve(here, '../src/generation/scenarios/data/physical.ts'), 'utf8').matchAll(
    /\bid: '([a-z]+)'/g,
  ),
].map((m) => m[1]!);
/** About 10 MB is the target, not a hard limit (the user's choice); this catches a stray file. */
const CEILING_BYTES = 12 * 1024 * 1024;

function files(d: string, prefix = ''): string[] {
  return readdirSync(d).flatMap((name) => {
    const p = join(d, name);
    return statSync(p).isDirectory() ? files(p, `${prefix}${name}/`) : [`${prefix}${name}`];
  });
}
const maps = files(dir).filter((f) => /\.(webp|png)$/.test(f));

describe('public/textures', () => {
  it('stays under the ceiling', () => {
    const total = maps.reduce((sum, f) => sum + statSync(join(dir, f)).size, 0);
    expect(total).toBeLessThan(CEILING_BYTES);
  });

  it('credits every map', () => {
    const credits = readFileSync(join(dir, 'CREDITS.md'), 'utf8');
    for (const f of maps) expect(credits, f).toContain(`- ${f} — `);
  });

  it('has a map for every body of the real system, and the twelve generic looks', () => {
    expect(bodyIds.length).toBeGreaterThan(30);
    for (const id of bodyIds) expect(maps, id).toContain(`bodies/${id}.webp`);
    const generic = ['rocky', 'cratered', 'icy', 'gas-giant', 'ice-giant'];
    // Sprint 15's procedural ones (S15-34, scripts/textures/generic.py).
    generic.push('ocean', 'continental', 'desert', 'volcanic', 'lava', 'banded');
    // Sprint 16c's old ice.
    generic.push('old-ice');
    for (const kind of generic) {
      expect(maps).toContain(`generic/${kind}.webp`);
    }
  });
});
