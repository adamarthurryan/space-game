import { describe, expect, it } from 'vitest';
import { surfaceFeatures } from './features';
import { glowMap, glowOf, glows, halfOf, heatMap, kelvinOf } from './heat';
import type { SurfaceInput } from './input';
import { surfaceLayers } from './layers';
import { testInputs } from './testInputs';
import { UNIT } from './units';

const SPEC = { width: 128, height: 64 };
const layersOf = (input: SurfaceInput) =>
  surfaceLayers(input, surfaceFeatures(input), SPEC, 0, SPEC.height);

describe("a world's heat (sprint 16e)", () => {
  it('is its layers’ own, from frozen moons to lava', () => {
    const { callisto, molten, volcanic, jupiter } = testInputs();
    for (const input of [callisto, molten, volcanic, jupiter]) {
      const layers = layersOf(input);
      const heat = heatMap(layers, input);
      const sure = (half: number, kelvin: number) =>
        expect(Math.abs(kelvinOf(half) / kelvin - 1)).toBeLessThan(5e-4);
      for (let at = 0; at < layers.unit.length; at++) {
        sure(heat.temperature[at]!, layers.temperature[at]!);
        // Its share of the pixel, whichever of the two materials it is.
        const share = layers.share[at]!;
        const part =
          layers.unit[at] === UNIT.melt ? 255 - share : layers.other[at] === UNIT.melt ? share : 0;
        expect(heat.melt?.[at] ?? 0).toBe(part);
        if (part > 0) sure(heat.molten![at]!, layers.melt[at]!);
      }
      expect([heat.melt !== null, heat.molten !== null]).toEqual(
        Array(2).fill(input !== callisto && input !== jupiter),
      );
      expect(heat.clear !== null).toBe(input === jupiter);
    }
  });

  it('keeps a temperature within 0.05%, hot or cold', () => {
    expect(kelvinOf(halfOf(0))).toBe(0);
    for (let kelvin = 2.7; kelvin < 6000; kelvin *= 1.003)
      expect(Math.abs(kelvinOf(halfOf(kelvin)) / kelvin - 1)).toBeLessThan(5e-4);
  });

  it('glows as the map was painted before sprint 16e', () => {
    for (const [kelvin, r, g, b] of [
      [890, 0, 0, 0],
      [1100, 2.1309e-4, 1.0725e-5, 0],
      [1500, 0.024249, 0.0035221, 0],
      [1750, 0.11943, 0.024637, 0],
      [2200, 0.34169, 0.10697, 0.0095877],
      [3200, 0.85, 0.44404, 0.16567],
    ] as const) {
      const light = glowOf(kelvin);
      for (const [k, v] of [r, g, b].entries())
        expect(Math.abs(light[k]! - v)).toBeLessThanOrEqual(1e-4 * v);
    }
    // Melt and the skin round it each by its own heat and its share; gas as far as its clouds let it.
    const sum = glowOf(1500).map((c, k) => 0.75 * c + 0.25 * glowOf(2200)[k]!);
    glowOf(1500, 0.25, 2200).forEach((c, k) => expect(c).toBeCloseTo(sum[k]!, 12));
    expect(glowOf(300, 0.25, 2200)[0]).toBeCloseTo(0.25 * 0.34169, 5);
    expect(glowOf(2200, 0, 0, 0.5)[0]).toBeCloseTo(0.5 * 0.34169, 5);
  });

  it('a picture of it is dark wherever nothing is hot', () => {
    const { callisto, volcanic } = testInputs();
    const cold = heatMap(layersOf(callisto), callisto);
    expect(glows(callisto, cold)).toBe(false);
    expect(glowMap(cold).every((v, k) => v === (k % 4 === 3 ? 255 : 0))).toBe(true);
    const spots = heatMap(layersOf(volcanic), volcanic);
    const map = glowMap(spots);
    for (let at = 0; at < spots.temperature.length; at++)
      if (!spots.melt![at]) expect(map[4 * at]).toBe(0);
  });
});
