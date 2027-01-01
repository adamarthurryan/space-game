/**
 * Stage 6's belts (S16b-16 to S16b-19 in planning/sprint-16b.md): each belt's whole population,
 * beyond its 10 to 60 named bodies. It runs last but the deposits, after a red giant has widened
 * the orbits and swallowed what it reaches, and changes nothing but `BeltFacts.population`.
 *
 * **Sizes.** The number of bodies larger than R, N(>R), is a power law anchored on the belt's
 * largest named body, which is its largest body: N(>R) = (R_largest/R)^q. All slopes here are
 * cumulative and all sizes radii; the literature's counts are by diameter, and its differential
 * slopes are 1 more.
 *
 * - **Asteroid belts** have one slope, `ASTEROID_SLOPE`, as an average over the main belt's waves.
 *   From Ceres, the main belt's counts give 2.0 at 100 and 10 km and about 2.2 at 1 km.
 * - **Kuiper belts** break (S16b-39): steep above `KUIPER_BREAK` and shallow below it (Fraser et
 *   al. 2014, ApJ 782, 100, arXiv:1401.2157; Morbidelli et al. 2021, arXiv:2012.03823). The number
 *   at the break is drawn, near the Sun's, and the steep slope is the one that joins it to the
 *   largest body: 3.6 for Pluto, and for smaller largest bodies near Fraser et al.'s 4.3 (hot) and
 *   7.2 (cold population, whose largest is about 200 km), which also caps it.
 */

import { next, range, type Rng } from '../../../foundation/math/rng';
import type { BeltClass, BeltKind } from '../../../model/system/body';
import { lateOrbitScale } from '../lateStar';
import { equilibriumTemperatureAt, KG_PER_EARTH_MASS, smallRadiusKm, totalMass } from '../physical';
import { purposeRng } from '../seed';
import { IMPLANTED_CHANCE, IMPLANTED_FROM, INNER_ORIGIN_SHARE } from '../smallBodies';
import type { BeltFacts, IceLines, StarFacts } from '../../../model/system/record';
import type { WorkingSystem } from '../types';
import { BROKEN_CORE_CHANCE, ICE_LOSS_TEMPERATURE } from './smallBodies';

/** An asteroid belt's cumulative slope, uniform. */
export const ASTEROID_SLOPE = [2, 2.5] as const;
/** km: the radius at which a Kuiper belt's slope breaks (Fraser et al. 2014: 55 to 70 km). */
export const KUIPER_BREAK = 50;
/**
 * Bodies over `KUIPER_BREAK` in a Kuiper belt, log-uniform. The Sun's has about 10⁵: 75 000
 * (Morbidelli et al. 2021) to 130 000 (Petit et al. 2011) in the classical belt alone.
 */
export const KUIPER_BREAK_COUNT = [1e4, 1e6] as const;
/** The steepest slope above the break: the cold population's (Fraser et al. 2014, q − 1). */
export const KUIPER_MAX_SLOPE = 7.2;
/** The slope below the break, uniform (Fraser et al. 2014: 1.9 ± 0.3; Morbidelli et al. 2021: 2.1). */
export const KUIPER_SMALL_SLOPE = [1.8, 2.2] as const;
/** km: the mass counts bodies down to this radius. Smaller ones add little at these slopes. */
export const BELT_MIN_RADIUS = 0.1;
/**
 * g/cm³, the unnamed bodies' by kind: S, C and M types (Carry 2012, as in DeMeo & Carry 2013,
 * table 2); icy, about that of small trans-Neptunian objects.
 */
export const BELT_DENSITY: Readonly<Record<BeltClass, number>> = {
  stony: 2.7,
  carbonaceous: 1.3,
  metal: 3.5,
  icy: 1,
};

/** What a belt is, without its place. */
export type BeltPopulation = NonNullable<BeltFacts['population']>;

/**
 * What kind of belt it is: a Kuiper belt lies beyond the last planet with more of it beyond the water
 * line than inside. Round a compact system the belt past the last planet is often of rock, an asteroid
 * belt like one between planets (step 16b of sprint 16c). Its edges and the line are where it formed.
 */
export const beltKind = (
  { group, inner, outer }: Pick<BeltFacts, 'group' | 'inner' | 'outer'>,
  waterLine: number,
): BeltKind => (group === 'outer-belt' && (inner + outer) / 2 >= waterLine ? 'kuiper' : 'asteroid');
/** Mostly ice today: a belt a red giant has dried isn't. */
export const isIcyBelt = ({ population }: Pick<BeltFacts, 'population'>): boolean =>
  (population?.composition.icy ?? 0) >= 0.5;
/** The id of the belt on the system, and of its stream. */
export const beltId = (group: BeltFacts['group']): string =>
  group === 'inner-belt' ? 'gen-belt-inner' : 'gen-belt-outer';

// ---- Sizes --------------------------------------------------------------------------------------

/** The draws for one belt, all made whatever its kind. */
export interface BeltDraws {
  asteroidSlope: number;
  kuiperSmallSlope: number;
  kuiperBreakCount: number;
}

export function drawBelt(rng: Rng): BeltDraws {
  const [few, many] = KUIPER_BREAK_COUNT;
  return {
    asteroidSlope: range(rng, ...ASTEROID_SLOPE),
    kuiperSmallSlope: range(rng, ...KUIPER_SMALL_SLOPE),
    kuiperBreakCount: few * (many / few) ** next(rng),
  };
}

/** A piece of the size law, for radii from the next piece's `from` up to its own. */
export interface Piece {
  /** km. */
  from: number;
  /** N(>from). */
  count: number;
  slope: number;
}

/** The size law of a belt whose largest body has this radius, largest sizes first. */
function sizeLaw(kind: BeltKind, largest: number, d: BeltDraws): Piece[] {
  if (kind === 'asteroid') return [{ from: largest, count: 1, slope: d.asteroidSlope }];
  const small = { slope: d.kuiperSmallSlope };
  if (largest <= KUIPER_BREAK) return [{ from: largest, count: 1, ...small }];
  const ratio = largest / KUIPER_BREAK;
  const slope = Math.min(KUIPER_MAX_SLOPE, Math.log(d.kuiperBreakCount) / Math.log(ratio));
  return [
    { from: largest, count: 1, slope },
    { from: KUIPER_BREAK, count: ratio ** slope, ...small },
  ];
}

/** N(>R): 0 from the largest body's radius up. */
export function countOver(law: readonly Piece[], radius: number): number {
  const piece = law.filter((p) => radius < p.from).at(-1);
  return piece ? piece.count * (piece.from / radius) ** piece.slope : 0;
}

/** The radius of the body with this many larger or equal to it. */
export function radiusOfRank(law: readonly Piece[], rank: number): number {
  const piece = law.filter((p) => p.count <= rank).at(-1)!;
  return piece.from * (piece.count / rank) ** (1 / piece.slope);
}

/** km³. */
export const sphere = (radius: number) => (4 / 3) * Math.PI * radius ** 3;

/** km³: the volume of the law's bodies from `BELT_MIN_RADIUS` to `to`. */
export function volumeUnder(law: readonly Piece[], to: number): number {
  let volume = 0;
  law.forEach((p, k) => {
    const hi = Math.min(p.from, to);
    const lo = Math.max(law[k + 1]?.from ?? 0, BELT_MIN_RADIUS);
    if (hi <= lo) return;
    // ∫ R³ dN = q N₀ R₀^q ∫ R^(2−q) dR.
    const power = 3 - p.slope;
    const integral =
      Math.abs(power) < 1e-9 ? Math.log(hi / lo) : (hi ** power - lo ** power) / power;
    volume += sphere(1) * p.slope * p.count * p.from ** p.slope * integral;
  });
  return volume;
}

/** A named body of a belt: radius in km, mass in kg, and its orbit's shape. */
export interface NamedBody {
  radius: number;
  mass: number;
  e: number;
  i: number;
}

const rms = (values: readonly number[]) =>
  Math.sqrt(values.reduce((sum, x) => sum + x * x, 0) / values.length);

/**
 * A belt's whole population from its named bodies, its mix of kinds and its draws (S16b-17,
 * S16b-19). Undefined without named bodies: there is no belt then. Pure.
 *
 * - **Counts** are the law's, never fewer than the named bodies above each size.
 * - **Mass** counts every body once (S16b-40). The largest body is the law's first, so the others
 *   start halfway to the second (rank 1.5, the midpoint rule for a sum over ranks); the other named
 *   bodies are among them, so their volume comes off before their own masses are added. Where they
 *   are more than the law has room for, what is left unnamed is what is smaller than all of them.
 */
export function beltPopulation(
  kind: BeltKind,
  named: readonly NamedBody[],
  composition: Readonly<Record<BeltClass, number>>,
  draws: BeltDraws,
): BeltPopulation | undefined {
  if (named.length === 0) return undefined;
  const radii = named.map((b) => b.radius).sort((p, q) => q - p);
  const largest = radii[0]!;
  const law = sizeLaw(kind, largest, draws);
  const over = (radius: number) =>
    Math.max(Math.floor(countOver(law, radius)), radii.filter((r) => r > radius).length);

  const afterLargest = radiusOfRank(law, 1.5);
  const afterSmallest = radiusOfRank(law, Math.max(1, countOver(law, radii.at(-1)!)) + 0.5);
  const others = radii.slice(1).reduce((sum, r) => sum + sphere(r), 0);
  const unnamed = Math.max(
    volumeUnder(law, afterLargest) - others,
    volumeUnder(law, afterSmallest),
  );
  let density = 0;
  for (const [cls, share] of Object.entries(composition)) {
    density += share * BELT_DENSITY[cls as BeltClass];
  }
  return {
    kind,
    eccentricity: rms(named.map((b) => b.e)),
    inclination: rms(named.map((b) => b.i)),
    // 1 g/cm³ is 10¹² kg/km³.
    mass: named.reduce((sum, b) => sum + b.mass, 0) + unnamed * density * 1e12,
    counts: { over1km: over(1), over10km: over(10), over100km: over(100) },
    largestRadius: largest,
    composition: { ...composition },
  };
}

// ---- The mix of kinds ---------------------------------------------------------------------------

/** Where a belt lies, as it formed, and what decides what its bodies are made of. */
export interface BeltPlace {
  kind: BeltKind;
  /** AU: its edges before a red giant's orbits widened. */
  inner: number;
  outer: number;
  iceLines: Pick<IceLines, 'water' | 'carbonDioxide'>;
  /** Whether a grand tack implanted bodies in it (S14-20); inner belts only. */
  implanted?: boolean;
  /** AU, as `inner`: icy bodies closer than this have lost their ices to a red giant (S16b-14). */
  dryInside?: number;
}

/**
 * The share of each kind by number (S16b-18), adding up to 1, by where the bodies formed, as the
 * named bodies' make-up (S14-20), over the whole belt rather than its few named bodies.
 *
 * - Metal: broken cores among the bodies scattered out of the dry inner disk.
 * - The rest, bodies' distances being uniform between the edges: in an asteroid belt stony inside
 *   the water line, carbonaceous beyond it and icy beyond the carbon dioxide line; in a Kuiper
 *   belt icy anywhere beyond the water line. After a grand tack only `IMPLANTED_CHANCE` of an inner
 *   belt came from beyond the water line, and the rest is stony.
 * - Icy bodies a red giant dried out count as carbonaceous.
 */
export function beltMix(place: BeltPlace): Record<BeltClass, number> {
  const { kind, inner, outer, iceLines, implanted, dryInside = 0 } = place;
  /** The share of the belt beyond a distance. */
  const beyond = (a: number) => Math.min(1, Math.max(0, (outer - a) / (outer - inner)));
  const { water, carbonDioxide } = iceLines;
  const iceLine = kind === 'kuiper' ? water : carbonDioxide;
  let wet = beyond(water);
  let icy = beyond(Math.max(iceLine, dryInside));
  if (implanted) {
    const [from, to] = IMPLANTED_FROM;
    const outside = Math.log((to * water) / iceLine) / Math.log(to / from);
    wet = IMPLANTED_CHANCE;
    icy = IMPLANTED_CHANCE * Math.min(1, Math.max(0, outside)) * beyond(dryInside);
  }
  const metal = INNER_ORIGIN_SHARE * BROKEN_CORE_CHANCE;
  const rest = 1 - metal;
  return {
    stony: rest * (1 - wet),
    carbonaceous: rest * (wet - icy),
    metal,
    icy: rest * icy,
  };
}

/** AU: where an equilibrium temperature falls to `ICE_LOSS_TEMPERATURE` round a star, L☉. */
export function dryLine(luminosity: number): number {
  return Math.sqrt(luminosity) * (equilibriumTemperatureAt(1) / ICE_LOSS_TEMPERATURE) ** 2;
}

// ---- The step -----------------------------------------------------------------------------------

/** One of a system's belts where it formed: before a red giant's orbits widened. */
function formedBelt(belt: BeltFacts, star: StarFacts): BeltFacts {
  const scale = lateOrbitScale(star);
  return { ...belt, inner: belt.inner / scale, outer: belt.outer / scale };
}

/** The mix of a belt, given where it formed (`formedBelt`). */
function mixOf(
  belt: BeltFacts,
  kind: BeltKind,
  ws: WorkingSystem,
  star: StarFacts,
): Record<BeltClass, number> {
  const scale = lateOrbitScale(star);
  return beltMix({
    kind,
    inner: belt.inner,
    outer: belt.outer,
    iceLines: ws.disk!.iceLines,
    implanted: ws.migration === 'grand-tack' && belt.group === 'inner-belt',
    ...(star.late ? { dryInside: dryLine(star.late.luminosity) / scale } : {}),
  });
}

/**
 * Gives each belt its population (S16b-16), from `purposeRng(stage, 'gen-belt-…', 'population')`
 * only, and changes nothing else. A belt with no named bodies left gets none.
 */
export function beltStep(ws: WorkingSystem, stage: Rng): WorkingSystem {
  const { star, disk } = ws;
  if (!star || !disk || ws.belts.length === 0) return ws;
  const belts = ws.belts.map((belt) => {
    const named = ws.smallBodies
      .filter((b) => b.group === belt.group)
      .map((b) => ({
        radius: smallRadiusKm(b.mass),
        mass: totalMass(b.mass) * KG_PER_EARTH_MASS,
        e: b.e,
        i: b.i,
      }));
    const draws = drawBelt(purposeRng(stage, beltId(belt.group), 'population'));
    const formed = formedBelt(belt, star);
    const kind = beltKind(formed, disk.iceLines.water);
    const population = beltPopulation(kind, named, mixOf(formed, kind, ws, star), draws);
    return population ? { ...belt, population } : belt;
  });
  return { ...ws, belts };
}
