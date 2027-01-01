/**
 * The eye's own glare: light that the cornea, the lens and the back of the eye scatter (sprint 16e's step 12). It is always there, in proportion,
 * and comes on top of the telescope's halo. It is fixed in angle at the eye, so the eyepiece's magnification sets how large it is
 * beside a world: in the picture, which always looks `APPARENT_FIELD` high, it never changes.
 *
 * By the total glare function of the CIE's standard observer (Vos and van den Berg 1999, CIE 135/1), as printed by McCann and Vonikakis 2018 (eq.
 * 2): cd/m² at an angle from a source, for each lux that it sends to the eye, which is the share of its light in a steradian. They print the first
 * shoulder as 0.046°, which would scatter 36 times the light there is. With 0.0046° it comes to 1.03 over the half sphere, as it should to 1, and so it is
 * here (`sensing.test.ts`).
 */

import { APPARENT_FIELD } from './framing';
import { HALO_LEVELS, levelOf, levelWidth, type Levels } from './halo';
import { SENSOR_GRID } from './optics';

const DEG = Math.PI / 180;
/** Whose eye: a choice. Glare grows with age, twice as strong at 70 as in youth, and in light eyes. */
const AGE = 35;
/** Brown eyes; 0 is for the darkest and 1.2 for blue. */
const PIGMENT = 0.5;
const YOUNG = 1 - 0.08 * (AGE / 70) ** 4;
const OLD = 1 + 1.6 * (AGE / 70) ** 4;

/** Its parts, each peak × (1 + (θ / shoulder)²)^(−slope / 2): in a steradian, and in degrees. */
const PARTS: readonly (readonly [peak: number, shoulder: number, slope: number])[] = [
  [9.2e6 * YOUNG, 0.0046, 3],
  [1.5e5 * YOUNG, 0.045, 3],
  [400 * OLD, 0.1, 2],
  [1300 * OLD * PIGMENT, 0.1, 3],
  [0.8 * OLD * PIGMENT, 0.1, 1],
];
/** …and what is alike everywhere. Its one other term, 3 × 10⁻⁸ θ², is under 2% at any angle in the picture, and left out. */
const EVERYWHERE = 2.5e-3 * PIGMENT;

/** The share of a point's light that the eye has in a steradian, at an angle from it, rad. */
export const glareAt = (angle: number): number =>
  PARTS.reduce(
    (sum, [peak, shoulder, slope]) =>
      sum + peak * (1 + (angle / DEG / shoulder) ** 2) ** (-slope / 2),
    EVERYWHERE,
  );

/** rad: what a pixel of the picture covers as it looks in the eyepiece: 2.9′. */
export const EYE_PIXEL = APPARENT_FIELD / SENSOR_GRID;

/**
 * How it is drawn, as a halo is (`haloLevels`). Glare is what is over 0.1° away, where the CIE's equations for it begin, so the bell curves narrower
 * than that stay with the middle: three quarters of the light, which is how sharp an eye is, and whoever looks at the screen has one too.
 */
export const EYE_GLARE: Levels = (() => {
  const at = (level: number) =>
    PARTS.reduce(
      (sum, [peak, shoulder, slope]) =>
        sum + levelOf(peak * EYE_PIXEL ** 2, (shoulder * DEG) / EYE_PIXEL, slope, level),
      0,
    );
  let core = 0;
  for (let level = 0; level > -40; level--) core += at(level);
  const levels = Array.from({ length: HALO_LEVELS }, (_, k) => (k === 0 ? 0 : at(k)));
  // The widest is flat over the picture, so it stands for all that is wider, by how bright they are.
  const last = HALO_LEVELS - 1;
  for (let over = 1; over <= 40; over++) levels[last]! += at(last + over) / 4 ** over;
  levels[last]! += EVERYWHERE * EYE_PIXEL ** 2 * 2 * Math.PI * levelWidth(last) ** 2;
  return { core, levels };
})();
