/**
 * The spacing rule (S13-16): neighbouring planets must be at least 12 mutual Hill radii apart.
 * Known systems average about 22; closer than about 8 to 12 they tend not to last. And their whole
 * orbits (step 7b of sprint 15): the outer's periapsis at least 8 beyond the inner's apoapsis.
 *
 * Used by stage 3 to place cores, by stage 4 to find pairs that ended up too close (S13-20), and
 * by the tests. Distances in AU, planet masses in Earth masses, the star's in solar masses.
 */

/** Earth masses in one solar mass. */
export const EARTH_MASSES_PER_SUN = 332_946;

/** The least separation between neighbours, in mutual Hill radii (S13-16). */
export const MIN_HILL_SEPARATION = 12;

/** A body as the rule sees it: where it is and how heavy. */
export interface SpacedBody {
  /** AU. */
  a: number;
  /** Earth masses. */
  mass: number;
}

/**
 * The mutual Hill radius of two planets, AU: ((m1 + m2) / 3M*)^⅓ × (a1 + a2) / 2.
 * `m1`, `m2` in Earth masses, `starMass` in solar masses.
 */
export function mutualHillRadius(
  a1: number,
  m1: number,
  a2: number,
  m2: number,
  starMass: number,
): number {
  const q = (m1 + m2) / (3 * starMass * EARTH_MASSES_PER_SUN);
  return Math.cbrt(q) * 0.5 * (a1 + a2);
}

/** How many mutual Hill radii apart two bodies are. */
export function hillSeparation(p: SpacedBody, q: SpacedBody, starMass: number): number {
  return Math.abs(q.a - p.a) / mutualHillRadius(p.a, p.mass, q.a, q.mass, starMass);
}

/** Whether two bodies satisfy the spacing rule. */
export function spacedEnough(
  p: SpacedBody,
  q: SpacedBody,
  starMass: number,
  minSeparation = MIN_HILL_SEPARATION,
): boolean {
  return hillSeparation(p, q, starMass) >= minSeparation;
}

/**
 * The nearest distance outside `inner` at which a body of `mass` keeps `minSeparation` mutual
 * Hill radii from it, AU. Infinite if no distance will do (two very heavy planets round a light
 * star). Solves a2 − a1 = K (a1 + a2) / 2 with K = n ((m1 + m2) / 3M*)^⅓.
 */
export function minOuterDistance(
  inner: SpacedBody,
  mass: number,
  starMass: number,
  minSeparation = MIN_HILL_SEPARATION,
): number {
  const k = minSeparation * Math.cbrt((inner.mass + mass) / (3 * starMass * EARTH_MASSES_PER_SUN));
  if (k >= 2) return Infinity;
  return (inner.a * (1 + k / 2)) / (1 - k / 2);
}

/** A pair of neighbours closer than the rule allows: indices into the list sorted by distance. */
export interface SpacingViolation {
  inner: number;
  outer: number;
  separation: number;
}

/**
 * The neighbouring pairs that break the rule, inner first, with indices into `bodies` as given.
 * Empty when the system is well spaced. `bodies` need not be sorted.
 */
export function spacingViolations(
  bodies: readonly SpacedBody[],
  starMass: number,
  minSeparation = MIN_HILL_SEPARATION,
): SpacingViolation[] {
  const order = bodies.map((_, k) => k).sort((x, y) => bodies[x]!.a - bodies[y]!.a);
  const out: SpacingViolation[] = [];
  for (let k = 1; k < order.length; k++) {
    const inner = order[k - 1]!;
    const outer = order[k]!;
    const separation = hillSeparation(bodies[inner]!, bodies[outer]!, starMass);
    if (separation < minSeparation) out.push({ inner, outer, separation });
  }
  return out;
}

/**
 * The least gap between neighbours' whole orbits, the outer's periapsis beyond the inner's apoapsis,
 * in mutual Hill radii (step 7b of sprint 15): orbits that came closer would be in an actively
 * unstable configuration, which a generated system shouldn't be caught in.
 */
export const MIN_ORBIT_GAP_HILL = 8;

/** A body with its eccentricity, for the gap between whole orbits. */
export interface EccentricBody extends SpacedBody {
  e: number;
}

/** How many mutual Hill radii the outer body's periapsis lies beyond the inner's apoapsis. */
export function orbitGap(inner: EccentricBody, outer: EccentricBody, starMass: number): number {
  const gap = outer.a * (1 - outer.e) - inner.a * (1 + inner.e);
  return gap / mutualHillRadius(inner.a, inner.mass, outer.a, outer.mass, starMass);
}

/**
 * The factor, at most 1, by which both eccentricities of a neighbouring pair are scaled so that
 * their orbits keep `minGap` mutual Hill radii apart: 1 if they already do, 0 if even round orbits
 * would not.
 */
export function eccentricityDamping(
  inner: EccentricBody,
  outer: EccentricBody,
  starMass: number,
  minGap = MIN_ORBIT_GAP_HILL,
): number {
  if (orbitGap(inner, outer, starMass) >= minGap) return 1;
  const need = minGap * mutualHillRadius(inner.a, inner.mass, outer.a, outer.mass, starMass);
  return Math.max(0, (outer.a - inner.a - need) / (outer.a * outer.e + inner.a * inner.e));
}
