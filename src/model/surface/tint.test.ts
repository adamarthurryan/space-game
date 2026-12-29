import { describe, expect, it } from 'vitest';
import { surfaceFeatures } from './features';
import type { SurfaceInput } from './input';
import { familyOf, surfaceLayers } from './layers';
import { makeupOf } from './makeup';
import { paint } from './paint';
import { srgbByte } from './palette';
import { rowLatitude } from './sphere';
import { testInput, testInputs } from './testInputs';
import { meanTint } from './tint';

const WIDTH = 128;
const HEIGHT = WIDTH / 2;
const linear = (byte: number): number =>
  byte <= 10.3 ? byte / 255 / 12.92 : ((byte / 255 + 0.055) / 1.055) ** 2.4;

/** The painted map's mean by area, as light, in sRGB. */
function paintedMean(input: SurfaceInput): number[] {
  const spec = { width: WIDTH, height: HEIGHT };
  const layers = surfaceLayers(input, surfaceFeatures(input), spec, 0, HEIGHT);
  const map = paint(layers, makeupOf(input), 'visible');
  const sum = [0, 0, 0];
  let all = 0;
  for (let at = 0; at < WIDTH * HEIGHT; at++) {
    const area = Math.cos(rowLatitude(Math.floor(at / WIDTH), HEIGHT));
    all += area;
    for (const c of [0, 1, 2]) sum[c]! += area * linear(map[4 * at + c]!);
  }
  return sum.map((s) => srgbByte(s / all));
}

/** The farthest a tint may be from its map's mean, sRGB bytes: a small change of shade. */
const FARTHEST = 30;

describe('the flat colour of a world that wears its own map', () => {
  const drawn = testInputs();
  const cold = drawn.callisto;
  const inputs: Record<string, SurfaceInput> = {
    ...drawn,
    pluto: testInput({ ...cold.world, temperature: 45 }, { radius: 1190, gravity: 0.62 }),
    stripped: testInput({ ...drawn.dryMoon.world, traits: ['ice-stripped'] }),
    ironSea: testInput({ ...drawn.warmEarth.world, life: 'oxygen-making' }, drawn.warmEarth),
    frozenOver: testInput({ ...drawn.moon.world, ice: { ...drawn.moon.world.ice, global: true } }),
  };

  it.each(Object.keys(inputs))('%s: near the mean of its map', (name) => {
    const input = inputs[name]!;
    const [tint, mean] = [meanTint(input)!, paintedMean(input)];
    const apart = Math.hypot(...tint.map((c, k) => c - mean[k]!));
    expect(apart, `${tint.join()} against ${mean.map(Math.round).join()}`).toBeLessThan(FARTHEST);
  });

  it('every family is tried, and an unknown kind has none', () => {
    const families = new Set(Object.values(inputs).map((i) => familyOf(i.world)));
    expect(families).toEqual(
      new Set([
        'old-ice',
        'fresh-ice',
        'cratered-rock',
        'volcanic',
        'desert',
        'molten',
        'wet',
        'giant',
        'hycean',
      ]),
    );
    const unknown = { ...drawn.titan.world, surface: 'unheard-of' as never };
    expect(meanTint(testInput(unknown))).toBeNull();
  });
});
