/**
 * The ground's slopes as a normal map (S16d-22 in planning/sprint-16d.md, amended at look 1), so that craters
 * and mountains catch the light and turn dark on their far side.
 *
 * The convention is three.js's for a tangent-space map on its sphere: red leans east (its u), green
 * north (its v), and the third part, always up, isn't stored: the shader finds it from the other two.
 */

import type { SurfaceInput } from './input';
import { seaShare } from './kinds/wetGround';
import { familyOf, type SurfaceLayers } from './layers';
import { rowLatitude } from './sphere';
import { UNIT } from './units';

/** How steep the ground is drawn, over how steep it is: the user's choice at look 1, from 1 to 5. */
export const RELIEF_LIGHTING = 2;

/** The byte of a part of 0. */
export const LEVEL_BYTE = 128;
const byteOf = (part: number): number => Math.round((part * 0.5 + 0.5) * 255);

/** Whether a world has ground to catch the light: a giant has none, and a sea over everything hides it. */
export const hasSlopes = ({ world }: Pick<SurfaceInput, 'world'>): boolean => {
  const family = familyOf(world);
  return family !== 'giant' && !(family === 'wet' && seaShare({ world }) >= 1);
};

/** Level, whatever lies under it. */
const isSea = (unit: number): boolean =>
  unit === UNIT.water || unit === UNIT['sea-ice'] || unit === UNIT.plankton;

/**
 * Writes rows `from` up to `to` of a world's normal map, two bytes a pixel, into `out`. Give it a whole map's
 * layers, as a slope is read from the pixels either side.
 */
export function writeSlopes(
  { width, height, elevation, unit, other, share }: SurfaceLayers,
  { radius }: Pick<SurfaceInput, 'radius'>,
  out: Uint8Array,
  from: number,
  to: number,
): void {
  const half = width / 2;
  for (let row = from; row < to; row++) {
    const cosine = Math.cos(rowLatitude(row, height));
    // As far east and west as north and south, on the ground: near a pole that is many pixels. The way
    // between the two is a straight line through the world, as a pixel by the pole looks right across it.
    const reach = Math.min(width / 4, Math.max(1, Math.round(1 / cosine)));
    const across = 2 * radius * cosine * Math.sin((2 * Math.PI * reach) / width);
    const along = (2 * Math.PI * radius) / height;
    // Past a pole the next row is the same one, half the way round.
    const start = row * width;
    const north = row === 0 ? start : start - width;
    const south = row === height - 1 ? start : start + width;
    for (let column = 0; column < width; column++) {
      const at = start + column;
      const beyond = column < half ? column + half : column - half;
      const second = share[at]! / 255;
      const land = (isSea(unit[at]!) ? 0 : 1 - second) + (isSea(other[at]!) ? 0 : second);
      let east = 0;
      let up = 0;
      if (land > 0) {
        const e = elevation[start + ((column + reach) % width)]!;
        const w = elevation[start + ((column - reach + width) % width)]!;
        const n = elevation[north + (row === 0 ? beyond : column)]!;
        const s = elevation[south + (row === height - 1 ? beyond : column)]!;
        east = (RELIEF_LIGHTING * land * (e - w)) / across;
        up = (RELIEF_LIGHTING * land * (n - s)) / along;
      }
      // Ground that rises to the east faces west.
      const long = Math.sqrt(1 + east * east + up * up);
      out[2 * at] = byteOf(-east / long);
      out[2 * at + 1] = byteOf(-up / long);
    }
  }
}

/** A world's whole normal map at once, two bytes a pixel; null for one with no ground. */
export function slopeMap(
  layers: SurfaceLayers,
  input: SurfaceInput,
): Uint8Array<ArrayBuffer> | null {
  if (!hasSlopes(input)) return null;
  const out = new Uint8Array(2 * layers.width * layers.height);
  writeSlopes(layers, input, out, 0, layers.height);
  return out;
}
