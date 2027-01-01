/**
 * Stage 3, the cores: where planets form, what they are made of, how heavy they get, and which
 * become giants (S13-16 to S13-18, S13-21).
 *
 * Cores are placed outward from the disk's inner edge, each gap a ratio of distances drawn
 * around 1.7 but never less than the spacing rule's 12 mutual Hill radii, or the more that many
 * light planets on their orbits need to last (`crowdedSeparation` in `spacing.ts`). Each
 * core gathers the solids of its feeding zone, the annulus its gap spans, from a disk whose
 * surface density falls as distance^−1.5 and whose solids scale with the disk's mass and metal
 * content. Past the water line ice joins the rock and iron, and past each other ice's line,
 * that ice too (S13-17).
 *
 * Growth is slower farther out (orbits are longer and the solids thinner): a core's growth time
 * scales as its orbital period over the surface density, so as 1/√M★ from the orbits alone
 * (`GROWTH_STAR_EXPONENT`; S16c-41, decision 667: no tuning toward a share of giants), and mass
 * grows as time³ (oligarchic growth).
 * Cores that would take longer than `GROWTH_LIMIT` stop part-grown. A core that passes
 * `CRITICAL_CORE_MASS` before the gas is gone becomes a gas giant; one that gets there late and
 * holds ice becomes an ice giant (S13-18). A lighter core, of `ENVELOPE_MIN_CORE` or more, that
 * finishes while gas remains keeps a thin hydrogen envelope: a sub-Neptune (S15-14).
 *
 * Every draw for a body comes from a stream named after it (S13-3), all drawn before the body
 * is placed, so its outcome is a pure function of its draws and position.
 */

import { normal, range, type Rng } from '../../foundation/math/rng';
import { DEG } from '../../foundation/math/units';
import type { BodyId } from '../../model/system/body';
import { THIN_ENVELOPE_MIN } from './physical';
import { bodyRng } from './seed';
import { crowdedSeparation, EARTH_MASSES_PER_SUN, minOuterDistance } from './spacing';
import type { DiskFacts, HistoryEntry, Ingredient, StarFacts } from '../../model/system/record';
import type { WorkingBody, WorkingSystem } from './types';

// ---- Tunable draws ----------------------------------------------------------------------------

/** The gap between neighbours as a ratio of distances: log-normal around 1.7 (S13-16). */
export const GAP_RATIO_MEDIAN = 1.7;
const GAP_RATIO_LN_SD = 0.12;
const GAP_RATIO_MIN = 1.2;
/** The first core sits this many times the inner edge out: log-uniform. */
const FIRST_CORE_RANGE = [1.5, 10] as const;

/** Rock and iron as a share of the disk's gas, at the Sun's metal content. */
const DUST_TO_GAS = 0.01;
/**
 * A core's solids relative to its feeding zone's: log-normal around 2 (S16c-41, reconsidered and
 * kept). A core keeps its own zone's solids and also catches some of the pebbles drifting in
 * through its orbit from farther out. A core catches a few to about ten per cent of the pebbles
 * that pass it (Lambrechts & Johansen 2014, A&A 572, A107; Ormel & Liu 2018, A&A 615, A178), and
 * the disk outside a typical core holds 10 to 20 times its zone's solids, shared with the cores
 * outside it. So about as much again as its own zone. The same factor is what core-accretion
 * models of Jupiter need over the minimum-mass nebula (Pollack et al. 1996, about 4 × at 5 AU, for
 * a disk the size of ours with a narrower zone). The spread covers how much a core catches.
 */
const EFFICIENCY_MEDIAN = 2;
const EFFICIENCY_LN_SD = 0.5;
// The star's mass enters a core's solids only through its disk, whose mass is a share of the
// star's (S16c-41: `EFFICIENCY_STAR_EXPONENT`, 0.7, tuned so giants came out commoner round heavier
// stars, is gone).
/** Ices per unit of rock and iron, added past each line (S13-17). */
const WATER_PER_ROCK = 1.5;
const AMMONIA_PER_ROCK = 0.15;
const CO2_PER_ROCK = 0.15;
const METHANE_PER_ROCK = 0.3;
/** Each core's ice share varies by this factor either way. */
export const ICE_SPREAD = [0.7, 1.3] as const;
/** Iron's share of the rock and iron. Earth's is about a third. */
export const IRON_SHARE = [0.25, 0.4] as const;

/** Years for a core at 1 AU round a solar-mass star in the reference disk to finish growing. */
export const GROWTH_TIME_1AU = 1e4;
/** Reference solids surface density at 1 AU, M⊕/AU²: 1% of a 0.01 M☉ disk reaching 50 AU. */
export const REFERENCE_SOLIDS_1AU =
  (DUST_TO_GAS * 0.01 * EARTH_MASSES_PER_SUN) / (4 * Math.PI * Math.sqrt(50));
const GROWTH_LN_SD = 0.5;
/**
 * Growth is faster round heavier stars as the orbits are (the period goes as 1/√M★): 0.5, from
 * the orbits alone (S16c-41, decision 667; was 2, tuned so giants came out commoner round heavier
 * stars, decision 626).
 */
export const GROWTH_STAR_EXPONENT = 0.5;
/** Years after which cores stop growing, part-grown if slow. */
export const GROWTH_LIMIT = 3e7;
/** Cores lighter than this × √(star mass) are left as debris (belts come in sprint 14). */
export const MIN_PLANET_MASS = 0.08;

/** Earth masses: a core this heavy while gas remains pulls in an envelope (S13-18). */
export const CRITICAL_CORE_MASS = 10;
/**
 * Earth masses: past `CRITICAL_CORE_MASS` a core opens a gap in the disk that cuts off its solids, so
 * however much is in reach it gains less than this much more. Uranus and Neptune are 14.5 and 17.
 */
export const LATE_SOLIDS_MAX = 20;
/** A gas giant's total mass: log-normal around this many M⊕ per solar mass of star… */
const GIANT_MASS_MEDIAN = 250;
const GIANT_MASS_LN_SD = 0.8;
/** …at most this share of the star's mass, and this share of the disk's gas. */
const GIANT_MAX_STAR_SHARE = 0.003;
const GIANT_MAX_DISK_SHARE = 0.3;
/** An ice giant's gas, as a share of its solids. */
const ICE_GIANT_GAS = [0.05, 0.2] as const;

/** Earth masses: a core this heavy that finishes while gas remains keeps a thin envelope (S15-14). */
export const ENVELOPE_MIN_CORE = 2;
/**
 * A thin envelope, as a share of the planet's mass: log-uniform between these for a core that
 * finished at once, scaled by the share of the disk's life left (1 − t/lifetime). Under
 * `ENVELOPE_MIN` (the sub-Neptunes' least, `THIN_ENVELOPE_MIN`) it keeps none.
 */
export const ENVELOPE_MIN = THIN_ENVELOPE_MIN;
export const ENVELOPE_MAX = 0.05;

/**
 * Rayleigh scales of eccentricity and inclination (S13-21, revised in step 7b of sprint 15: 0.025
 * and 1° before). Stage 4 widens e in systems of few planets and damps it where neighbours' orbits
 * would come too close (`settleEccentricities`).
 */
export const ECCENTRICITY_SCALE = 0.05;
export const INCLINATION_SCALE = 2 * DEG;
/** This share of planets draw their inclination from the wider scale (S13-25, step 7b). */
export const WIDE_INCLINATION_CHANCE = 0.1;
export const WIDE_INCLINATION_SCALE = 5 * DEG;

// ---- The rules --------------------------------------------------------------------------------

/** The draws for one body, all made before it is placed. */
export interface CoreDraws {
  gapRatio: number;
  firstOffset: number;
  efficiency: number;
  growth: number;
  ironShare: number;
  iceSpread: number;
  giantMass: number;
  iceGiantGas: number;
  e: number;
  i: number;
  /** A thin envelope's share of the mass, before the disk's age scales it (S15-14). */
  envelope: number;
}

/** The raw draws, in stream order: `i` is at `INCLINATION_SCALE` and `wide` picks the wider scale. */
interface RawCoreDraws extends CoreDraws {
  wide: number;
}

const logUniform = (rng: Rng, lo: number, hi: number) =>
  Math.exp(range(rng, Math.log(lo), Math.log(hi)));
const rayleigh = (rng: Rng, scale: number) =>
  scale * Math.sqrt(-2 * Math.log(1 - range(rng, 0, 1)));

/** Draws a body's numbers from its own stream (S13-3). The order is part of the seed's meaning. */
export function drawCore(rng: Rng): CoreDraws {
  const raw: RawCoreDraws = {
    gapRatio: Math.max(
      GAP_RATIO_MIN,
      Math.exp(normal(rng, Math.log(GAP_RATIO_MEDIAN), GAP_RATIO_LN_SD)),
    ),
    firstOffset: logUniform(rng, ...FIRST_CORE_RANGE),
    efficiency: Math.exp(normal(rng, Math.log(EFFICIENCY_MEDIAN), EFFICIENCY_LN_SD)),
    growth: Math.exp(normal(rng, 0, GROWTH_LN_SD)),
    ironShare: range(rng, ...IRON_SHARE),
    iceSpread: range(rng, ...ICE_SPREAD),
    giantMass: Math.exp(normal(rng, 0, GIANT_MASS_LN_SD)),
    iceGiantGas: range(rng, ...ICE_GIANT_GAS),
    e: rayleigh(rng, ECCENTRICITY_SCALE),
    i: rayleigh(rng, INCLINATION_SCALE),
    // After e and i, so the draws before it are what they were before envelopes (S15-14).
    envelope: logUniform(rng, ENVELOPE_MIN, ENVELOPE_MAX),
    // Last (step 7b): which scale i is drawn at; a Rayleigh draw scales with its scale.
    wide: range(rng, 0, 1),
  };
  const { wide, ...draws } = raw;
  if (wide >= WIDE_INCLINATION_CHANCE) return draws;
  return { ...draws, i: (draws.i * WIDE_INCLINATION_SCALE) / INCLINATION_SCALE };
}

/** Ices per unit of rock and iron at `a` AU (S13-17): none inside the water line. */
export function iceRatios(disk: DiskFacts, a: number): { water: number; ices: number } {
  const { iceLines } = disk;
  if (a < iceLines.water) return { water: 0, ices: 0 };
  let ices = 0;
  if (a >= iceLines.ammonia) ices += AMMONIA_PER_ROCK;
  if (a >= iceLines.carbonDioxide) ices += CO2_PER_ROCK;
  if (a >= iceLines.methane) ices += METHANE_PER_ROCK;
  return { water: WATER_PER_ROCK, ices };
}

/**
 * What solids are made of, as shares that add up to 1, from their ices per unit of rock and iron
 * and iron's share of the rock and iron.
 */
export function solidMakeUp(
  ratios: { water: number; ices: number },
  ironShare: number,
): Record<Ingredient, number> {
  const total = 1 + ratios.water + ratios.ices;
  return {
    iron: ironShare / total,
    rock: (1 - ironShare) / total,
    water: ratios.water / total,
    ices: ratios.ices / total,
    gas: 0,
  };
}

/**
 * The make-up of an asteroid or comet that formed at `a` AU, as shares that add up to 1: the same
 * ice lines and spreads as a core there (S14-20). For small bodies and captured moons.
 */
export function drawMakeUp(rng: Rng, disk: DiskFacts, a: number): Record<Ingredient, number> {
  const ironShare = range(rng, ...IRON_SHARE);
  const iceSpread = range(rng, ...ICE_SPREAD);
  const { water, ices } = iceRatios(disk, a);
  return solidMakeUp({ water: water * iceSpread, ices: ices * iceSpread }, ironShare);
}

/** Rock and iron surface density at 1 AU, M⊕/AU², for Σ ∝ a^−1.5 out to the outer edge. */
export function solidsDensity1AU(star: StarFacts, disk: DiskFacts): number {
  const gas1AU = (disk.mass * EARTH_MASSES_PER_SUN) / (4 * Math.PI * Math.sqrt(disk.outerEdge));
  return gas1AU * DUST_TO_GAS * star.metallicity;
}

export type CoreKind = WorkingBody['kind'];

/** The solids a core ends with, M⊕, of those it would gather if nothing stopped it. Smooth, rising. */
export function limitedSolids(solids: number): number {
  const late = solids - CRITICAL_CORE_MASS;
  return late <= 0 ? solids : CRITICAL_CORE_MASS + late / (1 + late / LATE_SOLIDS_MAX);
}

/** What a core becomes at a given distance, from its draws. Pure. */
export interface CoreOutcome {
  kind: CoreKind;
  mass: Record<Ingredient, number>;
  /** Years: when the core finished, or reached the critical mass. */
  formedTime: number;
  /** Years: when it passed the critical mass, if it did. */
  criticalTime?: number;
}

export function coreOutcome(
  star: StarFacts,
  disk: DiskFacts,
  a: number,
  d: CoreDraws,
): CoreOutcome {
  const ratios = iceRatios(disk, a);
  const water = ratios.water * d.iceSpread;
  const ices = ratios.ices * d.iceSpread;
  const solidsPerRock = 1 + water + ices;

  // The feeding zone spans a/√r to a√r: ∫ 2πa Σ da = 4π Σ₁ √a (r^¼ − r^−¼).
  const sigma1 = solidsDensity1AU(star, disk);
  const r = d.gapRatio;
  const zoneRock = 4 * Math.PI * sigma1 * Math.sqrt(a) * (r ** 0.25 - r ** -0.25);
  const fullSolids = zoneRock * solidsPerRock * d.efficiency;

  const surface = sigma1 * solidsPerRock * a ** -1.5;
  const fullTime =
    (GROWTH_TIME_1AU * d.growth * a ** 1.5 * (REFERENCE_SOLIDS_1AU / surface)) /
    star.mass ** GROWTH_STAR_EXPONENT;
  // Mass grows as time³; slow cores stop part-grown at the growth limit.
  const solids = limitedSolids(
    fullTime <= GROWTH_LIMIT ? fullSolids : fullSolids * (GROWTH_LIMIT / fullTime) ** 3,
  );
  const formedTime = Math.min(fullTime, GROWTH_LIMIT);

  const rock = solids / solidsPerRock;
  const mass: Record<Ingredient, number> = {
    iron: rock * d.ironShare,
    rock: rock * (1 - d.ironShare),
    water: rock * water,
    ices: rock * ices,
    gas: 0,
  };
  const icy = water > 0;

  if (solids < CRITICAL_CORE_MASS) {
    const share = envelopeShare(solids, formedTime, disk, d);
    if (share === 0) return { kind: icy ? 'icy' : 'rocky', mass, formedTime };
    mass.gas = (solids * share) / (1 - share);
    return { kind: 'sub-neptune', mass, formedTime };
  }

  const criticalTime = fullTime * (CRITICAL_CORE_MASS / fullSolids) ** (1 / 3);
  if (criticalTime < disk.lifetime) {
    const remaining = Math.sqrt(1 - criticalTime / disk.lifetime);
    const cap = Math.min(
      GIANT_MAX_STAR_SHARE * star.mass * EARTH_MASSES_PER_SUN,
      GIANT_MAX_DISK_SHARE * disk.mass * EARTH_MASSES_PER_SUN,
    );
    const total = Math.min(cap, GIANT_MASS_MEDIAN * star.mass * d.giantMass * remaining);
    mass.gas = Math.max(solids, total - solids);
    return { kind: 'gas-giant', mass, formedTime: criticalTime, criticalTime };
  }
  // Late: an ice giant if it holds ice; a bare super-Earth if it formed inside the water line.
  if (!icy) return { kind: 'rocky', mass, formedTime };
  mass.gas = solids * d.iceGiantGas;
  return { kind: 'ice-giant', mass, formedTime: criticalTime, criticalTime };
}

/**
 * The thin envelope a core of `solids` M⊕ under the critical mass keeps, as a share of the planet's
 * mass (S15-14): its drawn share scaled by the gas left when it finished, or 0 if that leaves it
 * at `ENVELOPE_MIN` or less, it is too light, or the gas was gone.
 */
export function envelopeShare(
  solids: number,
  formedTime: number,
  disk: DiskFacts,
  d: CoreDraws,
): number {
  if (solids < ENVELOPE_MIN_CORE || solids >= CRITICAL_CORE_MASS) return 0;
  const left = 1 - formedTime / disk.lifetime;
  const share = d.envelope * left;
  return share > ENVELOPE_MIN ? share : 0;
}

export const totalOf = (m: Record<Ingredient, number>) =>
  m.iron + m.rock + m.water + m.ices + m.gas;

/** The body ID of the n-th planet made (S13-9), from 1. */
export const planetId = (n: number): BodyId => `gen-p${n}`;

/**
 * Most planets a system forms. The outer edge or slow growth usually stops placement first;
 * this trims the rare crowded red dwarf, whose outermost cores stay debris (sprint 13 aims at
 * 2 to 14 planets).
 */
export const MAX_PLANETS = 14;
/** The fewest planets a system has: migration keeps this many too. */
export const MIN_PLANETS = 2;
/**
 * Where nearly every core stays debris (a light star, or few metals), the least mass of a planet is
 * lowered by this factor, again and again, until there are `MIN_PLANETS`. About 1 seed in 4 000.
 */
const RELAXED_MASS_FACTOR = 0.5;
const MAX_RELAXATIONS = 20;
/** Most placement attempts, a guard: the outer edge stops it long before. */
const MAX_CANDIDATES = 64;
/** Rounds of pushing a core out until it satisfies the spacing rule with its inner neighbour. */
const SPACING_ROUNDS = 12;

/** Stage 3. Needs `star` and `disk`. Returns a new working system with the cores as bodies. */
export function coresStage(ws: WorkingSystem, rng: Rng): WorkingSystem {
  const { star, disk } = ws;
  if (!star || !disk)
    throw new Error('coresStage: the star and disk are not made yet (stages 1, 2)');

  let minMass = MIN_PLANET_MASS * Math.sqrt(star.mass);
  let out = placeCores(ws, star, disk, minMass, rng);
  for (let k = 0; k < MAX_RELAXATIONS && out.bodies.length < MIN_PLANETS; k++) {
    minMass *= RELAXED_MASS_FACTOR;
    out = placeCores(ws, star, disk, minMass, rng);
  }
  return out;
}

/** Places the cores outward; those lighter than `minMass` (M⊕) stay debris. */
function placeCores(
  ws: WorkingSystem,
  star: StarFacts,
  disk: DiskFacts,
  minMass: number,
  rng: Rng,
): WorkingSystem {
  const bodies: WorkingBody[] = [];
  const history: Record<BodyId, HistoryEntry[]> = { ...ws.history };
  // The last planet placed, for the spacing rule, and the last core tried, for the gap.
  let prev: { a: number; mass: number } | null = null;
  let lastA: number | null = null;
  // What the planets' orbits will be like, and for how long they must last.
  const crowd = { e: ECCENTRICITY_SCALE, i: INCLINATION_SCALE, years: star.age };

  for (let k = 0; k < MAX_CANDIDATES && bodies.length < MAX_PLANETS; k++) {
    const id = planetId(bodies.length + 1);
    const d = drawCore(bodyRng(rng, id));
    let a: number = lastA !== null ? lastA * d.gapRatio : disk.innerEdge * d.firstOffset;
    let out = coreOutcome(star, disk, a, d);
    if (prev) {
      // Pushing a core out makes it heavier, which may push it again: a few rounds settle it.
      const inner = prev;
      const reach = (mass: number) =>
        minOuterDistance(inner, mass, star.mass, crowdedSeparation(inner, mass, star.mass, crowd));
      let need = reach(totalOf(out.mass));
      for (let round = 0; round < SPACING_ROUNDS && a < need && need <= disk.outerEdge; round++) {
        a = need * (1 + 1e-9);
        out = coreOutcome(star, disk, a, d);
        need = reach(totalOf(out.mass));
      }
      if (a < need) break;
    }
    if (a > disk.outerEdge) break;
    lastA = a;
    const total = totalOf(out.mass);
    // Debris, not a planet: the next core starts beyond it, and takes no ID.
    if (total < minMass) continue;

    bodies.push({
      id,
      kind: out.kind,
      mass: out.mass,
      a,
      e: d.e,
      i: d.i,
      formedAt: a,
      formedTime: out.formedTime,
    });
    prev = { a, mass: total };
    const solids = total - out.mass.gas;
    const entries: HistoryEntry[] = [
      { stage: 'cores', time: out.formedTime, event: 'formed', data: { a, mass: solids } },
    ];
    if (out.kind === 'sub-neptune') {
      entries.push({
        stage: 'cores',
        time: out.formedTime,
        event: 'kept-envelope',
        data: { envelope: out.mass.gas / total },
      });
    }
    if (out.kind === 'gas-giant' || out.kind === 'ice-giant') {
      entries.push({
        stage: 'cores',
        time: out.criticalTime ?? out.formedTime,
        event: out.kind === 'gas-giant' ? 'became-gas-giant' : 'became-ice-giant',
        data: { mass: total },
      });
    }
    history[id] = [...(history[id] ?? []), ...entries];
  }

  return { ...ws, bodies: [...ws.bodies, ...bodies], history };
}
