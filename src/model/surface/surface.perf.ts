/**
 * How long a generated world's map takes (S16d-6 in planning/sprint-16d.md): `npm run perf`, not part of
 * `npm test`. Each level for each family, from hand-made inputs, on one thread as its worker is. A whole
 * generated system is timed in `generation/scenarios/generatedSurfaces.perf.ts`, as this layer may not
 * import the generator. Wall-clock timing is the point here, so the determinism rule is lifted.
 */

/* eslint-disable no-restricted-properties */

import { describe, expect, it } from 'vitest';
import { cloudMap, weatherOver } from './clouds';
import { surfaceFeatures } from './features';
import type { SurfaceInput } from './input';
import { surfaceLayers } from './layers';
import { makeupOf } from './makeup';
import { paint } from './paint';
import { testInputs } from './testInputs';

const WIDTHS = [128, 1024, 2048];
/**
 * ms, by width. The two smaller are about twice the slowest kind's medians on a cloud container (wet
 * worlds: 60 and 1330 ms, since their edges are drawn sharper than the pixels). The largest is the user's own
 * limit: 10 s since 1 January 2027, as quality now goes before speed, and it may rise again (5 s from sprint 16d's look 1
 * until then). Vitest's module loading makes this slower than the bundled worker.
 */
const BUDGET = [120, 2600, 10_000];
const RUNS = 5;

/** ms to make a world's map: its layers, then the painting. */
function time(input: SurfaceInput, width: number): [layers: number, paint: number] {
  const spec = { width, height: width / 2 };
  const t0 = performance.now();
  const layers = surfaceLayers(input, surfaceFeatures(input), spec, 0, spec.height);
  const t1 = performance.now();
  paint(layers, makeupOf(input), 'visible');
  return [t1 - t0, performance.now() - t1];
}

/** ms to make its clouds, apart from its ground: the weather, which each size after the first has, then the map. */
function timeClouds(input: SurfaceInput, width: number): [weather: number, clouds: number] {
  const t0 = performance.now();
  // Another seed each time, as the last few worlds' weather is kept.
  const fresh = { ...input, world: { ...input.world, seed: input.world.seed + ++other } };
  weatherOver(fresh);
  const t1 = performance.now();
  cloudMap(fresh, { width, height: width / 2 });
  return [t1 - t0, performance.now() - t1];
}
let other = 0;
/** ms for a world's clouds at each width, the weather with them: they must add little to the time of its ground. */
const CLOUD_BUDGET = [1800, 2300, 3200];

const median = (xs: number[]): number => xs.sort((a, b) => a - b)[xs.length >> 1]!;

describe('the time to make a map', () => {
  const {
    callisto,
    moon,
    dryMoon,
    volcanic,
    desert,
    molten,
    earth,
    arid,
    ocean,
    jupiter,
    hotJupiter,
  } = testInputs();
  for (const [name, input] of Object.entries({
    'old ice': callisto,
    'cratered rock, a third lava': moon,
    'cratered rock': dryMoon,
    volcanic,
    desert,
    molten,
    continental: earth,
    arid,
    ocean,
    giant: jupiter,
    'hot giant': hotJupiter,
  })) {
    it(name, () => {
      time(input, 1024);
      WIDTHS.forEach((width, level) => {
        const runs = Array.from({ length: RUNS }, () => time(input, width));
        const [layers, painting] = [0, 1].map((k) => median(runs.map((r) => r[k]!)));
        console.log(
          `${name}, level ${level} (${width}): layers ${layers!.toFixed(0)} ms, paint ${painting!.toFixed(0)} ms`,
        );
        expect(layers! + painting!).toBeLessThan(BUDGET[level]!);
      });
    });
  }
});

describe('the time to make clouds', () => {
  const { earth, ocean, titan, molten } = testInputs();
  const thick = { ...molten.world.atmosphere, pressure: 200, main: 'carbon-dioxide' as const };
  const lava = { ...molten, world: { ...molten.world, atmosphere: thick } };
  for (const [name, input] of Object.entries({ continental: earth, ocean, titan, molten: lava })) {
    it(name, () => {
      timeClouds(input, 1024);
      WIDTHS.forEach((width, level) => {
        const runs = Array.from({ length: RUNS }, () => timeClouds(input, width));
        const [weather, clouds] = [0, 1].map((k) => median(runs.map((r) => r[k]!)));
        console.log(
          `${name}, clouds, level ${level} (${width}): weather ${weather!.toFixed(0)} ms, clouds ${clouds!.toFixed(0)} ms`,
        );
        expect(weather! + clouds!).toBeLessThan(CLOUD_BUDGET[level]!);
      });
    });
  }
});
