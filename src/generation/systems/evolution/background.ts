/**
 * The background asteroids (step 16e of sprint 16c, decision 676): the small bodies outside the
 * belts, as statistics like a belt's (`belts.ts`), in up to three groups. It runs after the belts and
 * changes nothing but `ws.background`; its only draws are each icy group's small slope, from
 * streams of its own.
 *
 * All sizes are radii here; the sources count by diameter, so their bodies over 100 km are over
 * `KUIPER_BREAK`.
 *
 * - **Drifters** cross the inner planets' orbits. A number of bodies N, each with a mean chance P a
 *   year of hitting a planet, strikes it F = N P times a year, so N = F / P, with F the rate that
 *   makes the system's craters today (`impactRate.ts`): the two can't disagree. P goes as the speed
 *   the bodies meet the planet at over the volume they roam (Öpik 1951, Proc. R. Irish Acad. 54A,
 *   165), so as M★^½ R^−3.5 for a region reaching out to R. Round a small star, whose inner region is small, few
 *   bodies keep up the same rate.
 * - **Trojans and scattered bodies** come from one place: the icy debris beyond the last planet
 *   (`outerDebris`), which the giants scattered when they moved. Nesvorný 2018 (ARA&A 56, 137,
 *   arXiv:1807.06647, sect. 9) finds the Sun's Trojans were nearly all caught from it, asteroids
 *   giving next to none, and that they kept its sizes: a break at 100 km (diameter) with a slope of
 *   about 2 below it, the Kuiper belt's. So both groups are shares of the debris' bodies.
 */

import { range, type Rng } from '../../../foundation/math/rng';
import { BELT_CLASSES, type BeltClass } from '../../../model/system/body';
import { stableReach } from '../companion';
import {
  ASTEROID_SHARE,
  EARLY_CRATERS,
  LARGEST_LEFTOVER,
  rainAt,
  STEADY_RATE,
} from '../impactRate';
import { lateOrbitScale, todayStar } from '../lateStar';
import { KG_PER_EARTH_MASS, smallRadiusKm, totalMass } from '../physical';
import { purposeRng } from '../seed';
import { beltInnerLimit, INNER_ORIGIN_SHARE, STRAY_DEPTH } from '../smallBodies';
import { EARTH_MASSES_PER_SUN } from '../spacing';
import type {
  BackgroundFacts,
  IceLines,
  SmallBodyGroup,
  SystemRate,
  WorkingBody,
  WorkingSmallBody,
  WorkingSystem,
} from '../types';
import {
  BELT_DENSITY,
  countOver,
  dryLine,
  KUIPER_BREAK,
  KUIPER_SMALL_SLOPE,
  radiusOfRank,
  sphere,
  volumeUnder,
  type Piece,
} from './belts';
import { BROKEN_CORE_CHANCE } from './smallBodies';

type Mix = Record<BeltClass, number>;
const NONE: Mix = { stony: 0, carbonaceous: 0, metal: 0, icy: 0 };

// ---- Drifters -----------------------------------------------------------------------------------

/**
 * Near-Earth asteroids over 1 km in diameter strike Earth 1.62 times in a million years (1.51 to 1.74:
 * NEOMOD3, Nesvorný et al. 2024, arXiv:2404.18805, table 5)…
 */
const EARTH_STRIKES = 1.62e-6;
/** …and each has this chance a year of it, at 1 km (the same, sect. 5.4, between its 15 and 20 mag). */
const EARTH_CHANCE = 1.84e-9;
/**
 * Of those over 1 km in diameter, the share over 1 km in radius: the same paper's slopes, 1.86 up to
 * 1.39 km and 2.63 above (table 2).
 */
const TWICE_AS_WIDE = 1.39 ** -1.86 * (2 / 1.39) ** -2.63;
/** Drifters over 1 km in radius for the Sun's rate and region: 180 or so. */
export const SOLAR_DRIFTERS = (EARTH_STRIKES / EARTH_CHANCE) * TWICE_AS_WIDE;
/** Their cumulative slope from 1 km up (the same table 2). */
export const DRIFTER_SLOPE = 2.63;
/** AU: how far out the Sun's inner region reaches, the main belt's outer edge. */
const SOLAR_EDGE = 3.3;

/**
 * Today's rain of impactors on the inner planets by where it comes from, each as a share of the
 * whole steady rain on the Sun's: what building the planets left over, asteroids and comets. They
 * add up to `rainAt` of an inner planet's rate.
 */
export function rainToday(
  rate: SystemRate,
  age: number,
): { leftovers: number; asteroids: number; comets: number } {
  const from = (early: number, steady: number, spike?: SystemRate['spike']) =>
    rainAt({ scale: 1, early, steady, ...(spike ? { spike } : {}) }, age) / STEADY_RATE;
  return {
    leftovers: from(EARLY_CRATERS * rate.leftovers, 0),
    asteroids: ASTEROID_SHARE * rate.asteroids,
    comets: from(0, STEADY_RATE * (1 - ASTEROID_SHARE) * rate.comets, rate.spike),
  };
}

/**
 * Drifters over 1 km (N = F / P, above) under a rain relative to the Sun's, in a region reaching out
 * to `edge` (AU) round a star of this mass.
 */
export const drifterCount = (rain: number, edge: number, starMass: number): number =>
  (SOLAR_DRIFTERS * rain * (edge / SOLAR_EDGE) ** 3.5) / Math.sqrt(starMass);

// ---- The debris the giants scattered --------------------------------------------------------------

/**
 * Bodies over 50 km in the Sun's debris when its giants moved: 5 × 10⁷ (Nesvorný et al. 2019,
 * arXiv:1907.10723, sect. 1), in its 20 M⊕, which `SystemRate.comets` is relative to.
 */
export const DEBRIS_BODIES = 5e7;
/**
 * The slope above the break, of the hot Kuiper belt, which came from the debris too (Fraser et al. 2014,
 * as in `belts.ts`).
 */
export const DEBRIS_SLOPE = 4.3;

/** The chance that one of the debris' bodies ends as a Trojan of Jupiter (Nesvorný 2018, sect. 9). */
export const TROJAN_CHANCE = 5e-7;
const JUPITER = { massRatio: 9.55e-4, a: 5.2 } as const;
/** The most a planet can weigh, against its star and itself, for L4 and L5 to hold (Gascheau 1843). */
export const TROJAN_MAX_MASS_RATIO = 0.0385;
/**
 * …and the most eccentric it can be: the zone round L4 "almost disappears" by 0.15 (Dvorak et al.
 * 2004, A&A 426, L37, arXiv:astro-ph/0408079), for planets of 0.8 to 2.6 Jupiter masses.
 */
export const TROJAN_MAX_E = 0.15;
/**
 * A giant between two others no farther than this in period lets its Trojans go: Saturn and Uranus lost
 * 99% of theirs over the Sun's age, while Neptune, with a neighbour on one side, kept half (Nesvorný &
 * Dones 2002, Icarus 160, 271). Theirs are at 2.0 to 2.9.
 */
export const CROWDED_PERIOD_RATIO = 3;

/**
 * Trojans over 50 km of a giant, for debris relative to the Sun's. Nesvorný (2018) gives Jupiter's
 * chance. For another giant the chance goes as the width of the zone round L4 and L5, √ of the mass
 * ratio, times how long the debris spends about there, as the period (orbits change by so much a
 * lap). That is this generator's own reasoning, checked on Neptune: 80 for the 60 to 100 observed.
 */
export const trojanCount = (
  debris: number,
  massRatio: number,
  a: number,
  starMass: number,
): number =>
  DEBRIS_BODIES *
  debris *
  TROJAN_CHANCE *
  Math.sqrt(massRatio / JUPITER.massRatio / starMass) *
  (a / JUPITER.a) ** 1.5;

/**
 * Of the debris' bodies, the share still in the scattered disc: 2 × 10⁷ over 5 km (between 50 and
 * 200 AU) of the 6 × 10⁹ there were (Nesvorný et al. 2019, sects. 1 and 4). It hardly falls with age: a
 * tenth or two each billion years (Volk & Malhotra 2008, ApJ 687, 714, arXiv:0802.3913).
 */
export const SCATTERED_SHARE = 2e7 / 6e9;
/** The scattered disc's reach, in the last planet's distance: those 200 AU for Neptune's 30. */
export const SCATTERED_REACH = 200 / 30;
/**
 * Of the scattered bodies, the share now among the planets, the Centaurs: 1 to 2 × 10⁻¹⁰ of the disc
 * come in each year (Volk & Malhotra 2008) and stay 9 million years (the median: Tiscareno &
 * Malhotra 2003, AJ 126, 3122, arXiv:astro-ph/0211076).
 */
export const AMONG_PLANETS_SHARE = 1.5e-10 * 9e6;

/**
 * M⊕: the lightest planet at `a` that flings bodies away rather than sweeping them up: one whose escape
 * speed is over its orbital speed (Wyatt et al. 2017, MNRAS 464, 3385, arXiv:1610.00714, eq. 1, at
 * their 1 g/cm³), and which has had the time to (their eq. 2; `age` in years).
 */
export const flingingMass = (a: number, starMass: number, age: number): number =>
  Math.max(40 * (starMass / a) ** 1.5, (starMass * a) ** 0.75 / Math.sqrt(age / 1e9));

// ---- What they are made of ----------------------------------------------------------------------

/** A belt's share of bare iron cores, as in `beltMix`. (Read when called: the files import each other.) */
const metalShare = () => INNER_ORIGIN_SHARE * BROKEN_CORE_CHANCE;
/** What building the inner planets left over: the dry inner disk's rock, with its iron cores. */
const leftoversMix = (): Mix => ({ ...NONE, stony: 1 - metalShare(), metal: metalShare() });
/**
 * Of what the giants scattered, the share that formed dry, inside 2.5 AU round the Sun (Shannon et al.
 * 2015, MNRAS 446, 2059, arXiv:1410.7403). So some 1 in 500 is an iron core: rare, which agrees with
 * no metal body being known among the Trojans.
 */
export const DRY_SHARE = 0.04;

/** Scattered debris: icy, or carbon-rich where its ices are gone, with a few dry bodies. */
function debrisMix(icy: boolean): Mix {
  const wet = 1 - DRY_SHARE;
  return {
    stony: DRY_SHARE * (1 - metalShare()),
    carbonaceous: icy ? 0 : wet,
    metal: DRY_SHARE * metalShare(),
    icy: icy ? wet : 0,
  };
}

/** What a small body is, as `beltMix` has it: by where it formed. */
function classOf(b: WorkingSmallBody, { water, carbonDioxide }: IceLines): BeltClass {
  if (b.brokenCore) return 'metal';
  if (b.formedAt < water) return 'stony';
  return b.formedAt < carbonDioxide ? 'carbonaceous' : 'icy';
}

/** Mixes added by weight, to 1. */
function blend(parts: readonly (readonly [number, Mix])[]): Mix {
  const all = parts.reduce((sum, [weight]) => sum + weight, 0);
  const share = (cls: BeltClass) =>
    parts.reduce((sum, [weight, mix]) => sum + weight * mix[cls], 0) / all;
  return {
    stony: share('stony'),
    carbonaceous: share('carbonaceous'),
    metal: share('metal'),
    icy: share('icy'),
  };
}

// ---- Counts and mass ------------------------------------------------------------------------------

/**
 * One slope, from its number over 1 km, up to the largest thing left over (`LARGEST_LEFTOVER`); none under one
 * body.
 */
function drifterLaw(over1km: number): Piece[] {
  if (!(over1km >= 1)) return [];
  const from = Math.min(over1km ** (1 / DRIFTER_SLOPE), LARGEST_LEFTOVER / 2);
  return [{ from, count: over1km / from ** DRIFTER_SLOPE, slope: DRIFTER_SLOPE }];
}

/** The debris' sizes, from the number over the break; none under one body over 1 km. */
function debrisLaw(overBreak: number, small: number): Piece[] {
  if (!(overBreak * KUIPER_BREAK ** small >= 1)) return [];
  if (overBreak <= 1) {
    return [{ from: KUIPER_BREAK * overBreak ** (1 / small), count: 1, slope: small }];
  }
  return [
    { from: KUIPER_BREAK * overBreak ** (1 / DEBRIS_SLOPE), count: 1, slope: DEBRIS_SLOPE },
    { from: KUIPER_BREAK, count: overBreak, slope: small },
  ];
}

type Population = Pick<BackgroundFacts, 'mass' | 'counts' | 'largestRadius' | 'composition'>;

/** A named stray or comet: km, kg. */
interface Named {
  radius: number;
  mass: number;
  cls: BeltClass;
}

/**
 * A group from its size law and its named bodies: never fewer than those, nor lighter, as for a belt
 * (`beltPopulation`); `mix` is of the unnamed ones. Undefined with neither.
 */
function populationOf(
  law: readonly Piece[],
  named: readonly Named[],
  mix: Mix,
): Population | undefined {
  if (law.length === 0 && named.length === 0) return undefined;
  const over = (radius: number) =>
    Math.max(Math.floor(countOver(law, radius)), named.filter((b) => b.radius > radius).length);
  const largest = law[0]?.from ?? 0;
  // The largest, then the rest from halfway to the next (`beltPopulation`).
  const volume = law[0]
    ? sphere(largest) + volumeUnder(law, radiusOfRank(law, law[0].count + 0.5))
    : 0;
  const unnamed = Math.max(0, volume - named.reduce((sum, b) => sum + sphere(b.radius), 0));
  let density = 0;
  for (const cls of BELT_CLASSES) density += mix[cls] * BELT_DENSITY[cls];
  const others = Math.max(0, Math.floor(countOver(law, 1)) - named.length);
  return {
    // 1 g/cm³ is 10¹² kg/km³.
    mass: named.reduce((sum, b) => sum + b.mass, 0) + unnamed * density * 1e12,
    counts: { over1km: over(1), over10km: over(10), over100km: over(100) },
    largestRadius: Math.max(largest, ...named.map((b) => b.radius)),
    composition: blend([[others, mix], ...named.map((b) => [1, { ...NONE, [b.cls]: 1 }] as const)]),
  };
}

// ---- The step -----------------------------------------------------------------------------------

const isGiant = (b: WorkingBody) => b.kind === 'gas-giant' || b.kind === 'ice-giant';

/** The group's id on the system, and of its stream. */
export const backgroundId = ({ kind, planetId }: Pick<BackgroundFacts, 'kind' | 'planetId'>) =>
  planetId === undefined ? `gen-${kind}` : `gen-${kind}-${planetId}`;

/** Whether the k-th of the giants, outward, can hold Trojans to this day. */
function holdsTrojans(giants: readonly WorkingBody[], k: number, ws: WorkingSystem): boolean {
  const star = ws.star!;
  const g = giants[k]!;
  // Where it was before a red giant's orbits widened. Close in, a swarm wears away as a belt does
  // (`beltInnerLimit`), so a giant that moved in beside its star has none.
  if (g.a / lateOrbitScale(star) < beltInnerLimit(star)) return false;
  const mass = totalMass(g.mass);
  if (mass / (mass + star.mass * EARTH_MASSES_PER_SUN) >= TROJAN_MAX_MASS_RATIO) return false;
  if (g.e >= TROJAN_MAX_E) return false;
  const near = (p?: WorkingBody, q?: WorkingBody) =>
    p !== undefined && q !== undefined && (q.a / p.a) ** 1.5 <= CROWDED_PERIOD_RATIO;
  return !(near(giants[k - 1], g) && near(g, giants[k + 1]));
}

/**
 * Gives the system its background groups, from the planets (outward), belts and small bodies as they
 * are today, and changes nothing else.
 */
export function backgroundStep(ws: WorkingSystem, stage: Rng): WorkingSystem {
  const { star, disk, impactRate, bodies: planets } = ws;
  if (!star || !disk || !impactRate) return ws;
  const scale = lateOrbitScale(star);
  const starMass = todayStar(star).mass;
  const background: BackgroundFacts[] = [];
  const add = (
    place: Pick<BackgroundFacts, 'kind' | 'planetId' | 'inner' | 'outer'>,
    law: readonly Piece[],
    composition: Mix,
    group?: SmallBodyGroup,
  ) => {
    const named = ws.smallBodies
      .filter((b) => b.group === group)
      .map((b) => ({
        radius: smallRadiusKm(b.mass),
        mass: totalMass(b.mass) * KG_PER_EARTH_MASS,
        cls: classOf(b, disk.iceLines),
      }));
    const population = populationOf(law, named, composition);
    if (!population) return;
    const among =
      place.kind === 'scattered'
        ? { amongPlanets: Math.floor(countOver(law, 1) * AMONG_PLANETS_SHARE) }
        : {};
    background.push({ ...place, ...population, ...among });
  };
  const smallSlope = (place: Pick<BackgroundFacts, 'kind' | 'planetId'>) =>
    range(purposeRng(stage, backgroundId(place), 'population'), ...KUIPER_SMALL_SLOPE);

  // Drifters: from the belt between the planets while there is one, comets and what is left over.
  const belt = ws.belts.find((b) => b.group === 'inner-belt');
  const edge = belt?.outer ?? disk.iceLines.water * scale;
  const rain = rainToday(impactRate, star.age);
  const asteroids = belt?.population ? rain.asteroids : 0;
  const all = rain.leftovers + asteroids + rain.comets;
  add(
    {
      kind: 'drifters',
      inner: Math.min(planets[0]?.a ?? edge, edge / STRAY_DEPTH),
      outer: edge,
    },
    planets.length > 0 ? drifterLaw(drifterCount(all, edge, starMass)) : [],
    all > 0
      ? blend([
          [rain.leftovers, leftoversMix()],
          [asteroids, belt?.population?.composition ?? leftoversMix()],
          [rain.comets, debrisMix(true)],
        ])
      : leftoversMix(),
    'stray',
  );

  const debris = impactRate.comets;
  if (debris <= 0) return { ...ws, background };

  // Trojans: icy past the carbon dioxide line, as an asteroid belt's bodies (`beltMix`), and never
  // where a red giant has dried them.
  const icyFrom = Math.max(
    disk.iceLines.carbonDioxide * scale,
    star.late ? dryLine(star.late.luminosity) : 0,
  );
  const giants = planets.filter(isGiant);
  giants.forEach((g, k) => {
    if (!holdsTrojans(giants, k, ws)) return;
    const place = { kind: 'trojans', planetId: g.id } as const;
    const massRatio = totalMass(g.mass) / (starMass * EARTH_MASSES_PER_SUN);
    // Half the width of the zone round L4 and L5 (Murray & Dermott 1999, sect. 3.9).
    const half = g.a * Math.sqrt((8 / 3) * massRatio);
    add(
      { ...place, inner: g.a - half, outer: g.a + half },
      // Caught while the star was young, before a red giant's orbits widened.
      debrisLaw(
        trojanCount(debris, massRatio * (starMass / star.mass), g.a / scale, star.mass),
        smallSlope(place),
      ),
      debrisMix(g.a >= icyFrom),
    );
  });

  // Scattered bodies, wherever a planet can fling them about.
  const flinging = planets.find(
    (b) => totalMass(b.mass) >= flingingMass(b.a / scale, star.mass, star.age),
  );
  const last = planets.at(-1);
  const outer = Math.min((last?.a ?? 0) * SCATTERED_REACH, stableReach(star));
  if (flinging && outer > flinging.a) {
    const place = { kind: 'scattered' } as const;
    const overBreak = DEBRIS_BODIES * debris * SCATTERED_SHARE;
    add(
      { ...place, inner: flinging.a, outer },
      debrisLaw(overBreak, smallSlope(place)),
      debrisMix(true),
      'comet',
    );
  }
  return { ...ws, background };
}
