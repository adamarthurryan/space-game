/**
 * Shadows of balls in the light of a ball (sprint 16e's step 14e): how much of a star others hide, and where their shadows fall. Pure geometry, in any one unit of
 * length. Air bends and reddens light into a shadow (a lunar eclipse's red) and makes the Earth's some 2% wider; that is left out, as is that a star is darker
 * towards its edge.
 *
 * `hiddenShare` and `hiddenFrom` have twins in GLSL (`app/render/shadows.ts`): change both together.
 */

import { addScaled, dot, norm, scale, sub, type Vec3 } from './vec3';

export interface Ball {
  r: Vec3;
  radius: number;
}

/** From so many times the star's width on, what hides it has an edge so nearly straight that its part is added up as a series: a shader's numbers would run out. */
const WIDE = 4;

/**
 * The share of a disc that another in front of it covers: two circles' common area, over the first's. `own`, `other` and `apart` are the two radii and how far their
 * middles are from each other, all in one unit (angles, for what is in the sky).
 */
export function hiddenShare(own: number, other: number, apart: number): number {
  const q = other / own;
  const d = apart / own;
  if (d >= 1 + q) return 0;
  if (d <= Math.abs(q - 1)) return Math.min(1, q * q);
  // Both cross at one chord, this far from the first's middle; the common area is the two parts that it cuts off.
  const x = Math.min(1, Math.max(-1, ((d - q) * (d + q) + 1) / (2 * d)));
  const half = Math.sqrt(1 - x * x);
  const mine = Math.acos(x) - x * half;
  let its: number;
  if (q > WIDE) {
    const s = half / q;
    its = q * q * s ** 3 * (2 / 3 + s * s * (1 / 5 + (s * s * 3) / 28));
  } else {
    const y = Math.min(1, Math.max(-1, (d - x) / q));
    its = q * q * (Math.acos(y) - y * Math.sqrt(1 - y * y));
  }
  return Math.min(1, (mine + its) / Math.PI);
}

/** The share of a star that a ball hides from a place. */
export function hiddenFrom(at: Vec3, star: Ball, other: Ball): number {
  const toStar = sub(star.r, at);
  const to = sub(other.r, at);
  const [far, near] = [norm(toStar), norm(to)];
  // Itself or behind it: it hides nothing.
  if (near >= far - star.radius) return 0;
  const between = norm(sub(scale(toStar, 1 / far), scale(to, 1 / near)));
  return hiddenShare(
    Math.asin(Math.min(1, star.radius / far)),
    Math.asin(Math.min(1, other.radius / near)),
    2 * Math.asin(Math.min(1, between / 2)),
  );
}

/** A ball's shadow where it passes a place. */
export interface Shadow {
  /** How far behind the ball, along the shadow's middle line; under 0, the place is on the star's side. */
  beyond: number;
  /** From the place to that line, square to it. */
  aside: Vec3;
  /** Its radius there where all the star is hidden; under 0 past its tip, where a ring of the star is left (an annular eclipse). */
  umbra: number;
  /** …and where any of it is. */
  penumbra: number;
}

export function shadowAt(star: Ball, { r, radius }: Ball, at: Vec3): Shadow {
  const way = sub(r, star.r);
  const far = norm(way);
  const from = sub(at, r);
  const beyond = dot(from, way) / far;
  return {
    beyond,
    aside: addScaled(scale(from, -1), way, beyond / far),
    umbra: radius - (beyond * (star.radius - radius)) / far,
    penumbra: radius + (beyond * (star.radius + radius)) / far,
  };
}

/** Whether a ball's shadow falls on any of another, with what is round that to `target.radius`, while the middles go straight from `aside` to `then`. */
export function fallsOn(
  { beyond, aside, penumbra }: Shadow,
  reach: number,
  then: Shadow | null = null,
): boolean {
  if (Math.max(beyond, then?.beyond ?? beyond) <= 0) return false;
  let nearest = aside;
  if (then) {
    const way = sub(then.aside, aside);
    const long = dot(way, way);
    const along = long > 0 ? Math.min(1, Math.max(0, -dot(aside, way) / long)) : 0;
    nearest = addScaled(aside, way, along);
  }
  return norm(nearest) < Math.max(penumbra, then?.penumbra ?? 0) + reach;
}

/** The most of the star that a ball hides from anywhere at this distance behind it. */
export function mostHidden(star: Ball, other: Ball, beyond: number): number {
  if (beyond <= 0) return 0;
  const far = norm(sub(other.r, star.r)) + beyond;
  return Math.min(1, ((other.radius * far) / (beyond * star.radius)) ** 2);
}

/** Seven places on a disc whose mean is the disc's for anything up to the fifth power: the middle, for a quarter, and six round it. */
const RING = Math.sqrt(2 / 3);

/**
 * The share of its star's light that another ball takes from all of a ball: the mean over its disc, as the star has it. Of the two that smooth a shadow's edge, the
 * ball's own size and the star's, the larger is reckoned exactly and the other by seven places: within 0.04.
 */
export function hiddenOver(star: Ball, other: Ball, ball: Ball): number {
  const { beyond, aside } = shadowAt(star, other, ball.r);
  if (beyond <= 0) return 0;
  const far = norm(sub(other.r, star.r));
  // What one place on the star casts, and how far those of all of it are spread.
  const cast = other.radius * (1 + beyond / far);
  const spread = (star.radius * beyond) / far;
  const [wide, small] = [Math.max(spread, ball.radius), Math.min(spread, ball.radius)];
  const off = norm(aside);
  if (off >= cast + wide + small) return 0;
  let sum = hiddenShare(wide, cast, off) / 4;
  for (let k = 0; k < 6; k++) {
    const turn = (Math.PI * k) / 3;
    const way = Math.hypot(off + small * RING * Math.cos(turn), small * RING * Math.sin(turn));
    sum += hiddenShare(wide, cast, way) / 8;
  }
  return sum;
}
