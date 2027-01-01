/** The mean temperature by place, from a world's own mean, tilt and frame. */

import type { SurfaceInput } from './input';
import { evenPoints, smoothstep } from './sphere';

/**
 * bar: air this thick carries about half of the heat that evens out a world's temperature. A round
 * number between Mars (0.006 bar, hardly evened) and Venus (92 bar, wholly), not a measured one; the
 * generator's caps use a fuller model (`evolution/capEdge.ts`), whose edge is saved.
 */
const EVENING_PRESSURE = 1;

/** The coldest a night side gets, as a share of the mean sunlight: about 100 K on Mercury's of 440 K. */
export const NIGHT_LIGHT = 0.003;

const p2 = (x: number): number => (3 * x * x - 1) / 2;

export interface Climate {
  /** K, at a body-fixed direction. */
  at(x: number, y: number, z: number): number;
}

/** What it goes by: of a `SurfaceInput`, or said for a real planet, which has none (`model/sensing/warmth.ts`). */
export interface ClimateInput extends Pick<SurfaceInput, 'frame' | 'tilt'> {
  world: Pick<SurfaceInput['world'], 'surface' | 'temperature'> & {
    atmosphere: { pressure?: number };
  };
}

/**
 * Sunlight by place, and the temperature that goes as its fourth root, evened out by the air and scaled to
 * the world's mean. By latitude: 1 − ⅝ P₂(cos β) P₂(sin φ), β the tilt, the leading term of the
 * year's mean (Nadeau & McGehee 2017, as in the generator's `capEdge.ts`). On a locked planet: the
 * height of its star, and night on the far side.
 */
export function climateOf(input: ClimateInput): Climate {
  const { world, frame, tilt } = input;
  // A giant's air has no floor and no pressure there, and carries heat well; less so the hotter the day side,
  // whose air cools before it can cross to the night (Perez-Becker & Showman 2013).
  const pressure = world.atmosphere.pressure ?? 0;
  const even =
    world.surface === 'gaseous' || world.surface === 'hycean'
      ? 0.95 - 0.6 * smoothstep(900, 3000, world.temperature)
      : pressure / (pressure + EVENING_PRESSURE);
  const byLatitude = 0.625 * p2(Math.cos(tilt));
  const dayside = frame.dayside === true;
  const fx = Math.cos(frame.facing ?? 0);
  const fy = Math.sin(frame.facing ?? 0);
  const raw = (x: number, y: number, z: number): number => {
    const light = dayside
      ? Math.max(NIGHT_LIGHT, 4 * (x * fx + y * fy))
      : Math.max(NIGHT_LIGHT, 1 - byLatitude * p2(z));
    return even + (1 - even) * Math.sqrt(Math.sqrt(light));
  };
  let sum = 0;
  const points = evenPoints(400);
  for (const p of points) sum += raw(p.x, p.y, p.z);
  const scale = (world.temperature * points.length) / sum;
  if (dayside) return { at: (x, y, z) => scale * raw(x, y, z) };
  // The same all along a row of a map.
  let lastZ = NaN;
  let last = 0;
  return {
    at(x, y, z) {
      if (z !== lastZ) {
        lastZ = z;
        last = scale * raw(x, y, z);
      }
      return last;
    },
  };
}
