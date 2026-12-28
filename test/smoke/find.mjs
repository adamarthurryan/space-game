// Finds a generated system with a feature a check needs, from the generator's own TypeScript, which
// Vite's module runner loads (as scripts/systems does): `findSystem` in
// src/generation/systems/findSystem.ts. So no check rests on a seed that the next change of the
// generator takes the feature from.

import { resolve } from 'node:path';
import { runnerImport } from 'vite';
import { root } from './lib.mjs';

const { module } = await runnerImport(resolve(root, 'src/generation/systems/findSystem.ts'), {
  root,
  logLevel: 'error',
  configFile: false,
});

/** The first seed whose system `pick` finds something in: `{ seed, found, system, summary }`. */
export const findSystem = module.findSystem;
