/**
 * Stage 5, the bombardment (S14-1): what reaches the planets after they settle, in order: water,
 * giant impacts, moons, small bodies and basins. **It never changes a planet's mass or orbit** (S14-2).
 *
 * - **Water delivery** (S14-7). A rocky planet inside the water line formed dry. Icy bodies thrown
 *   in from beyond the line bring it a little water: more with a gas giant out there to throw
 *   them, and more again after a grand tack. The water is swapped for rock, not added, so the
 *   planet's mass stays and only its radius grows, by a fraction of a percent.
 * - **The bombardment** (S16c-36 to S16c-38): the system's rate, with its late spike; the embryos that
 *   strike planets; and each solid planet's and large moon's own rate, number of basins and largest
 *   basins (`impactRate.ts`). Recorded, and changing nothing until stage 6 reads them.
 * - **Moons** (S14-9 to S14-14), in `moons.ts`.
 * - **Small bodies**: belts, strays and comets (S14-15 to S14-20), in `smallBodies.ts`. Last,
 *   the strays are held to what the bombardment's rate supports (`fitStrays`, `drifters.ts`).
 *
 * Every body draws from streams of its own, one per purpose (`purposeRng`), so adding a step, a
 * body or a draw never changes another body's numbers.
 */

import { next, type Rng } from '../../foundation/math/rng';
import { AU_KM, G } from '../../foundation/math/units';
import { MAJOR_MASS_THRESHOLD_KG } from '../../model/system/body';
import { iceRatios, REFERENCE_SOLIDS_1AU, solidsDensity1AU } from './cores';
import { fitStrays } from './drifters';
import { aluminiumHeat, EARTH_ESCAPE_SPEED, ICY_SHARE, meltOf } from './evolution/state';
import { afterImpact, drawOutcome, unsteadyTilts } from './giantImpacts';
import { addEntries, settledTime } from './history';
import {
  bodyRate,
  CRATER_SLOPE,
  CRUST_DELAY,
  drawBasins,
  hitSpeed,
  drawSpike,
  BASIN_KM,
  MOON_AREA,
  SOLAR_DEBRIS,
  widestCrater,
  type Target,
} from './impactRate';
import { addMoons } from './moons';
import {
  coreRadius,
  EARTH_RADIUS_KM,
  GM_EARTH,
  smallRadiusKm,
  surfaceGravityOf,
  totalMass,
} from './physical';
import { purposeRng } from './seed';
import { addSmallBodies } from './smallBodies';
import type { HistoryEntry, SystemRate } from '../../model/system/record';
import { STAR_ID, type WorkingBody, type WorkingMoon, type WorkingSystem } from './types';

/** Basins on the Moon per crater of 1 km or more per km². */
const MOON_BASINS = MOON_AREA * BASIN_KM ** -CRATER_SLOPE;

// ---- Tunable draws ----------------------------------------------------------------------------

/** Delivered water as a share of the planet's mass: log-uniform. (Earth's oceans: 2 × 10⁻⁴.) */
export const WATER_SHARE = [1e-5, 1e-3] as const;
/** Times this with a gas giant beyond the water line… */
export const COLD_GIANT_WATER_BOOST = 3;
/** …and times this (again) after a grand tack… */
export const GRAND_TACK_WATER_BOOST = 3;
/** …but never above this. */
export const MAX_WATER_SHARE = 5e-3;
/** The water arrives this long after the planet settles, years: log-uniform. */
const WATER_DELAY = [1e7, 1e8] as const;

/**
 * The share of solid planets of at least `EMBRYO_STRIKES_MASS` an embryo struck hard after they
 * settled (S16c-38, S16c-44): the Solar System's, one (Earth) of its four rocky planets. An input, not
 * tuned. One with room, not locked to its star, gets a moon from it (`moons.ts`).
 */
export const EMBRYO_CHANCE = 0.25;
/** M⊕: the lightest of the four planets that share counts, Mercury (0.055). */
export const EMBRYO_STRIKES_MASS = 0.05;
/**
 * Years after a planet is in place for a giant impact on it, log-uniform (S16c-44): the embryos left
 * among the planets strike them within the first ~100 Myr (the Moon-forming impact came about 30 to
 * 100 Myr after the Solar System began: Kleine et al. 2009; Jacobson et al. 2014, Nature 508, 84).
 */
export const EMBRYO_TIME = [1e7, 1e8] as const;
/**
 * The embryo's share of the planet's mass, log-uniform: the range of the impacts proposed for the
 * Moon's making, from a fast small one (0.026: Ćuk & Stewart 2012) through a Mars (0.11 to 0.15: Canup
 * 2004) to two halves of an Earth (0.45: Canup 2012). For S16c-29's outcomes.
 */
export const EMBRYO_SHARE = [0.026, 0.45] as const;

/**
 * M⊕: the asteroid belt's mass (2.4 × 10²¹ kg: Pitjeva & Pitjev 2018) in its few dozen largest bodies,
 * about three quarters of it, which are what stage 5 names of a belt.
 */
export const SOLAR_BELT = 3e-4;

const logUniform = (rng: Rng, lo: number, hi: number) => lo * (hi / lo) ** next(rng);

// ---- Water delivery (S14-7) ---------------------------------------------------------------------

/**
 * How many times more water than usual this system's planets receive: as many as the leftovers that
 * bring it (S16c-40), and more with a cold giant or a grand tack to throw them in.
 */
export function waterBoost(ws: WorkingSystem): number {
  const line = ws.disk?.iceLines.water ?? Infinity;
  const coldGiant = ws.bodies.some((b) => b.kind === 'gas-giant' && b.a > line);
  return (
    (ws.impactRate?.leftovers ?? 1) *
    (coldGiant ? COLD_GIANT_WATER_BOOST : 1) *
    (ws.migration === 'grand-tack' ? GRAND_TACK_WATER_BOOST : 1)
  );
}

/**
 * `mass` with `amount` (M⊕) of its rock swapped for water, rounded down to a round binary number
 * (about 10⁻¹² of the total). That keeps the sums free of new rounding, so the total stays the same
 * to the last bit, and μ and the orbit with it (S14-2).
 */
export function swapRockForWater(mass: WorkingBody['mass'], amount: number): WorkingBody['mass'] {
  const step = 2 ** (Math.ceil(Math.log2(totalMass(mass))) - 40);
  const swapped = Math.floor(Math.min(amount, mass.rock) / step) * step;
  return { ...mass, rock: mass.rock - swapped, water: mass.water + swapped };
}

export function deliverWater(ws: WorkingSystem, rng: Rng): WorkingSystem {
  const { disk } = ws;
  if (!disk) throw new Error('deliverWater: the disk is not made yet (stage 2)');
  const boost = waterBoost(ws);
  const history = { ...ws.history };
  const bodies = ws.bodies.map((b) => {
    // A sub-Neptune whose core formed dry counts as rocky here (S15-14).
    const rocky = b.kind === 'rocky' || (b.kind === 'sub-neptune' && b.mass.water === 0);
    if (!rocky || b.a >= disk.iceLines.water) return b;
    const own = purposeRng(rng, b.id, 'water');
    const share = Math.min(logUniform(own, ...WATER_SHARE) * boost, MAX_WATER_SHARE);
    const time = settledTime(ws, b) + logUniform(own, ...WATER_DELAY);
    const amount = share * totalMass(b.mass);
    addEntries(history, b.id, [
      { stage: 'bombardment', time, event: 'water-delivered', data: { mass: amount } },
    ]);
    return { ...b, mass: swapRockForWater(b.mass, amount) };
  });
  return { ...ws, bodies, history };
}

// ---- The system's rate (S16c-36) ----------------------------------------------------------------

/** M⊕ of solids left in the disk beyond the outermost planet (of a disk whose Σ goes as a^−1.5). */
export function outerDebris(ws: WorkingSystem): number {
  const star = ws.star!;
  const disk = ws.disk!;
  const last = Math.max(disk.innerEdge, ...ws.bodies.map((b) => b.a * (1 + b.e)));
  if (last >= disk.outerEdge) return 0;
  const { water, ices } = iceRatios(disk, disk.outerEdge);
  const rock = 4 * Math.PI * solidsDensity1AU(star, disk);
  return rock * (1 + water + ices) * (Math.sqrt(disk.outerEdge) - Math.sqrt(last));
}

/**
 * The system's bombardment (S16c-36), relative to the Solar System's. What building the planets left
 * over goes as the disk's solids; the comets as those beyond the outermost planet. In a system with a
 * giant the comets also come in a late spike (`gen-star/bombardment`), logged on the star; one due
 * after the star's age hasn't happened. The asteroids wait for the belts (`strikeBodies`).
 */
export function setRate(ws: WorkingSystem, rng: Rng): WorkingSystem {
  const { star, disk } = ws;
  if (!star || !disk) {
    throw new Error('bombardment: the star and disk are not made yet (stage 1, stage 2)');
  }
  const debris = outerDebris(ws) / SOLAR_DEBRIS;
  const impactRate: SystemRate = {
    leftovers: solidsDensity1AU(star, disk) / REFERENCE_SOLIDS_1AU,
    asteroids: 0,
    comets: debris,
  };
  const giants = ws.bodies.some((b) => b.kind === 'gas-giant' || b.kind === 'ice-giant');
  if (!giants || debris <= 0) return { ...ws, impactRate };
  const moved = ws.migration === 'grand-tack' || ws.migration === 'hot-giant';
  const spike = drawSpike(purposeRng(rng, STAR_ID, 'bombardment'), debris, moved);
  if (spike.time >= star.age) return { ...ws, impactRate };
  const history = { ...ws.history };
  addEntries(history, STAR_ID, [
    {
      stage: 'bombardment',
      time: spike.time,
      event: 'instability',
      // How many basins the spike alone would give the Moon.
      data: { basins: spike.craters * MOON_BASINS },
    },
  ]);
  return { ...ws, impactRate: { ...impactRate, spike }, history };
}

// ---- Giant impacts (S16c-38) ----------------------------------------------------------------------

/**
 * The embryos that struck planets after they settled, at most one each (`<planet>/giant-impact`),
 * before the moons, which one of them may make. Recorded in `giantImpacts` and the planet's history,
 * with what each left (S16c-29, `drawOutcome`).
 */
export function strikePlanets(ws: WorkingSystem, rng: Rng): WorkingSystem {
  const giantImpacts = { ...ws.giantImpacts };
  const history = { ...ws.history };
  for (const b of ws.bodies) {
    if (!isSolid(b) || totalMass(b.mass) < EMBRYO_STRIKES_MASS) continue;
    const own = purposeRng(rng, b.id, 'giant-impact');
    const struck = next(own) < EMBRYO_CHANCE;
    const time = settledTime(ws, b) + logUniform(own, ...EMBRYO_TIME);
    const share = logUniform(own, ...EMBRYO_SHARE);
    if (!struck || time >= ws.star!.age) continue;
    const left = drawOutcome(b, share, purposeRng(rng, b.id, 'impact-outcome'));
    giantImpacts[b.id] = { time, share, ...left };
    addEntries(history, b.id, [
      { stage: 'bombardment', time, event: 'giant-impact', data: { share, ...left } },
    ]);
  }
  return { ...ws, giantImpacts, history };
}

// ---- Basins (S16c-38) -----------------------------------------------------------------------------

/** A planet with a solid surface, sub-Neptunes' cores among them (stage 6 may strip their envelopes). */
const isSolid = (b: WorkingBody) =>
  b.kind === 'rocky' || b.kind === 'icy' || b.kind === 'sub-neptune';

/**
 * Every solid planet's and large moon's bombardment, at the size of its solids: its rate, when its
 * crust could first keep a crater, its number of basins since, and the largest, dated
 * (`<body>/impacts`). A body that melted through waits `CRUST_DELAY` after it settled, or after the
 * embryo that struck it.
 */
export function strikeBodies(ws: WorkingSystem, rng: Rng): WorkingSystem {
  const { star, disk } = ws;
  if (!star || !disk || !ws.impactRate) throw new Error('strikeBodies: the rate is not set yet');
  const inBelt = (ws.belts.some((b) => b.group === 'inner-belt') ? ws.smallBodies : [])
    .filter((b) => b.group === 'inner-belt')
    .reduce((sum, b) => sum + totalMass(b.mass), 0);
  const impactRate = { ...ws.impactRate, asteroids: inBelt / SOLAR_BELT };
  const belt = ws.belts.find((b) => b.group === 'inner-belt');
  const innerEdge = belt ? belt.outer : disk.iceLines.water;

  const bombarded = { ...ws.bombarded };
  const impacts = { ...ws.impacts };
  const history = { ...ws.history };
  const strike = (
    body: WorkingBody | WorkingMoon,
    a: number,
    radius: number,
    orbitSpeed: number | undefined,
    settled: number,
  ) => {
    const { iron, rock, water, ices } = body.mass;
    const mass = iron + rock + water + ices;
    const radiusKm = radius * EARTH_RADIUS_KM;
    const target: Target = {
      a,
      escapeSpeed: EARTH_ESCAPE_SPEED * Math.sqrt(mass / radius),
      gravity: surfaceGravityOf(mass, radius),
      orbitSpeed,
    };
    const rate = bodyRate(impactRate, target, star.mass, a < innerEdge);
    const icy = (water + ices) / mass >= ICY_SHARE;
    const melt = meltOf(mass, radiusKm, aluminiumHeat(star.earlyHeat, body.formedTime), icy);
    const from = Math.min(star.age, melt === 'full' ? settled + CRUST_DELAY : settled);
    const own = purposeRng(rng, body.id, 'impacts');
    const widest = widestCrater(target, radiusKm, star.mass);
    const { count, largest } = drawBasins(own, rate, radiusKm, widest, from, star.age);
    const speed = hitSpeed(target, star.mass);
    bombarded[body.id] = { rate, from, basins: count, speed, starMass: star.mass, widest };
    if (count === 0) return;
    impacts[body.id] = largest;
    addEntries(history, body.id, [
      { stage: 'bombardment', time: from, event: 'basins-kept', data: { basins: count } },
      ...largest.map(({ time, craterKm }): HistoryEntry => ({
        stage: 'bombardment',
        time,
        event: 'large-impact',
        data: { craterKm },
      })),
    ]);
  };

  for (const b of ws.bodies) {
    if (!isSolid(b)) continue;
    const settled = Math.max(settledTime(ws, b), ws.giantImpacts[b.id]?.time ?? 0);
    const now = afterImpact(ws, b);
    strike(now, b.a, coreRadius(now.mass), undefined, settled);
  }
  const planets = new Map(ws.bodies.map((b) => [b.id, afterImpact(ws, b)]));
  for (const m of ws.moons) {
    if ((totalMass(m.mass) * GM_EARTH) / G < MAJOR_MASS_THRESHOLD_KG) continue;
    const planet = planets.get(m.planetId)!;
    const orbitSpeed = Math.sqrt((GM_EARTH * totalMass(planet.mass)) / (m.a * AU_KM));
    strike(m, planet.a, smallRadiusKm(m.mass) / EARTH_RADIUS_KM, orbitSpeed, settledTime(ws, m));
  }
  return { ...ws, impactRate, bombarded, impacts, history };
}

// ---- The stage ----------------------------------------------------------------------------------

/**
 * The steps in order (S14-1), each given the stage's stream and forking its bodies' from it: the
 * embryos before the moons they may make, tilts once a planet has or lacks a large moon (S16c-28), the
 * basins once the moons and belts are made, and last the strays, fitted to the rate that set.
 */
const STEPS: readonly ((ws: WorkingSystem, rng: Rng) => WorkingSystem)[] = [
  setRate,
  deliverWater,
  strikePlanets,
  addMoons,
  (ws, rng) => unsteadyTilts(ws, rng, ws.star!),
  addSmallBodies,
  strikeBodies,
  fitStrays,
];

/** Stage 5. Needs `star`, `disk` and the planets as migration left them. */
export function bombardmentStage(ws: WorkingSystem, rng: Rng): WorkingSystem {
  return STEPS.reduce((acc, step) => step(acc, rng), ws);
}
