/**
 * Dark sides of locked moons (sprint 16d's step 8). Dust from moons farther out spirals in and falls on the side that
 * leads (`dark-leading`), as on Iapetus; a planet's magnetic field turns faster than its moons go round, and its
 * trapped ions strike the side that trails (`dark-trailing`), as on Europa, Dione and Rhea.
 */

import { createRng, fork, range } from '../../foundation/math/rng';
import type { SurfaceInput } from './input';
import { dirtOf } from './kinds/ice';
import { layOver, type Place } from './kinds/ground';
import { createNoise, octavesFor, octavesOf } from './noise';
import { smoothstep } from './sphere';
import { UNIT } from './units';

/**
 * How far dust on a moon's leading side has run away into a black face, 0 to 1: Iapetus is the one known. Dust alone is a
 * thin veil; what makes it black is that the darkened ground grows warm and loses its frost for good (Spencer & Denk
 * 2010, Science 327, 432). They say why only there: Iapetus turns slowly, so its days are long and hot; and its weak
 * gravity lets the vapour fly to the far side, where on large moons as Callisto it settles near by, and only sorts itself
 * into bright crests and dark hollows (`ICE_MOVES` in kinds/ice.ts).
 *
 * The flight is the length of a hop of water vapour at 130 K, v² / g with v² of 1.8 × 10⁵ m²/s², beside the radius: 1.1
 * on Iapetus, 0.06 on Callisto. A day of 79 days against 4.5 on Rhea and Titania's 9 is the other half. Where each
 * begins to count is a judgement.
 */
export function runawayOf({
  gravity,
  radius,
  dayHours,
}: Pick<SurfaceInput, 'gravity' | 'radius' | 'dayHours'>): number {
  const flight = 180 / gravity / radius;
  return (
    smoothstep(0.15, 0.7, flight) * smoothstep(Math.log(150), Math.log(1200), Math.log(dayHours))
  );
}

/**
 * How much of clean ice a veil of dust alone hides, and `veilOn` of ice with this much dirt in it already. A little fine
 * dark dust darkens bright ice out of all proportion, since light meets many grains before it leaves (Clark 1983,
 * J. Geophys. Res. 88, 10635); on ice already dark there is little left to hide.
 *
 * Worked out, not judged by eye: a few decimeters of dust gather on the leading side (Tamayo et al. 2011,
 * arXiv:1106.1893, after Ostro et al. 2006, for Iapetus: the one place it is known), and small impacts stir it into a
 * metre or two of ice, so it is about a fifth of the ground. With grains of one size that send on 0.99 of light in ice and 0.3
 * in dust, such a mixture is as bright as ice with half of it covered.
 */
const VEIL = 0.5;
export const veilOn = (dirt: number): number => VEIL * (1 - 0.7 * smoothstep(0.3, 0.8, dirt));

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
  const runaway = icy ? runawayOf(input) : 0;
  const thin = icy ? veilOn(dirtOf(input)) : 0;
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
      // A veil by degrees, less to see where the ice is dark already, and none where a crater has dug since.
      const veil =
        thin *
        smoothstep(-0.15, 0.95, ahead - 0.3 * z * z + 0.3 * broad) *
        (1 - 0.9 * fresh) *
        (1 - runaway);
      if (runaway === 0) {
        layOver(
          out,
          UNIT['dark-dust'],
          Math.max(0.2, 0.9 * out.mix) + 0.3 * fine + 0.3 * broad,
          veil,
        );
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
        Math.max(veil, runaway * smoothstep(-0.09, 0.09, lies)),
      );
    }
  };
}
