/**
 * An ocean under hydrogen (sprint 16d's step 8). Nobody has seen one, so this is judgement, from what is known of its
 * parts: clear hydrogen scatters blue, deep water under it sends back little, and water clouds are white. Under a star that stands
 * still they pile up in one bank where the sun is highest (Yang et al. 2013, for locked worlds with seas), with
 * streamers drawn out from it and the night side half clear; elsewhere they lie in belts, as over the Earth. The air is the whole
 * look of such a world, as a giant's is: so its clouds are drawn here, and it has no ground. `mix` is how clear it is.
 */

import { createRng, fork, range } from '../../../foundation/math/rng';
import { createNoise, octavesFor, octavesOf } from '../noise';
import { smoothstep } from '../sphere';
import { UNIT } from '../units';
import { clamp, lay, type Prepare } from './ground';

export const hycean: Prepare = ({ world, frame }, _features, width) => {
  const root = createRng(world.seed);
  const style = fork(root, 'clouds');
  const bendAt = octavesOf(createNoise(fork(root, 'churn')), 1.7, 3, 0.55);
  const billowAt = octavesOf(
    createNoise(fork(root, 'billows')),
    5,
    Math.min(7, octavesFor(5, width)),
    0.52,
  );
  const wispAt = octavesOf(
    createNoise(fork(root, 'streaks')),
    2.2,
    Math.min(6, octavesFor(8, width)),
    0.56,
  );
  const facing = frame.facing ?? 0;
  const [fx, fy] = [Math.cos(facing), Math.sin(facing)];
  /** How much sky the clouds leave, and how wide the bank under the star is, as the cosine from it. */
  const clear = range(style, -0.1, 0.12);
  const bank = range(style, 0.35, 0.6);
  const drawnOut = range(style, 0.25, 0.4);
  return {
    at(_cell, x, y, z, out) {
      const bend = bendAt(x, y, z);
      const [u, v, w] = [x + 0.22 * bend, y - 0.22 * bend, z + 0.1 * bend];
      const billow = billowAt(u, v, w);
      // Streamers along the winds, which run round the world.
      const wisp = wispAt(drawnOut * 3 * u, drawnOut * 3 * v, 3.2 * w);
      let much: number;
      if (frame.dayside) {
        const noon = x * fx + y * fy;
        const under = smoothstep(bank - 0.45, bank + 0.25, noon + 0.28 * bend + 0.16 * billow);
        much = 0.42 + 0.5 * under + (1 - 0.6 * under) * (0.75 * wisp + 0.4 * billow);
        much -= 0.12 * smoothstep(0, -0.8, noon);
      } else {
        const lat = Math.asin(Math.max(-1, Math.min(1, z + 0.07 * bend)));
        const belts = 0.24 * Math.exp(-((lat / 0.14) ** 2)) + 0.2 * Math.cos(6 * lat + Math.PI);
        much = 0.5 + 0.6 * belts + 0.7 * wisp + 0.45 * billow;
      }
      out.elevation = 0;
      out.wear = 0;
      const cloud = smoothstep(0.25, 1, much - clear);
      lay(out, UNIT['cloud-tops'], clamp(1 - cloud + 0.16 * billow * cloud + 0.06 * bend));
    },
  };
};
