import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { surfaceFeatures } from './features';
import type { SurfaceInput } from './input';
import { createLayers, FINEST_WIDTH, surfaceAt, surfaceLayers } from './layers';
import { airborneDust, makeupOf } from './makeup';
import { paint } from './paint';
import { testInputs } from './testInputs';

const source = (file: string) => readFileSync(join(import.meta.dirname, file), 'utf8');
const importsOf = (file: string) =>
  [...source(file).matchAll(/^(?:import|\} from|export .*from).*'([^']+)';$/gm)].map((m) => m[1]!);

/**
 * The user's rule (sprint 16d): what a player could find out is decided in the layers or in a world's facts, never
 * while painting.
 */
describe('nothing is decided while painting', () => {
  it('the painter can reach neither the world, its seed, nor its deposits', () => {
    // Only the layers, what the world is made of, and colours. A new import here needs the same question asked of it.
    expect(new Set(importsOf('paint.ts'))).toEqual(
      new Set(['./layers', './makeup', './palette', './sphere', './units', './version']),
    );
    expect(importsOf('palette.ts')).toEqual(['./units']);
    for (const file of ['paint.ts', 'palette.ts', 'heat.ts']) {
      expect(source(file), file).not.toMatch(/foundation\/math\/rng|createRng|deposits|\.seed\b/);
    }
    expect(source('paint.ts')).not.toMatch(/SurfaceInput|WorldFacts/);
  });

  it('a picture is the same whatever else is true of the world', () => {
    const inputs = testInputs();
    for (const name of ['moon', 'desert', 'warmEarth', 'callisto', 'jupiter'] as const) {
      const input: SurfaceInput = inputs[name];
      const spec = { width: 64, height: 32 };
      const layers = surfaceLayers(input, surfaceFeatures(input), spec, 0, spec.height);
      // Sent through text, so that nothing but plain numbers and words gets by.
      const makeup = JSON.parse(JSON.stringify(makeupOf(input))) as ReturnType<typeof makeupOf>;
      const copy = createLayers(spec.width, spec.height);
      Object.assign(copy, structuredClone(layers));
      expect(paint(copy, makeup, 'visible'), name).toEqual(
        paint(layers, makeupOf(input), 'visible'),
      );
    }
  });

  it('a survey can ask for all of it at one place', () => {
    const { moon, warmEarth, molten } = testInputs();
    for (const input of [moon, warmEarth, molten]) {
      const features = surfaceFeatures(input);
      const height = FINEST_WIDTH / 2;
      const row = 400;
      const layers = surfaceLayers(input, features, { width: FINEST_WIDTH, height }, row, row + 1);
      for (const column of [100, 900, 1700]) {
        const latitude = Math.PI / 2 - ((row + 0.5) * Math.PI) / height;
        const longitude = ((column + 0.5) * 2 * Math.PI) / FINEST_WIDTH - Math.PI;
        const point = surfaceAt(input, features, latitude, longitude);
        expect(point.makeup).toEqual(makeupOf(input));
        // An edge may bring a pixel some melt from beside its middle.
        expect(point.melt).toBeLessThanOrEqual(layers.melt[column]!);
      }
    }
  });
});

describe('dust in the air (sprint 16d, step 12)', () => {
  const { desert, warmEarth, moon, callisto } = testInputs();
  const under = (input: SurfaceInput, pressure: number, cover?: number): SurfaceInput => ({
    ...input,
    world: {
      ...input.world,
      atmosphere: { ...input.world.atmosphere, pressure },
      ...(cover === undefined ? {} : { water: { depth: 3 * cover, cover } }),
    },
  });

  it('is Mars’s under Mars’s air and the Earth’s over an Earth’s seas', () => {
    expect(airborneDust(under(desert, 0.0061))).toBeCloseTo(0.5, 1);
    expect(airborneDust(under(warmEarth, 1.013, 0.71))).toBeCloseTo(0.03, 2);
  });

  it('is a desert’s under an Earth’s air, more over drier ground, and none in a vacuum, on ice, or under a closed deck', () => {
    // The Earth's great deserts, a year's mean.
    expect(airborneDust(under(desert, 1.013))).toBeCloseTo(0.3, 2);
    expect(airborneDust(under(warmEarth, 1, 0.1))).toBeGreaterThan(
      5 * airborneDust(under(warmEarth, 1, 0.7)),
    );
    for (const none of [moon, callisto, under(desert, 200)]) expect(airborneDust(none)).toBe(0);
  });

  it('comes with lava weathered brown, which stays black without air', () => {
    expect(makeupOf(moon).weatheredLava).toBe(0);
    expect(makeupOf(under(desert, 3)).weatheredLava).toBe(1);
  });
});
