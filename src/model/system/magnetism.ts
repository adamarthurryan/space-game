/**
 * Where a generated world's magnetic axis points (S16e-8 in planning/sprint-16e.md): drawn from its
 * surface's seed, on a stream of its own, so that the generator (`WorldFacts.field`) and the aurorae on
 * the map (`model/surface/aurora.ts`) have the same poles.
 */

import { createRng, fork, normal, range, type Rng } from '../../foundation/math/rng';
import { DEG, G, TWO_PI } from '../../foundation/math/units';
import type { Body, WorldFacts } from './body';

const JUPITER_MASS = 1.898e27;
/** Of Jupiter's mass: the lightest giant whose hydrogen turns to metal (Reiners & Christensen 2010, Astron. Astrophys. 522, A13, eq. 2). */
export const METAL_MASS = 0.17;
const EARTH_DAY = 23.93 * 3600;
/** Days of the Earth's: turning slower than this, a rocky world's field is tangled. */
const SLOW = 3;

/** A hydrogen envelope, with no ground known under it. */
export const hasEnvelope = (world: Pick<WorldFacts, 'surface'>): boolean =>
  world.surface === 'gaseous' || world.surface === 'hycean';

/** Whether a world's field lies at any slant, as Uranus's and Neptune's do: an envelope too light for metal hydrogen, or a slow world. */
export function isSlanted(
  body: Pick<Body, 'mu' | 'rotation'>,
  world: Pick<WorldFacts, 'surface'>,
): boolean {
  if (hasEnvelope(world)) return body.mu / G < METAL_MASS * JUPITER_MASS;
  return Math.abs(body.rotation?.wRate ?? 0) < TWO_PI / EARTH_DAY / SLOW;
}

/** A magnetic pole, in the body's own frame: rad off the spin axis, towards this east longitude. */
export interface MagneticAxis {
  tilt: number;
  longitude: number;
}

/**
 * The axis of a world with this surface seed. Rocky dynamos and gas giants lie near their spin axes
 * (the Earth's 9°, Jupiter's 10°, Saturn's none); `slanted` ones 20° to 65° off (Uranus's 59°,
 * Neptune's 47°). Two slow worlds we know don't follow that: Mercury's lies within 1° of its axis and
 * Ganymede's some 4°. `rng`, if given, is left where the aurorae draw the dipole's place from.
 */
export function magneticAxis(
  seed: number,
  slanted: boolean,
  rng: Rng = magneticStream(seed),
): MagneticAxis {
  const tilt = slanted ? range(rng, 20, 65) : Math.min(Math.abs(normal(rng, 0, 9)), 30);
  return { tilt: tilt * DEG, longitude: range(rng, -Math.PI, Math.PI) };
}

/** The stream a world's dipole is drawn from. */
export const magneticStream = (seed: number): Rng => fork(createRng(seed), 'magnetic-poles');
