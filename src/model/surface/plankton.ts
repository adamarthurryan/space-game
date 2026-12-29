/**
 * What drifts in a living sea (sprint 16d's step 8; the user at look 1): a faint green where the water is fed, drawn
 * into threads by the eddies. Food comes from the land and from the deep: so along coasts, where winds pull deep
 * water up on either side of the equator, where cold seas are stirred to their depths, and at the ice's edge as it
 * melts. The still belts between are the bluest water there is.
 */

import { createRng, fork } from '../../foundation/math/rng';
import type { LifeState } from '../system/body';
import type { Eddies } from './floes';
import type { SurfaceInput } from './input';
import { createNoise, fbm, noiseAt, octavesFor, type Noise } from './noise';
import { beltsOf } from './rain';
import { smoothstep } from './sphere';

/**
 * How much of it there is, 0 to 1: more the further life has come, and some even where it is simple, as the sea
 * shields it where bare land doesn't (`greenOf` in `kinds/wet.ts`). A judgement: only the order is the user's.
 */
export const PLANKTON: Record<LifeState, number> = {
  none: 0,
  simple: 0.3,
  'oxygen-making': 0.6,
  complex: 1,
  sentient: 1,
};

/** Food and patchiness together, under which nothing blooms. */
const LEAST = 0.12;

/** The share of a pixel it may hold: the sea's colour, tinted, and never a green sea. */
const MOST = 0.42;

/** As far as an octave of noise goes from 0, but for rare specks, which would be the faintest of blooms. */
const NOISE_MOST = 0.5;

/**
 * `fbm`, but it stops where what is left can no longer bring the sum over `from`, and gives -Infinity: most of a sea is
 * far from any bloom, and is asked millions of times.
 */
function fbmOver(
  noise: Noise,
  x: number,
  y: number,
  z: number,
  frequency: number,
  octaves: number,
  gain: number,
  from: number,
): number {
  const { offset } = noise;
  let sum = 0;
  let f = frequency;
  let strength = 1;
  let left = (NOISE_MOST * (1 - gain ** octaves)) / (1 - gain);
  for (let o = 0; o < octaves; o++) {
    if (sum + left <= from) return -Infinity;
    sum += strength * noiseAt(noise, x * f + offset[0], y * f + offset[1], z * f + offset[2]);
    left -= NOISE_MOST * strength;
    f *= 2;
    strength *= gain;
  }
  return sum;
}

/** Its share of the sea at a place, by how far under the shore the floor lies there, and how cold it is against the ice. */
export function planktonOf(input: SurfaceInput, eddies: Eddies, width: number) {
  const { world, frame } = input;
  const much = PLANKTON[world.life];
  const rng = fork(createRng(world.seed), 'plankton');
  const patches = createNoise(rng);
  const threads = createNoise(rng);
  const octaves = Math.min(5, octavesFor(5, width));
  const thread = Math.min(4, octavesFor(7, width));
  const belt = beltsOf(input);
  const fx = Math.cos(frame.facing ?? 0);
  const fy = Math.sin(frame.facing ?? 0);
  const from = new Float64Array(3);
  return (x: number, y: number, z: number, coast: number, cold: number): number => {
    if (much === 0) return 0;
    let light = 1;
    let fed: number;
    if (frame.dayside) {
      // It lives by a star that never moves; the wind blows in to the place under it and lifts deep water round that.
      const high = x * fx + y * fy;
      light = smoothstep(0.02, 0.3, high);
      if (light === 0) return 0;
      fed = 0.3 * Math.exp(-(((high - 0.62) / 0.22) ** 2));
    } else {
      const equator = Math.exp(-((z / 0.09) ** 2));
      fed = 0.42 * equator + 0.3 * smoothstep(0.55, 0.85, Math.abs(z)) - 0.3 * Math.max(0, belt(z));
    }
    fed += 0.75 * coast + 0.35 * Math.exp(-(((cold + 1.1) / 0.5) ** 2));
    if (fed <= -0.1) return 0;
    eddies.carry(x, y, z, from);
    const [px, py, pz] = [from[0]!, from[1]!, from[2]!];
    const patch = fbmOver(patches, px, py, pz, 2.1, octaves, 0.6, (LEAST - fed) / 1.25);
    const bloom = smoothstep(LEAST, 0.95, fed + 1.25 * patch);
    if (bloom === 0) return 0;
    // Threads where a field stretched by the eddies crosses zero: bright, narrow, and only where there is a patch.
    const line = 1 - Math.min(1, 7 * Math.abs(fbm(threads, px, py, pz, 6.5, thread, 0.5)));
    return MOST * much * light * bloom * (0.5 + 0.5 * line);
  };
}
