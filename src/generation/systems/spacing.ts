/**
 * The spacing rule (S13-16): neighbouring planets must be at least 12 mutual Hill radii apart.
 * Known systems average about 22; closer than about 8 to 12 they tend not to last. And their whole
 * orbits (step 7b of sprint 15): the outer's periapsis at least 8 beyond the inner's apoapsis. Stage 3
 * leaves light planets more room, as many of them together need it (`crowdedSeparation`, step 16d of
 * sprint 16c).
 *
 * Used by stage 3 to place cores, by stage 4 to find pairs that ended up too close (S13-20), and
 * by the tests. Distances in AU, planet masses in Earth masses, the star's in solar masses.
 */

/** Earth masses in one solar mass. */
export const EARTH_MASSES_PER_SUN = 332_946;

/** The least separation between neighbours, in mutual Hill radii (S13-16). */
export const MIN_HILL_SEPARATION = 12;

/**
 * How far apart many planets on round, flat orbits must be, in mutual Hill radii, for half of such systems
 * to last (step 16d of sprint 16c): 0.7 log₁₀ τ + 2.87, for τ orbits of the inner planet (Pu & Wu 2015,
 * ApJ 807, 44, arXiv:1502.05449, eq. 12, from systems of seven planets; Chambers, Wetherill & Boss 1996 and
 * Smith & Lissauer 2009 find the same slow rise). 8.5 to 9 for the outer planets of a star like the
 * Sun, 10 to 11 close in.
 */
export function lastingSeparation(a: number, starMass: number, years: number): number {
  const orbits = (years * Math.sqrt(starMass)) / a ** 1.5;
  return 0.7 * Math.log10(Math.max(1, orbits)) + 2.87;
}
/**
 * …and more where orbits aren't round and flat, by this many Hill radii for each unit of the Rayleigh scales of
 * their e and i (rad) over the Hill eccentricity, R_H / a (the same, eqs. 14 and 15). So planets of a few Earth
 * masses need the most room for the same e, and giants no more than `MIN_HILL_SEPARATION`.
 */
const ROOM_PER_E = 2.5;
const ROOM_PER_I = 0.6;

/**
 * The least separation, mutual Hill radii, of two neighbours among many whose e and i are drawn at the
 * scales `e` and `i`: Pu & Wu's, for `years`, and never under `MIN_HILL_SEPARATION`. They ask it of the
 * mean gap; here every gap must have it.
 */
export function crowdedSeparation(
  inner: SpacedBody,
  mass: number,
  starMass: number,
  { e, i, years }: { e: number; i: number; years: number },
): number {
  const hillE = Math.cbrt((inner.mass + mass) / (3 * starMass * EARTH_MASSES_PER_SUN));
  const room = (ROOM_PER_E * e + ROOM_PER_I * i) / hillE;
  return Math.max(MIN_HILL_SEPARATION, lastingSeparation(inner.a, starMass, years) + room);
}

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
