/**
 * Stage 6's rings (S16b-20, S16b-21, S16b-42 to S16b-46 in planning/sprint-16b.md): which planets
 * have rings, how far they reach, how massive they are and what they are made of. It runs after the
 * belts and before the deposits, on the planets that are left once a red giant has swallowed what it
 * reaches, and changes nothing but `ws.rings` and the planets' history.
 *
 * - **Bright rings** (Saturn's) are a torn moon's (Canup 2010), so they lie inside the Roche limit
 *   of their material: beyond it they would gather into moons.
 * - **Faint rings** round giants and sub-Neptunes (Jupiter's) are dust off small inner moons, spread
 *   too thin to gather, so they may reach past that limit. Round solid planets they are the debris of
 *   a broken moon or an impact, inside it.
 * - **A planet locked to its star has none** (S16b-44): it has no moons to make or feed them (S14-14).
 */

import { next, type Rng } from '../../../foundation/math/rng';
import { AU_KM } from '../../../foundation/math/units';
import { hillAtPeriapsis } from '../../../foundation/orbital/soi';
import {
  MAJOR_MASS_THRESHOLD_KG,
  type RingComposition,
  type RingKind,
} from '../../../model/system/body';
import { atmosphereHeightOf } from '../convert';
import { lateOrbitScale, todayStar } from '../lateStar';
import {
  conditionsOf,
  EARTH_RADIUS_KM,
  equilibriumTemperatureAt,
  fluxFactor,
  GM_EARTH,
  GM_SUN,
  KG_PER_EARTH_MASS,
  radiusOf,
  totalMass,
} from '../physical';
import { purposeRng } from '../seed';
import { isLocked } from '../tides';
import type { HistoryEntry, PlanetKind, RingFacts } from '../../../model/system/record';
import type { WorkingBody, WorkingMoon, WorkingSystem } from '../types';
import { lastHeld } from './processes';
import { luminosityAt, orbitScaleAt } from './star';

// ---- Tunable draws ----------------------------------------------------------------------------

/**
 * The share of planets with room, not locked, that have bright rings, and faint ones: one draw
 * decides, bright first, so a giant has a 5% chance of none (S16b-42). All four of the Sun's giants
 * have rings, one of them bright.
 */
export const BRIGHT_RING_CHANCE: Readonly<Record<PlanetKind, number>> = {
  'gas-giant': 0.15,
  'ice-giant': 0.15,
  'sub-neptune': 0.05,
  icy: 0,
  rocky: 0,
};
export const FAINT_RING_CHANCE = 0.8;
/** The same for a solid planet's rings of debris. */
export const ROCKY_RING_CHANCE = 0.02;

/** Rings stay within this share of the innermost major moon's periapsis… */
export const RING_MOON_CLEARANCE = 0.9;
/** …and of the planet's Hill radius at periapsis (Schlichting & Chang 2011: about a third). */
export const RING_HILL_SHARE = 1 / 3;
/** Rings are at least this wide, as a share of their outer edge: less is no room. */
export const RING_MIN_WIDTH = 0.2;

/** A bright ring's inner edge, planet radii (and above the atmosphere)… */
export const BRIGHT_RING_INNER = [1.1, 1.5] as const;
/** …its outer edge, as a share of the Roche limit… */
export const BRIGHT_RING_OUTER = [0.8, 1] as const;
/** …and its optical depth. */
export const BRIGHT_RING_DEPTH = [0.5, 2] as const;
/**
 * m: the size of particle that gives a bright ring its mass at its optical depth, log-uniform
 * (S16b-43). Saturn's 1.5 × 10¹⁹ kg at a depth of 1 give 0.35 m.
 */
export const BRIGHT_RING_GRAIN = [0.1, 1] as const;

/** A faint ring's inner edge, planet radii (and above the atmosphere)… */
export const FAINT_RING_INNER = 1.3;
/** …its outer edge, planet radii (Jupiter's Thebe ring ends at 3.2 of its mean radii)… */
export const FAINT_RING_OUTER = [2, 3.2] as const;
/** …its optical depth, log-uniform… */
export const FAINT_RING_DEPTH = [1e-6, 1e-3] as const;
/** …and m, log-uniform: micrometre dust, and the few larger bodies that hold most of the mass. */
export const FAINT_RING_GRAIN = [1e-5, 1e-3] as const;

/**
 * K, a planet's equilibrium temperature: above it rings hold no ice (S16b-45). A ring of Saturn's
 * 400 kg/m² loses it all in a billion years at 112 K (water ice's vapour pressure from Murphy & Koop
 * 2005); a bright ice particle (albedo 0.5) is that warm where a planet of albedo 0.3 is at 122 K.
 */
export const ICE_RING_TEMPERATURE = 120;

/**
 * kg/m³, ring particles by material. Ice is porous (Charnoz et al. 2018, arXiv:1703.09741: 800,
 * which puts the Roche limit at Saturn's F ring); rock, between solid (3 000 or more, Schlichting &
 * Chang 2011, arXiv:1104.3863) and the 1 200 or more of Uranus's clumps (Tiscareno et al. 2013,
 * arXiv:1302.1253).
 */
export const RING_DENSITY: Readonly<Record<RingComposition, number>> = {
  ice: 800,
  rock: 2500,
  dust: 2500,
};

// ---- Pure rules ---------------------------------------------------------------------------------

/**
 * The Roche limit of a fluid body, in the unit of `radius`: 2.456 R (ρ_planet/ρ_ring)^(1/3).
 * Inside it a loose body is torn apart by tides, and ring particles cannot gather into moons.
 */
export function rocheLimit(radius: number, planetDensity: number, ringDensity: number): number {
  return 2.456 * radius * Math.cbrt(planetDensity / ringDensity);
}

/** A planet's draws for its rings, each in [0, 1), all made whatever they are used for. */
export interface RingDraws {
  kind: number;
  inner: number;
  outer: number;
  depth: number;
  grain: number;
  time: number;
}

export function drawRings(rng: Rng): RingDraws {
  return {
    kind: next(rng),
    inner: next(rng),
    outer: next(rng),
    depth: next(rng),
    grain: next(rng),
    time: next(rng),
  };
}

/** A planet, as its rings see it. */
export interface RingPlace {
  kind: PlanetKind;
  /** kg. */
  mass: number;
  /** km. */
  radius: number;
  atmosphereHeight: number;
  /** km: no ring reaches past this (its moons and its Hill sphere). */
  limit: number;
  /** Whether it formed beyond the water line, so that its moons were icy. */
  icy: boolean;
  /** Years after collapse: when it and its moons were in place. */
  settled: number;
  /** Stage 6's steps, the last today. */
  times: readonly number[];
  /** Its equilibrium temperature, K, at a time. */
  temperatureAt: (time: number) => number;
}

/** What `ringsFor` makes: the rings today, if any, and the planet's log. */
export interface MadeRings {
  rings?: Omit<RingFacts, 'planetId'>;
  entries: HistoryEntry[];
}

type Range = readonly [number, number];
const between = ([lo, hi]: Range, u: number) => lo + (hi - lo) * u;
const logBetween = ([lo, hi]: Range, u: number) => lo * (hi / lo) ** u;

/**
 * kg: a ring's mass from its optical depth (S16b-43). Particles of radius r and density ρ that cover
 * τ of an area weigh (4/3) ρ r τ on each unit of it. Edges in km, `grain` in m.
 */
export function ringMass(
  inner: number,
  outer: number,
  opticalDepth: number,
  grain: number,
  density: number,
): number {
  const area = Math.PI * (outer ** 2 - inner ** 2) * 1e6;
  return (4 / 3) * density * grain * opticalDepth * area;
}

/** A planet's rings from its draws (S16b-20, S16b-21). Pure. */
export function ringsFor(p: RingPlace, d: RingDraws): MadeRings {
  const density = p.mass / ((4 / 3) * Math.PI * p.radius ** 3 * 1e9);
  const roche = (material: RingComposition) =>
    rocheLimit(p.radius, density, RING_DENSITY[material]);
  const floor = (radii: number) => Math.max(radii * p.radius, p.radius + p.atmosphereHeight);

  /** Rings between two edges, or undefined without room. */
  const made = (
    kind: RingKind,
    composition: RingComposition,
    origin: RingFacts['origin'],
    inner: number,
    outer: number,
  ): MadeRings['rings'] => {
    if (!(inner <= (1 - RING_MIN_WIDTH) * outer)) return undefined;
    const bright = kind === 'bright';
    const opticalDepth = bright
      ? between(BRIGHT_RING_DEPTH, d.depth)
      : logBetween(FAINT_RING_DEPTH, d.depth);
    const grain = logBetween(bright ? BRIGHT_RING_GRAIN : FAINT_RING_GRAIN, d.grain);
    const mass = ringMass(inner, outer, opticalDepth, grain, RING_DENSITY[composition]);
    return { inner, outer, kind, composition, mass, opticalDepth, origin };
  };

  const solid = p.kind === 'rocky' || p.kind === 'icy';
  const today = p.times.at(-1)!;
  const from = Math.min(p.settled, today);
  const formed = from * (today / from) ** d.time;
  const material = p.icy && p.temperatureAt(formed) < ICE_RING_TEMPERATURE ? 'ice' : 'rock';

  /** A torn moon's or debris' rings: logged, and faint rock once too warm for their ice. */
  const logged = (rings: NonNullable<MadeRings['rings']>): MadeRings => {
    const { origin, composition } = rings;
    const entries: HistoryEntry[] = [
      {
        stage: 'evolution',
        time: formed,
        event: 'rings-formed',
        data: { origin, composition },
      },
    ];
    if (composition !== 'ice') return { rings, entries };
    const cold = (time: number) => p.temperatureAt(time) < ICE_RING_TEMPERATURE;
    const after = p.times.findIndex((t) => t > formed && !cold(t));
    if (after < 0) return { rings, entries };
    const warm = lastHeld(cold, Math.max(formed, p.times[after - 1] ?? 0), p.times[after]!);
    entries.push({
      stage: 'evolution',
      time: warm,
      event: 'ring-ice-lost',
      data: { temperature: p.temperatureAt(warm) },
    });
    // The rock left gathers into moons beyond its own, nearer, Roche limit; too thin to hold its
    // edge, it drifts inward where that leaves it little room.
    const outer = Math.min(rings.outer, roche('rock'));
    const narrowed = Math.min(rings.inner, (1 - RING_MIN_WIDTH) * outer);
    const inner = Math.max(floor(BRIGHT_RING_INNER[0]), narrowed);
    const left = made('faint', 'rock', origin, inner, outer);
    return left ? { rings: left, entries } : { entries };
  };

  if (solid) {
    if (!(d.kind < ROCKY_RING_CHANCE)) return { entries: [] };
    const outer = Math.min(between(FAINT_RING_OUTER, d.outer) * p.radius, roche(material), p.limit);
    const rings = made('faint', material, 'debris', floor(FAINT_RING_INNER), outer);
    return rings ? logged(rings) : { entries: [] };
  }

  const bright = BRIGHT_RING_CHANCE[p.kind];
  if (d.kind < bright) {
    const outer = Math.min(between(BRIGHT_RING_OUTER, d.outer) * roche(material), p.limit);
    const least = floor(BRIGHT_RING_INNER[0]);
    const most = Math.min(BRIGHT_RING_INNER[1] * p.radius, (1 - RING_MIN_WIDTH) * outer);
    // A light planet's Roche limit can lie at its cloud tops: it has no bright rings, only dust.
    const inner = between([least, Math.max(least, most)], d.inner);
    const rings = made('bright', material, 'torn-moon', inner, outer);
    if (rings) return logged(rings);
  }
  if (!(d.kind < bright + FAINT_RING_CHANCE)) return { entries: [] };
  const outer = Math.min(between(FAINT_RING_OUTER, d.outer) * p.radius, p.limit);
  const rings = made('faint', 'dust', 'dust', floor(FAINT_RING_INNER), outer);
  return rings ? { rings, entries: [] } : { entries: [] };
}

// ---- The step -----------------------------------------------------------------------------------

/** Years: when a planet and its moons were in place, before stage 6's own events. */
function settledAt(ws: WorkingSystem, planet: WorkingBody, moons: readonly WorkingMoon[]): number {
  const last = (ws.history[planet.id] ?? []).filter(
    (h) => h.stage !== 'evolution' && h.stage !== 'bombardment',
  );
  return Math.max(
    ws.disk!.lifetime,
    planet.formedTime,
    ...last.map((h) => h.time),
    ...moons.map((m) => m.formedTime),
  );
}

/** `history` with stage 6 entries added to a body's, that stage's kept oldest first (S15-10). */
function withLate(all: readonly HistoryEntry[], entries: readonly HistoryEntry[]): HistoryEntry[] {
  const before = all.filter((h) => h.stage !== 'evolution');
  const during = all.filter((h) => h.stage === 'evolution');
  return [...before, ...[...during, ...entries].sort((p, q) => p.time - q.time)];
}

/**
 * Gives planets their rings (S16b-20), each from `purposeRng(stage, planet, 'rings')` only.
 * `times` are stage 6's steps. Needs `worlds` (the atmospheres).
 */
export function ringStep(ws: WorkingSystem, stage: Rng, times: readonly number[]): WorkingSystem {
  const { star, disk } = ws;
  if (!star || !disk) return ws;
  const today = todayStar(star);
  const scale = lateOrbitScale(star);
  const rings: RingFacts[] = [];
  let { history } = ws;
  for (const b of [...ws.bodies].sort((p, q) => p.a - q.a)) {
    // Its orbit before a red giant's loss of mass widened it, as the conversion judges it (S16b-38).
    const a = b.a / scale;
    if (isLocked(scale === 1 ? b : { ...b, a }, star)) continue;
    const world = ws.worlds[b.id];
    if (!world) continue;
    const moons = ws.moons.filter((m) => m.planetId === b.id);
    const mass = totalMass(b.mass);
    const mu = mass * GM_EARTH;
    const radius = radiusOf(b.mass, conditionsOf(b, today)) * EARTH_RADIUS_KM;
    let limit = RING_HILL_SHARE * hillAtPeriapsis(b.a * AU_KM, b.e, mu, today.mass * GM_SUN);
    for (const m of moons) {
      if (totalMass(m.mass) * KG_PER_EARTH_MASS < MAJOR_MASS_THRESHOLD_KG) continue;
      limit = Math.min(limit, RING_MOON_CLEARANCE * m.a * (1 - m.e) * AU_KM);
    }
    const place: RingPlace = {
      kind: b.kind,
      mass: mass * KG_PER_EARTH_MASS,
      radius,
      atmosphereHeight: atmosphereHeightOf(world, mu, radius),
      limit,
      icy: b.formedAt > disk.iceLines.water,
      settled: settledAt(ws, b, moons),
      times,
      temperatureAt: (time) =>
        equilibriumTemperatureAt(
          (luminosityAt(star, time) / (a * orbitScaleAt(star, time)) ** 2) * fluxFactor(b.e),
        ),
    };
    const made = ringsFor(place, drawRings(purposeRng(stage, b.id, 'rings')));
    if (made.rings) rings.push({ planetId: b.id, ...made.rings });
    if (made.entries.length > 0) {
      if (history === ws.history) history = { ...ws.history };
      history[b.id] = withLate(history[b.id] ?? [], made.entries);
    }
  }
  return { ...ws, rings, history };
}
