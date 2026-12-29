/**
 * Dark sides of locked moons (sprint 16d's step 8). Dust from moons farther out spirals in and falls on the side that
 * leads (`dark-leading`), as on Iapetus; a planet's magnetic field turns faster than its moons go round, and its
 * trapped ions strike the side that trails (`dark-trailing`), as on Europa, Dione and Rhea.
 */

import { createRng, fork, range } from '../../foundation/math/rng';
import type { SurfaceInput } from './input';
import { layOver, type Place } from './kinds/ground';
import { createNoise, octavesFor, octavesOf } from './noise';
import { smoothstep } from './sphere';
import { UNIT } from './units';

/** What the ground at a place is like, for a coat on it. */
export interface CoatPlace {
  /** −1 on a crater's floor to 1 on its rim. */
  crest: number;
  /** −1 on the side of a crater towards the equator to 1 towards the pole. */
  lean: number;
  /** 0 to 1: bright ground newer than the coat, or that sheds it. */
  fresh: number;
}

/** Lays a world's coats on a place; null for one with none, or with no fixed side to lay them on. */
export function coatsOf(
  input: SurfaceInput,
  width: number,
): ((out: Place, x: number, y: number, z: number, p: CoatPlace) => void) | null {
  const { world, frame } = input;
  const { leading } = frame;
  const dust = world.traits.includes('dark-leading');
  // Ions break up ice and redden the salts and carbon in it; bare rock they hardly change.
  const icy = world.surface === 'icy' || world.surface === 'cratered-ice';
  const ions = world.traits.includes('dark-trailing') && icy;
  if (leading === undefined || !(dust || ions)) return null;
  const rng = fork(createRng(world.seed), 'coats');
  const broadAt = octavesOf(createNoise(rng), 2.2, 4, 0.6);
  const fineAt = octavesOf(createNoise(rng), 24, Math.min(4, octavesFor(24, width)), 0.7);
  /** How far round the dust reaches, as the cosine from the leading point, and how dark the ions' side is. */
  const reach = range(rng, -0.12, 0.22);
  const stain = range(rng, 0.45, 0.8);
  const lx = Math.cos(leading);
  const ly = Math.sin(leading);
  return (out, x, y, z, { crest, lean, fresh }) => {
    const ahead = x * lx + y * ly;
    const broad = broadAt(x, y, z);
    if (ions && ahead < 0.35) {
      // A smooth stain, deepest behind and thinnest towards the poles.
      const much =
        stain *
        smoothstep(-0.2, 1, -ahead + 0.35 * broad) *
        (1 - 0.35 * z * z) *
        (1 - 0.7 * fresh) *
        // Ice full of dirt has little left in it to darken.
        (1 - smoothstep(0.35, 0.9, out.mix));
      layOver(out, UNIT['brine-ice'], 0.88 + 0.25 * broad, Math.min(0.49, 0.8 * much));
    }
    if (dust && ahead > -0.6) {
      // Dark ground is warmer, loses its frost to bright cold ground, and darkens further: so the edge is sharp, and
      // broken into patches: floors and slopes to the sun dark, crests and slopes to the pole bright. The poles stay clean.
      const fine = fineAt(x, y, z);
      if (!icy) {
        // Rock has no frost to lose: there it is only a mantle, thinner by degrees.
        const much = smoothstep(-0.15, 0.95, ahead - 0.3 * z * z + 0.3 * broad) * (1 - 0.6 * fresh);
        layOver(out, UNIT['dark-dust'], 0.3 + 0.3 * fine + 0.3 * broad, 0.8 * much);
        return;
      }
      const lies =
        ahead -
        reach -
        0.75 * z * z +
        0.5 * broad +
        0.42 * fine -
        0.16 * crest -
        0.2 * lean -
        0.5 * fresh;
      layOver(
        out,
        UNIT['dark-dust'],
        0.62 + 0.5 * fine + 0.4 * broad,
        smoothstep(-0.09, 0.09, lies),
      );
    }
  };
}
