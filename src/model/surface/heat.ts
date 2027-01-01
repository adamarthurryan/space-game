/**
 * What a world's heat is, in place of `glow.ts`, which draws how it looks (sprint 16e, S16e-1). The map and the
 * thermal sensor both read it. Only the types and signatures so far: step 3 of planning/sprint-16e.md builds it.
 */

import type { SurfaceLayers } from './layers';

/** What the ground's heat is, not how it looks: for every world with a map of its own. */
export interface HeatMap {
  width: number;
  height: number;
  /** Kelvin, a float16 per pixel. */
  temperature: Uint16Array;
  /** The share of each pixel that is melt, 0 to 255. */
  melt: Uint8Array;
}

const notBuilt = (name: string) => (): never => {
  throw new Error(`${name} is not built yet: sprint 16e, step 3`);
};

export const heatMap: (layers: SurfaceLayers) => HeatMap = notBuilt('heatMap');

/**
 * What an eye makes of it: what `glow.ts` paints today, as a function of temperature and melt (0 to 1). Linear
 * red, green and blue. The map's shader has its twin.
 */
export const glowOf: (kelvin: number, melt: number) => [number, number, number] =
  notBuilt('glowOf');
