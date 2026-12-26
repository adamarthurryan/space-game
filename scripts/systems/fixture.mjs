// Writes the generator's baseline fixture (S16b-63): hashes of 300 seeds' whole systems, from the
// generator's own TypeScript, which Vite's module runner loads: `node scripts/systems/fixture.mjs`.
// Only for a change meant to alter systems, once its differences are known. See
// src/generation/systems/fixtureKit.ts.

import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const load = async (path) =>
  (await runnerImport(resolve(root, path), { root, logLevel: 'error', configFile: false })).module;

const kit = await load('src/generation/systems/fixtureKit.ts');
const { generateSystem } = await load('src/generation/systems/generate.ts');
const { GENERATOR_VERSION } = await load('src/generation/systems/types.ts');
const { J2000_JD } = await load('src/foundation/math/time.ts');

const seeds = {};
for (const seed of kit.FIXTURE_SEEDS) {
  seeds[seed] = kit.fixtureEntry(generateSystem({ seed, epochJd: J2000_JD }));
}
const out = resolve(root, `src/generation/systems/fixtures/generator${GENERATOR_VERSION}.json`);
writeFileSync(out, JSON.stringify({ generator: GENERATOR_VERSION, seeds }, null, 2) + '\n');
console.log(`Wrote ${Object.keys(seeds).length} seeds to ${out}`);
