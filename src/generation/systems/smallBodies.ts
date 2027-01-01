/**
 * Belts and comets (S14-15 to S14-20), the last step of stage 5. Only a system's notable small
 * bodies are made: about 40, never more than 60.
 *
 * - **The inner belt** (S14-15) fills a gap between two planets: the one just inside the innermost
 *   giant beyond the water line, whose pull kept a planet from forming there, or else the widest.
 * - **The outer belt** (S14-16) lies beyond the last planet, where cores stayed too small.
 * - **Neither starts closer to the star than `beltInnerLimit`**, where a belt wears itself away.
 * - **Strays** left the inner belt for stretched orbits that cross the planets inside it. `fitStrays`
 *   (`drifters.ts`) then makes them smaller, or leaves them out, where the impact rate supports fewer.
 * - **Comets** (S14-19) are small icy bodies on very stretched orbits, from past the last planet
 *   to near the water line or inside it.
 *
 * A belt's edges bound its bodies' semi-major axes. Their orbits may dip past an edge, but not as
 * far as the next planet. What a body is made of follows from where it formed (S14-20).
 *
 * The draws for the whole system (which belts, how many bodies, how they are shared out) come from
 * one stream, and each body's from its own. Distances are in AU from the star.
 */

import { addEntries } from './history';
import { chance, next, normal, range, type Rng } from '../../foundation/math/rng';
import { AU_KM, DEG, G } from '../../foundation/math/units';
import { laplaceSoiRadius } from '../../foundation/orbital/soi';
import { MAJOR_MASS_THRESHOLD_KG, type BodyId } from '../../model/system/body';
import { stableReach } from './companion';
import { drawMakeUp } from './cores';
import { SUN_RADIUS_KM } from './disk';
import { GM_EARTH, KG_PER_EARTH_MASS, scaleMass, smallMassOf, totalMass } from './physical';
import { purposeRng } from './seed';
import { EARTH_MASSES_PER_SUN, mutualHillRadius } from './spacing';
import type {
  BeltFacts,
  DiskFacts,
  HistoryEntry,
  Ingredient,
  SmallBodyFacts,
  SmallBodyGroup,
  StarFacts,
} from '../../model/system/record';
import { STAR_ID, type WorkingBody, type WorkingSmallBody, type WorkingSystem } from './types';

// ---- Tunable draws ----------------------------------------------------------------------------

/** Belts keep this many Hill radii from the closest or farthest a neighbouring planet comes (S14-15)… */
export const BELT_CLEARANCE = 5;
/** …and their bodies' whole orbits this many. */
export const ORBIT_CLEARANCE = 2;
/** The chance of an inner belt just inside the innermost giant beyond the water line… */
export const GIANT_BELT_CHANCE = 0.8;
/** …or, with no such giant or too little room there, in the widest gap. */
export const WIDEST_GAP_CHANCE = 0.4;
/** The inner belt's outer edge is at least and at most this many times as far out as its inner. */
export const INNER_BELT_RATIO = [1.5, 2.5] as const;
/** The outer belt appears in this share of systems with room (S14-16)… */
export const OUTER_BELT_CHANCE = 0.7;
/** …and its outer edge is this many times as far out as its inner. */
export const OUTER_BELT_RATIO = [1.2, 2] as const;

/** Small bodies in a system with a belt: log-normal, within the limits (S14-17, decision 630), before `fitStrays`. */
export const SMALL_BODY_MEDIAN = 40;
const SMALL_BODY_LN_SD = 0.25;
export const SMALL_BODY_MIN = 10;
export const SMALL_BODY_MAX = 60;
/** With no belt there are at most this many, each number from the minimum as likely. */
export const BELTLESS_MAX = 15;
/** Comets' share of all of them… */
export const COMET_SHARE = [0.1, 0.25] as const;
/** …and with no belt, where the rest are strays. */
export const BELTLESS_COMET_SHARE = [0.5, 0.8] as const;
/** With both belts, the inner one's share of what isn't a comet. */
const INNER_SHARE = [0.4, 0.7] as const;
/** The part of the inner belt's share that are strays. */
export const STRAY_SHARE = 0.1;

/** km: the number larger than r falls as r^−SIZE_EXPONENT between these (S14-18). */
export const ASTEROID_RADIUS = [5, 700] as const;
export const COMET_RADIUS = [1, 20] as const;
const SIZE_EXPONENT = 0.7;
/** km: a belt body or stray this large is a dwarf planet (S14-18). */
export const DWARF_PLANET_RADIUS = 400;
/** A body above the major-body mass needs a sphere of influence this many times its radius. */
export const MIN_SOI_RADII = 2;

/** Belt bodies' e and i: Rayleigh, so on average 1.25 times these, and at most… (S14-19). */
const BELT_E_SCALE = 0.08;
export const BELT_MAX_E = 0.3;
const BELT_TILT_SCALE = 5 * DEG;
export const BELT_MAX_TILT = 30 * DEG;

/** A stray comes in as far as the planet inside the belt, or up to this many times closer: log-uniform. */
export const STRAY_DEPTH = 3;
export const STRAY_MAX_E = 0.8;
const STRAY_TILT_SCALE = 8 * DEG;
/** With no belt, strays come from a zone reaching this many times as far out as it starts. */
const STRAY_SOURCE_RATIO = 2;
/** Nothing comes closer to the star than this many of its radii. */
export const MIN_STAR_RADII = 2;

/** A comet's closest approach, in water lines: log-uniform (S14-19). */
export const COMET_PERIAPSIS = [0.3, 2] as const;
/** Its farthest point, relative to the last planet's: log-uniform, as far as the largest e allows. */
export const COMET_APOAPSIS = [1.05, 3] as const;
/** With the last planet close in, comets still go this many times farther out than they come in. */
const COMET_MIN_STRETCH = 5;
export const COMET_MAX_E = 0.97;
/** This share of comets come from any direction; the rest are tilted by a Rayleigh draw, at most… */
export const COMET_ANY_DIRECTION = 0.2;
const COMET_TILT_SCALE = 10 * DEG;
export const COMET_MAX_TILT = 40 * DEG;

/** After a grand tack, this share of the inner belt formed beyond the water line (S14-20)… */
export const IMPLANTED_CHANCE = 0.5;
/** …this many water lines out, log-uniform, and the rest inside it. */
export const IMPLANTED_FROM = [1, 3] as const;
const NATIVE_FROM = [0.5, 1] as const;

/** The first asteroids form this many years after the collapse; the last when the gas is gone. */
const FORMED_FROM = 1e5;
/**
 * This share of belt bodies are first-generation planetesimals of the dry inner disk, scattered out
 * into the belt while the planets formed, as iron meteorites' parent bodies were (Bottke et al. 2006,
 * Nature 439, 821; step 7 of sprint 16). They formed this many water lines out, uniform…
 */
export const INNER_ORIGIN_SHARE = 0.1;
export const INNER_ORIGIN_FROM = [0.3, 0.7] as const;
/** …and early, log-uniform from `FORMED_FROM` to this many years (within ~1 Myr: Kruijer et al. 2017). */
export const INNER_ORIGIN_BY = 1e6;
/** Strays and comets don't last: they were scattered onto their orbits this many years ago, log-uniform. */
const SCATTERED_AGO = [1e5, 1e7] as const;

const logUniform = (rng: Rng, lo: number, hi: number) => lo * (hi / lo) ** next(rng);
const rayleigh = (rng: Rng, scale: number) => scale * Math.sqrt(-2 * Math.log(1 - next(rng)));

// ---- Where the belts are ------------------------------------------------------------------------

/** A belt's place: its edges, and the closest and farthest its bodies' orbits may reach, AU. */
export interface Zone {
  inner: number;
  outer: number;
  closest: number;
  farthest: number;
  /** The planet just inside it. */
  inside: WorkingBody;
}

const periapsis = (b: { a: number; e: number }) => b.a * (1 - b.e);
const apoapsis = (b: { a: number; e: number }) => b.a * (1 + b.e);

/**
 * How a belt wears itself away (step 16b of sprint 16c): its bodies break one another up, the smaller
 * the sooner, and starlight blows the dust out. Wyatt et al. 2007 (ApJ 658, 569, eq. 19) give the most
 * mass, M⊕, a belt can have left at an age, whatever it began with: 1.4 × 10⁻⁹ r^(13/3) (dr/r) D Q^(5/6)
 * e^(−5/3) M★^(−4/3) t^(−1), r in AU, D the largest body's diameter in km and t in Myr. Theirs are the
 * strength Q, J/kg, the eccentricity e and the relative width; with them the Sun's main belt comes out
 * at 4 × 10⁻⁴ M⊕ at 3 AU, which is what it has.
 */
const WEAR = { scale: 1.4e-9, width: 0.5, strength: 200, e: 0.05 } as const;
/** A belt's mass, in its largest body's, by the sizes of `ASTEROID_SLOPE` (`evolution/belts.ts`). */
const BELT_PER_LARGEST = 3;
/** g/cm³, of the stony bodies so close in. */
const STONE_DENSITY = 2.7;

/**
 * AU: the closest a belt can be to a star and still hold bodies of the smallest size named here
 * (`ASTEROID_RADIUS`) at its age: 0.47 for the Sun, and in proportion to (age × M★^(4/3))^(3/13). Closer
 * in all has been ground to dust. (Rock itself lasts to a few hundredths of an AU, much closer.)
 */
export function beltInnerLimit({ age, mass }: Pick<StarFacts, 'age' | 'mass'>): number {
  const [radius] = ASTEROID_RADIUS;
  const largest = ((4 / 3) * Math.PI * radius ** 3 * STONE_DENSITY * 1e12) / KG_PER_EARTH_MASS;
  const perDistance =
    WEAR.scale * WEAR.width * 2 * radius * WEAR.strength ** (5 / 6) * WEAR.e ** (-5 / 3);
  const worn = (BELT_PER_LARGEST * largest * mass ** (4 / 3) * (age / 1e6)) / perDistance;
  return worn ** (3 / 13);
}

/** The distance `hills` Hill radii beyond the farthest a planet comes, or (−1) inside the closest. */
function clearOf(planet: WorkingBody, side: 1 | -1, hills: number, starMass: number): number {
  const r = side > 0 ? apoapsis(planet) : periapsis(planet);
  return r + side * hills * mutualHillRadius(r, totalMass(planet.mass), r, 0, starMass);
}

/** The room for a belt between two planets, or null if it is too narrow (S14-15). */
function gapBetween(inside: WorkingBody, outside: WorkingBody, star: StarFacts): Zone | null {
  const starMass = star.mass;
  const inner = Math.max(clearOf(inside, 1, BELT_CLEARANCE, starMass), beltInnerLimit(star));
  const outer = clearOf(outside, -1, BELT_CLEARANCE, starMass);
  if (outer < inner * INNER_BELT_RATIO[0]) return null;
  return {
    inner: Math.max(inner, outer / INNER_BELT_RATIO[1]),
    outer,
    closest: clearOf(inside, 1, ORBIT_CLEARANCE, starMass),
    farthest: clearOf(outside, -1, ORBIT_CLEARANCE, starMass),
    inside,
  };
}

/**
 * How many times as far out one planet's nearest point is as the other's farthest, or as the closest a
 * belt can be (`limit`, AU).
 */
const gapRatio = (inside: WorkingBody, outside: WorkingBody, limit: number) =>
  periapsis(outside) / Math.max(apoapsis(inside), limit);

/**
 * Where an inner belt would be, and its chance (S14-15): the gap just inside the innermost giant
 * beyond the water line, or, with no such giant or too little room there, the widest gap. Null if
 * that is too narrow as well. `planets` go outward.
 */
export function innerBeltZone(
  planets: readonly WorkingBody[],
  star: StarFacts,
  disk: DiskFacts,
): { zone: Zone; chance: number } | null {
  const giant = planets.findIndex(
    (b) => (b.kind === 'gas-giant' || b.kind === 'ice-giant') && b.a > disk.iceLines.water,
  );
  const besideGiant = giant >= 1 ? gapBetween(planets[giant - 1]!, planets[giant]!, star) : null;
  if (besideGiant) return { zone: besideGiant, chance: GIANT_BELT_CHANCE };

  const limit = beltInnerLimit(star);
  let widest = 0;
  for (let k = 1; k < planets.length; k++) {
    const ratio = gapRatio(planets[k - 1]!, planets[k]!, limit);
    if (widest < 1 || ratio > gapRatio(planets[widest - 1]!, planets[widest]!, limit)) widest = k;
  }
  if (widest < 1) return null;
  const zone = gapBetween(planets[widest - 1]!, planets[widest]!, star);
  return zone && { zone, chance: WIDEST_GAP_CHANCE };
}

/**
 * Where an outer belt would be, or null without room before the disk's edge (S14-16). In a binary
 * its bodies' whole orbits stay within the stable zone (`stableReach`, S16b-7).
 */
export function outerBeltZone(
  planets: readonly WorkingBody[],
  star: StarFacts,
  disk: DiskFacts,
): Zone | null {
  const last = planets.at(-1);
  if (!last) return null;
  const reach = stableReach(star);
  const inner = Math.max(clearOf(last, 1, BELT_CLEARANCE, star.mass), beltInnerLimit(star));
  const outer = Math.min(inner * OUTER_BELT_RATIO[1], disk.outerEdge, reach);
  if (outer < inner * OUTER_BELT_RATIO[0]) return null;
  const closest = clearOf(last, 1, ORBIT_CLEARANCE, star.mass);
  return { inner, outer, closest, farthest: reach, inside: last };
}

/** Where strays come from without a belt: beyond the last planet inside the water line, or the first. */
function straySource(planets: readonly WorkingBody[], star: StarFacts, disk: DiskFacts): Zone {
  const inside = planets.filter((b) => b.a < disk.iceLines.water).at(-1) ?? planets[0]!;
  const inner = Math.max(clearOf(inside, 1, BELT_CLEARANCE, star.mass), beltInnerLimit(star));
  const outer = inner * STRAY_SOURCE_RATIO;
  return { inner, outer, closest: inner, farthest: outer, inside };
}

// ---- How many -----------------------------------------------------------------------------------

/** The draws for the whole system, all made whatever it turns out to have. */
function drawSystem(rng: Rng) {
  return {
    innerBelt: next(rng),
    outerBelt: next(rng),
    total: Math.exp(normal(rng, Math.log(SMALL_BODY_MEDIAN), SMALL_BODY_LN_SD)),
    beltlessTotal: range(rng, SMALL_BODY_MIN, BELTLESS_MAX + 1),
    cometShare: range(rng, ...COMET_SHARE),
    beltlessCometShare: range(rng, ...BELTLESS_COMET_SHARE),
    innerShare: range(rng, ...INNER_SHARE),
  };
}

/** How many of each group a system has (S14-17). */
function shareOut(
  d: ReturnType<typeof drawSystem>,
  hasInner: boolean,
  hasOuter: boolean,
): Record<SmallBodyGroup, number> {
  if (!hasInner && !hasOuter) {
    const total = Math.floor(d.beltlessTotal);
    const comet = Math.round(total * d.beltlessCometShare);
    return { 'inner-belt': 0, 'outer-belt': 0, stray: total - comet, comet };
  }
  const total = Math.min(SMALL_BODY_MAX, Math.max(SMALL_BODY_MIN, Math.round(d.total)));
  const comet = Math.round(total * d.cometShare);
  const rest = total - comet;
  const inner = hasInner ? (hasOuter ? Math.round(rest * d.innerShare) : rest) : 0;
  const stray = Math.round(inner * STRAY_SHARE);
  return { 'inner-belt': inner - stray, 'outer-belt': rest - inner, stray, comet };
}

// ---- One body -----------------------------------------------------------------------------------

/** Whether a small body is a dwarf planet (S14-18): any but a comet, from 400 km up. */
export function smallBodyClass(group: SmallBodyGroup, radiusKm: number): SmallBodyFacts['class'] {
  if (group === 'comet') return 'comet';
  return radiusKm >= DWARF_PLANET_RADIUS ? 'dwarf-planet' : 'asteroid';
}

/** A radius in km from the power law of S14-18, between `lo` and `hi`. */
export function drawRadius(rng: Rng, lo: number, hi: number): number {
  const cut = 1 - (hi / lo) ** -SIZE_EXPONENT;
  return lo * (1 - cut * next(rng)) ** (-1 / SIZE_EXPONENT);
}

const MAJOR_EARTHS = (MAJOR_MASS_THRESHOLD_KG * G) / GM_EARTH;

/**
 * The mass, M⊕, of a body of this make-up and radius at `a`. Close to the star a body can be heavy
 * enough to have a sphere of influence, yet have one no larger than itself: it is made just too
 * light for one instead.
 */
export function massAt(
  makeUp: Record<Ingredient, number>,
  radiusKm: number,
  a: number,
  starMass: number,
): Record<Ingredient, number> {
  const mass = smallMassOf(makeUp, radiusKm);
  const total = totalMass(mass);
  if (total < MAJOR_EARTHS) return mass;
  const soiKm = laplaceSoiRadius(a, total, starMass * EARTH_MASSES_PER_SUN) * AU_KM;
  return soiKm >= MIN_SOI_RADII * radiusKm ? mass : scaleMass(mass, (0.99 * MAJOR_EARTHS) / total);
}

/** What small bodies are drawn from. */
interface Host {
  star: StarFacts;
  disk: DiskFacts;
  /** The last planet. */
  last: WorkingBody;
  grandTack: boolean;
}

/** Where a body is, where it formed, and the events after that. */
interface Placed {
  a: number;
  e: number;
  i: number;
  formedAt: number;
  /** Whether it was scattered onto its orbit lately. */
  scattered: boolean;
}

/** Where a body now at `a` in the inner belt formed (S14-20). */
function innerBeltOrigin(rng: Rng, { disk, grandTack }: Host, a: number): number {
  const implanted = chance(rng, IMPLANTED_CHANCE);
  const far = logUniform(rng, ...IMPLANTED_FROM);
  const near = range(rng, ...NATIVE_FROM);
  const { water } = disk.iceLines;
  if (!grandTack) return a;
  if (implanted) return water * far;
  return a < water ? a : water * near;
}

function beltBody(rng: Rng, host: Host, zone: Zone, isInner: boolean): Placed {
  const a = range(rng, zone.inner, zone.outer);
  const e = Math.min(
    rayleigh(rng, BELT_E_SCALE),
    BELT_MAX_E,
    1 - zone.closest / a,
    zone.farthest / a - 1,
  );
  const i = Math.min(rayleigh(rng, BELT_TILT_SCALE), BELT_MAX_TILT);
  const formedAt = isInner ? innerBeltOrigin(rng, host, a) : a;
  return { a, e, i, formedAt, scattered: false };
}

/** A stray from `zone`: it still goes out to the zone, if e allows, and in past the planet inside it. */
function stray(rng: Rng, host: Host, zone: Zone): Placed {
  const from = range(rng, zone.inner, zone.outer);
  const crossing = periapsis(zone.inside);
  const floor = (MIN_STAR_RADII * host.star.radius * SUN_RADIUS_KM) / AU_KM;
  const near = Math.max(logUniform(rng, crossing / STRAY_DEPTH, crossing), floor);
  const far = Math.min(from, (near * (1 + STRAY_MAX_E)) / (1 - STRAY_MAX_E));
  const i = Math.min(rayleigh(rng, STRAY_TILT_SCALE), BELT_MAX_TILT);
  const formedAt = innerBeltOrigin(rng, host, from);
  return { a: (near + far) / 2, e: (far - near) / (far + near), i, formedAt, scattered: true };
}

function comet(rng: Rng, { star, disk, last }: Host): Placed {
  const near = disk.iceLines.water * logUniform(rng, ...COMET_PERIAPSIS);
  // In a binary, within the stable zone (S16b-7).
  const farthest = Math.min((near * (1 + COMET_MAX_E)) / (1 - COMET_MAX_E), stableReach(star));
  const lo = Math.max(apoapsis(last) * COMET_APOAPSIS[0], near * COMET_MIN_STRETCH);
  const hi = Math.max(apoapsis(last) * COMET_APOAPSIS[1], lo);
  const far = logUniform(rng, Math.min(lo, farthest), Math.min(hi, farthest));
  const e = Math.min((far - near) / (far + near), COMET_MAX_E);
  const anyDirection = chance(rng, COMET_ANY_DIRECTION);
  const isotropic = Math.acos(1 - 2 * next(rng));
  const tilt = Math.min(rayleigh(rng, COMET_TILT_SCALE), COMET_MAX_TILT);
  const formedAt = logUniform(rng, disk.iceLines.water, disk.outerEdge);
  return { a: near / (1 - e), e, i: anyDirection ? isotropic : tilt, formedAt, scattered: true };
}

/**
 * Whether a belt body came from the dry inner disk (`INNER_ORIGIN_SHARE`), and if so where, when and
 * of what it formed. Drawn after the body's other draws, always the same four, so a body that didn't
 * keeps every value it had before step 7 of sprint 16.
 */
function fromInside(
  rng: Rng,
  { disk }: Host,
): { formedAt: number; formedTime: number; makeUp: Record<Ingredient, number> } | null {
  const inside = chance(rng, INNER_ORIGIN_SHARE);
  const formedAt = disk.iceLines.water * range(rng, ...INNER_ORIGIN_FROM);
  const formedTime = logUniform(rng, FORMED_FROM, Math.min(INNER_ORIGIN_BY, disk.lifetime));
  const makeUp = drawMakeUp(rng, disk, formedAt);
  return inside ? { formedAt, formedTime, makeUp } : null;
}

/** One small body with its history; `place` draws its orbit and origin. */
function makeBody(
  rng: Rng,
  host: Host,
  id: BodyId,
  group: SmallBodyGroup,
  place: (rng: Rng) => Placed,
): { body: WorkingSmallBody; history: HistoryEntry[] } {
  const { star, disk } = host;
  const [smallest, largest] = group === 'comet' ? COMET_RADIUS : ASTEROID_RADIUS;
  const radius = drawRadius(rng, smallest, largest);
  const formedTime = logUniform(rng, FORMED_FROM, disk.lifetime);
  const scatteredTime = star.age - logUniform(rng, ...SCATTERED_AGO);
  const { scattered, ...orbit } = place(rng);
  const mass = massAt(drawMakeUp(rng, disk, orbit.formedAt), radius, orbit.a, star.mass);

  const entry = (time: number, event: string, data: Record<string, number>): HistoryEntry => ({
    stage: 'bombardment',
    time,
    event,
    data,
  });
  const inside = group === 'inner-belt' || group === 'outer-belt' ? fromInside(rng, host) : null;
  if (inside) {
    const early = { ...orbit, formedAt: inside.formedAt };
    const made = massAt(inside.makeUp, radius, orbit.a, star.mass);
    const history = [
      entry(inside.formedTime, 'formed', { a: inside.formedAt, mass: totalMass(made) }),
      entry(disk.lifetime, 'scattered-out', { from: inside.formedAt }),
    ];
    return { body: { id, group, mass: made, ...early, formedTime: inside.formedTime }, history };
  }
  const { formedAt, a } = orbit;
  const history = [entry(formedTime, 'formed', { a: formedAt, mass: totalMass(mass) })];
  if (host.grandTack && group !== 'comet' && formedAt !== a && formedAt >= disk.iceLines.water) {
    history.push(entry(disk.lifetime, 'implanted', { from: formedAt }));
  }
  if (scattered) history.push(entry(scatteredTime, 'scattered', { a }));
  return { body: { id, group, mass, ...orbit, formedTime }, history };
}

// ---- The step -----------------------------------------------------------------------------------

/** The ID of the n-th belt body or stray made (S14-4), from 1. */
export const asteroidId = (n: number): BodyId => `gen-a${n}`;
/** The ID of the n-th comet made (S14-4), from 1. */
export const cometId = (n: number): BodyId => `gen-c${n}`;

/**
 * Gives the system its belts, strays and comets, and changes nothing else. The planets must go
 * outward, as migration leaves them; without any, nothing is made.
 */
export function addSmallBodies(ws: WorkingSystem, rng: Rng): WorkingSystem {
  const { star, disk, bodies: planets } = ws;
  if (!star || !disk) {
    throw new Error('addSmallBodies: the star and disk are not made yet (stages 1, 2)');
  }
  const last = planets.at(-1);
  if (!last) return ws;
  const host: Host = { star, disk, last, grandTack: ws.migration === 'grand-tack' };

  const d = drawSystem(purposeRng(rng, STAR_ID, 'small-bodies'));
  const innerRoom = innerBeltZone(planets, star, disk);
  const innerZone = innerRoom && d.innerBelt < innerRoom.chance ? innerRoom.zone : null;
  const outerZone = d.outerBelt < OUTER_BELT_CHANCE ? outerBeltZone(planets, star, disk) : null;
  // A belt the stable zone leaves no room for isn't made (S16b-7): `outerBeltZone` is null.
  const counts = shareOut(d, innerZone !== null, outerZone !== null);

  const smallBodies = [...ws.smallBodies];
  const history = { ...ws.history };
  let asteroids = 0;
  let comets = 0;
  const add = (group: SmallBodyGroup, place: (rng: Rng) => Placed) => {
    for (let k = 0; k < counts[group]; k++) {
      const id = group === 'comet' ? cometId(++comets) : asteroidId(++asteroids);
      const made = makeBody(purposeRng(rng, id, 'small-body'), host, id, group, place);
      smallBodies.push(made.body);
      history[id] = made.history;
    }
  };
  // What the companion cut short (S16b-7): the outer belt, and the comets' farthest reach.
  const reach = stableReach(star);
  const cut: HistoryEntry[] = [];
  const truncated = (what: string, removed: number) =>
    cut.push({
      stage: 'bombardment',
      time: disk.lifetime,
      event: 'truncated',
      data: { what, limit: reach, removed },
    });
  if (outerZone) {
    const uncut = Math.min(
      clearOf(last, 1, BELT_CLEARANCE, star.mass) * OUTER_BELT_RATIO[1],
      disk.outerEdge,
    );
    if (uncut > reach) truncated('outer-belt', uncut);
  }
  const cometReach = apoapsis(last) * COMET_APOAPSIS[1];
  if (counts.comet > 0 && cometReach > reach) truncated('comets', cometReach);
  // In time order with the star's others (S16c-36's late spike comes after).
  if (cut.length > 0) addEntries(history, STAR_ID, cut);
  const belts: BeltFacts[] = [...ws.belts];
  if (innerZone) {
    belts.push({ group: 'inner-belt', inner: innerZone.inner, outer: innerZone.outer });
    add('inner-belt', (own) => beltBody(own, host, innerZone, true));
  }
  if (counts.stray > 0) {
    const source = innerZone ?? straySource(planets, star, disk);
    add('stray', (own) => stray(own, host, source));
  }
  if (outerZone) {
    belts.push({ group: 'outer-belt', inner: outerZone.inner, outer: outerZone.outer });
    add('outer-belt', (own) => beltBody(own, host, outerZone, false));
  }
  add('comet', (own) => comet(own, host));
  return { ...ws, belts, smallBodies, history };
}
