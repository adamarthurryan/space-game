/**
 * Ices in a vacuum, and which bodies hold their vapour (S16c-14, S16c-15 in planning/sprint-16c.md;
 * the study note's B1 to B3, planning/notes/body-diversity.md).
 *
 * - **Its own vapour decides** (`ownVapour`) the water of a body with a surface whose other air is
 *   thinner than water's triple point (611 Pa), so that no air can hold liquid water on it: ice turns
 *   to vapour by its vapour pressure (Murphy & Koop 2005), and a sea can stand only under its own
 *   steam. Under thicker air, `water` in `processes.ts` works as before.
 * - **Ice loss** (`iceLoss`, a process after `water`, at the step's own temperature): ice sublimates at the Hertz–Knudsen
 *   flux, p_vap(T)·√(m / 2πkT), over the whole surface, slowed by `LAG_FACTOR` (`MIXED_LAG_FACTOR`
 *   for a body whose rock and ice never separated) once `LAG_DEPTH` of ice has gone and left a lag
 *   of rock on top. What leaves is the smaller of that and what can escape: everything under
 *   `BLOWOFF_LAMBDA`, Jeans escape up to `JEANS_SAFE_LAMBDA`, and past the cosmic shoreline the
 *   vapour in the air at its rate. The rest stays, as air at the vapour pressure. The `ices`
 *   ingredient goes the same way at its own lower limit (`ICES_SCALE`), but its vapour stays out of
 *   the air (step 5's `iceOutgassing` makes air from ices).
 * - **Steam** (S16c-15): `jeansLambda` for each gas, read by `keepingAir` too. A body that holds
 *   steam and has water enough to fill its air to the saturation pressure keeps a sea under it when
 *   over 273 K (`waterStateOf`): a thaw near a red giant.
 *
 * - **Air from ices** (S16c-16, the study note's A3): `iceOutgassing`, a process after `volcanism`,
 *   turns an icy body's ammonia into nitrogen while its heat is over `ICE_OUTGAS_HEAT`, and at each
 *   large impact; the shoreline and Jeans escape in `keepingAir`, and freezing out, decide what stays.
 * - **Methane today** (S16c-16, S16c-7): `methaneToday`, a draw by duty cycle at the present day
 *   only, on a body with methane in its ices under thick air.
 *
 * What an icy body loses goes into `lost` (S16c-5), so its mass, radius, gravity and escape speed
 * fall with it (`bulkOf`). Pure; only `methaneToday` draws, from the stream it is given.
 */

import { next, type Rng } from '../../../foundation/math/rng';
import { G as G_KM, SECONDS_PER_JULIAN_YEAR } from '../../../foundation/math/units';
import { EARTH_RADIUS_KM, GM_EARTH } from '../physical';
import {
  ESCAPE_MAX,
  hasSurface,
  ESCAPE_TIME,
  GAS_GONE,
  pressureOf,
  ROCK_FLOOR_PRESSURE,
  saturationPressure,
  shorelineRatio,
  steamGoneAfter,
  steamLeft,
  steamOf,
  TRIPLE_PRESSURE,
  WATER_GONE,
  type Crossing,
  type ProcessResult,
  type Step,
} from './processes';
import { vapourPressureOf } from './condense';
import type { BodyStateValues } from '../../../model/system/record';
import { EARTH_OCEAN, isGiant, startOf, type BodyFixed, type StepContext } from './state';

// Nothing imported from `processes.ts` is read at the top level here, and `iceLoss` and
// `iceOutgassing` are function declarations, since the two modules import each other.

/** Boltzmann's constant, J/K. */
export const BOLTZMANN = 1.380649e-23;
/** The atomic mass unit, kg. */
const AMU = 1.66053907e-27;
/** A water molecule, kg. */
export const WATER_MOLECULE = 18.015 * AMU;
/**
 * A molecule of the `ices` ingredient, kg: ammonia's, the lightest of its common ices but methane
 * and the last of them to go (`ICES_SCALE`).
 */
export const ICES_MOLECULE = 17.031 * AMU;
/**
 * Under this Jeans parameter, λ = v_esc² m / 2kT, a gas escapes as fast as it is made: blow-off
 * (S16c-15; Catling & Kasting 2017, "Atmospheric Evolution on Inhabited and Lifeless Worlds",
 * chapter 5, where hydrodynamic escape takes over from about 2 to 3).
 */
export const BLOWOFF_LAMBDA = 3;
/**
 * Over this, Jeans escape is negligible over the age of a system (S16c-15): the gas is kept, but for
 * the cosmic shoreline. Earth's nitrogen is at about 700, a Ganymede's steam at 273 K at about 30.
 */
export const JEANS_SAFE_LAMBDA = 30;
/** A gas molecule's collision cross-section, m², for the exobase's density (Chamberlain & Hunten 1987). */
export const COLLISION_CROSS_SECTION = 2e-19;
/**
 * Ice, m of global layer, that goes at the bare rate before the rock it leaves behind covers what
 * is left (S16c-14): a lag of dust a metre or so thick, as over Ceres's buried ice (Schorghofer
 * 2008, "The lifetime of ice on main belt asteroids", ApJ 682, 697).
 */
export const LAG_DEPTH = 10;
/**
 * Under the lag, the sublimation is slowed to this share (S16c-14): vapour has to diffuse through
 * the dust. For a body whose rock and ice separated (or a frozen sea on rock), whose ice is nearly
 * clean. To tune.
 */
export const LAG_FACTOR = 1e-2;
/**
 * The same for a body whose rock and ice never separated (S16c-13), whose rock gathers at the
 * surface as the ice goes, as on Callisto and Ceres. With it a Ceres at 2.8 AU (≈ 155 K here) keeps
 * nearly all of its ice for 4.5 Gyr. To tune.
 */
export const MIXED_LAG_FACTOR = 1e-4;
/** Ice, kg/m³. */
export const ICE_DENSITY = 920;
/**
 * The `ices` ingredient sublimates at temperature T as water ice does at T × this (S16c-14): the
 * ratio of the deposit rules' `AIRLESS_ICE_LIMIT` for water (165 K) and ammonia (100 K), the last of
 * the `ices` to go, so at its limit it is as safe as water ice at water's. The ices' mix is not known
 * to stage 6 before step 5 of sprint 16c (`iceMix`).
 */
export const ICES_SCALE = 165 / 100;
/**
 * A step's loss under this share of what is there is none (S16c-14): it keeps the bodies that lose
 * nothing that matters (cold ones, and large ones whose vapour can't escape) to the bit.
 */
export const LOSS_FLOOR = 1e-6;

/** Water ice's triple point, K: no ice above it. */
const ICE_TRIPLE = 273.16;
const EARTH_G = 9.80665;
const KG_PER_EARTH_MASS = GM_EARTH / G_KM;
const PA_PER_BAR = 1e5;

/**
 * Water ice's vapour pressure, bar, at `t` K (Murphy & Koop 2005, "Review of the vapour pressures of
 * ice and supercooled water for atmospheric applications", QJRMS 131, 1539, eq. 7; fitted above
 * 110 K, and the same form below). Held at its triple point above it.
 */
export function vapourPressureIce(t: number): number {
  const T = Math.min(t, ICE_TRIPLE);
  if (!(T > 0)) return 0;
  return Math.exp(9.550426 - 5723.265 / T + 3.53068 * Math.log(T) - 0.00728332 * T) / PA_PER_BAR;
}

/** Jeans's escape parameter, λ = v_esc² m / 2kT, for a molecule of `molecule` kg (S16c-15). */
export function jeansLambda(escapeSpeedKmS: number, molecule: number, t: number): number {
  if (!(t > 0)) return Infinity;
  const v = escapeSpeedKmS * 1000;
  return (v * v * molecule) / (2 * BOLTZMANN * t);
}

/** The Hertz–Knudsen flux, kg/m²/s, off a surface whose vapour pressure is `pBar` at `t` K. */
export function hertzKnudsen(pBar: number, molecule: number, t: number): number {
  if (!(pBar > 0) || !(t > 0)) return 0;
  return pBar * PA_PER_BAR * Math.sqrt(molecule / (2 * Math.PI * BOLTZMANN * t));
}

/**
 * Jeans escape, kg/m²/s, of a gas of `pBar` at the surface at `t` K, on a body of surface gravity
 * `g` m/s² where its Jeans parameter is `lambda`: m n v₀ (1 + λ) e^−λ / 2√π, with n the density at
 * the exobase, or at the ground if the air is too thin to have one (Chamberlain & Hunten 1987,
 * "Theory of Planetary Atmospheres"; Catling & Kasting 2017, chapter 5). An isothermal air.
 */
export function jeansFlux(
  pBar: number,
  molecule: number,
  t: number,
  g: number,
  lambda: number,
): number {
  if (!(pBar > 0) || !(t > 0) || !(g > 0)) return 0;
  const kT = BOLTZMANN * t;
  // The exobase's pressure: one collision cross-section's worth of gas above it, m g / σ.
  const exobase = (molecule * g) / COLLISION_CROSS_SECTION;
  const n = Math.min(pBar * PA_PER_BAR, exobase) / kT;
  const v0 = Math.sqrt((2 * kT) / molecule);
  return ((molecule * n * v0) / (2 * Math.sqrt(Math.PI))) * (1 + lambda) * Math.exp(-lambda);
}

/**
 * A gas's pressure, bar, after `dtYears` of Jeans escape from `pBar` (S16c-15), at the rate of
 * `jeansFlux` as it falls: a steady fall while the air has an exobase, then a fall by e every scale
 * height over the escape speed.
 */
export function jeansLeft(
  pBar: number,
  molecule: number,
  t: number,
  g: number,
  lambda: number,
  dtYears: number,
): number {
  if (!(pBar > 0) || !(g > 0)) return pBar;
  const dt = dtYears * SECONDS_PER_JULIAN_YEAR;
  const p = pBar * PA_PER_BAR;
  const exobase = (molecule * g) / COLLISION_CROSS_SECTION;
  const kT = BOLTZMANN * t;
  const v0 = Math.sqrt((2 * kT) / molecule);
  const vJ = (v0 / (2 * Math.sqrt(Math.PI))) * (1 + lambda) * Math.exp(-lambda);
  // Per second: the escape speed's share of a scale height, kT / m g.
  const rate = (vJ * molecule * g) / kT;
  if (!(rate > 0)) return pBar;
  let left: number;
  if (p > exobase) {
    const steady = (p - exobase) / (exobase * rate);
    left = dt <= steady ? p - exobase * rate * dt : exobase * Math.exp(-rate * (dt - steady));
  } else left = p * Math.exp(-rate * dt);
  return left / PA_PER_BAR;
}

/**
 * Whether a body's own vapour decides the fate of its water (S16c-14): it has a surface, no envelope,
 * no runaway greenhouse, and its other air is under water's triple point, so no air can hold liquid
 * water on it.
 */
export function ownVapour(s: Readonly<BodyStateValues>, f: BodyFixed): boolean {
  return (
    !isGiant(f) &&
    s.envelope <= 0 &&
    !s.runaway &&
    pressureOf(s.air) - (s.air.water ?? 0) < TRIPLE_PRESSURE
  );
}

/** Whether a body holds water vapour at `t` K at all (S16c-15): not blown off. */
export const holdsSteam = (f: Pick<BodyFixed, 'escapeSpeed'>, t: number): boolean =>
  jeansLambda(f.escapeSpeed, WATER_MOLECULE, t) >= BLOWOFF_LAMBDA;

/**
 * Kilograms of ice that sublimate over `dt` seconds at `rate` kg/m²/s over `area` m², the first
 * `depth` m of global layer at the bare rate, the rest under the lag (`factor`).
 */
function lagged(rate: number, area: number, dt: number, depth: number, factor: number): number {
  if (!(rate > 0)) return 0;
  const bare = depth > 0 ? (depth * ICE_DENSITY) / rate : 0;
  if (bare >= dt) return rate * dt * area;
  return (Math.max(0, depth) * ICE_DENSITY + rate * factor * (dt - bare)) * area;
}

/**
 * Kilograms of one volatile (`stock` kg) that leave a body in a step (S16c-14, S16c-15). Its vapour
 * in the air is `pBar` (Infinity for all of it); `supply` is what can sublimate (kg; Infinity for a
 * liquid or for vapour). Under `BLOWOFF_LAMBDA` all the vapour made leaves; else Jeans escape and the
 * shoreline (`shore`, per year) take it from the air; when all of it is vapour, `split` kg have already
 * gone, broken up by sunlight (`steamLeft`, S16c-42), and Jeans escape takes from the rest. The
 * shoreline, itself a measure of what XUV drives off, then counts for nothing more: by the energy
 * limit a deep layer of steam outlasts the thin air it was drawn for. More than `stock` when it would
 * have gone before the step's end.
 */
function escapeOf(
  stock: number,
  pBar: number,
  supply: number,
  molecule: number,
  t: number,
  body: { area: number; g: number; lambda: number; dtYears: number; shore: number; split: number },
): number {
  const { area, g, lambda, dtYears, shore, split } = body;
  const held = (pBar * PA_PER_BAR * area) / g;
  if (!(held < stock)) {
    // All of it is vapour: it falls by e at the escape's rate over what there is.
    if (lambda < BLOWOFF_LAMBDA) return stock;
    const rest = stock - split;
    if (!(rest > 0)) return stock;
    const all = (rest * g) / area / PA_PER_BAR;
    const jeans = lambda < JEANS_SAFE_LAMBDA ? jeansFlux(all, molecule, t, g, lambda) : 0;
    const rate = (jeans * area * SECONDS_PER_JULIAN_YEAR) / rest;
    return split + rest * -Math.expm1(-rate * dtYears);
  }
  if (lambda < BLOWOFF_LAMBDA) return supply;
  const jeans =
    lambda < JEANS_SAFE_LAMBDA
      ? jeansFlux(pBar, molecule, t, g, lambda) * area * dtYears * SECONDS_PER_JULIAN_YEAR
      : 0;
  return Math.min(supply, jeans + held * shore * dtYears);
}

/**
 * Ice loss (S16c-14, S16c-15): on a body whose own vapour decides its water (`ownVapour`), its water
 * (ice, a sea under its own steam, or steam) and an icy body's `ices` leave at the pace above; the
 * air holds the water's vapour pressure (none when blown off). An icy body's losses go into `lost`
 * (S16c-5). The last of the water gone is logged, `ice-gone` when the ices have gone too.
 */
export function iceLoss(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  whole: StepContext,
  step?: Step,
): ProcessResult | undefined {
  if (!ownVapour(s, f) || !(f.radius > 0)) return undefined;
  // From when its water turned to what it is now, if that was in this step.
  const since = Math.max(whole.time - whole.dt, step?.dates.waterState ?? 0);
  const c = since > whole.time - whole.dt ? { ...whole, dt: whole.time - since } : whole;
  const start = startOf(f);
  const icy = start.icy;
  const icesKg = icy && s.waterState !== 'liquid' ? f.ingredients.ices * KG_PER_EARTH_MASS : 0;
  if (!(s.water > 0) && !(icesKg > 0)) return undefined;

  const t = s.surfaceTemperature;
  const radiusM = f.radius * EARTH_RADIUS_KM * 1000;
  const area = 4 * Math.PI * radiusM * radiusM;
  const g = f.gravity * EARTH_G;
  const dt = c.dt * SECONDS_PER_JULIAN_YEAR;
  const x = shorelineRatio(f, c.fluence);
  const shore = x > 1 ? Math.min(ESCAPE_MAX, x - 1) / ESCAPE_TIME : 0;
  // The lag: an icy body's ice goes at the bare rate for its first `LAG_DEPTH`; other bodies' ice
  // lies in rocky ground from the start.
  const goneKg = ((s.lost.water ?? 0) + (s.lost.ices ?? 0)) * KG_PER_EARTH_MASS;
  let depth = icy ? LAG_DEPTH - goneKg / (area * ICE_DENSITY) : 0;
  const factor = s.layering === 'mixed' ? MIXED_LAG_FACTOR : LAG_FACTOR;

  // Water.
  const waterKg = s.water * EARTH_OCEAN * KG_PER_EARTH_MASS;
  const lambda = jeansLambda(f.escapeSpeed, WATER_MOLECULE, t);
  const state = s.waterState;
  let lostWater = 0;
  /** The share of the step after which the last of each went, by its pace (step 16b of sprint 16c). */
  let waterAfter = 0;
  let icesAfter = 0;
  if (waterKg > 0) {
    const pBar =
      state === 'ice'
        ? vapourPressureIce(t)
        : state === 'liquid'
          ? saturationPressure(t)
          : Infinity;
    const supply =
      state === 'ice'
        ? lagged(hertzKnudsen(pBar, WATER_MOLECULE, t), area, dt, depth, factor)
        : Infinity;
    lostWater = escapeOf(waterKg, pBar, supply, WATER_MOLECULE, t, {
      area,
      g,
      lambda,
      dtYears: c.dt,
      shore,
      split:
        state === 'vapour'
          ? (s.water - steamLeft(s.water, s, f, c)) * EARTH_OCEAN * KG_PER_EARTH_MASS
          : 0,
    });
    // Ice goes evenly; steam at once (blow-off), by sunlight, or by a share of what is left.
    const left = waterKg - lostWater;
    const spare = waterKg - WATER_GONE * EARTH_OCEAN * KG_PER_EARTH_MASS;
    if (state !== 'vapour') waterAfter = spare / lostWater;
    else if (lambda < BLOWOFF_LAMBDA) waterAfter = 0;
    else if (left > 0) waterAfter = Math.log(s.water / WATER_GONE) / Math.log(waterKg / left);
    else waterAfter = steamGoneAfter(s.water, s, f, c);
    lostWater = Math.min(lostWater, waterKg);
    if (lostWater < LOSS_FLOOR * waterKg) lostWater = 0;
    if (state === 'ice') depth -= lostWater / (area * ICE_DENSITY);
  }

  // The ices, at their own lower limit (`ICES_SCALE`), out of the air.
  let lostIces = 0;
  if (icesKg > 0) {
    const scaled = t * ICES_SCALE;
    const pBar = scaled >= ICE_TRIPLE ? Infinity : vapourPressureIce(scaled);
    const supply = lagged(hertzKnudsen(pBar, ICES_MOLECULE, t), area, dt, depth, factor);
    lostIces = escapeOf(icesKg, pBar, supply, ICES_MOLECULE, t, {
      area,
      g,
      lambda: jeansLambda(f.escapeSpeed, ICES_MOLECULE, t),
      dtYears: c.dt,
      shore,
      split: 0,
    });
    const spare = icesKg - WATER_GONE * EARTH_OCEAN * KG_PER_EARTH_MASS;
    icesAfter = lostIces === icesKg ? 0 : spare / lostIces;
    lostIces = Math.min(icesKg, lostIces);
    if (lostIces < LOSS_FLOOR * icesKg) lostIces = 0;
  }

  // What is left, and the vapour the air holds.
  let water = s.water - lostWater / (EARTH_OCEAN * KG_PER_EARTH_MASS);
  const waterGone = s.water > 0 && water < WATER_GONE;
  if (waterGone) {
    lostWater = waterKg;
    water = 0;
  }
  const icesGone = icesKg > 0 && icesKg - lostIces < WATER_GONE * EARTH_OCEAN * KG_PER_EARTH_MASS;
  if (icesGone) lostIces = icesKg;

  let steam = 0;
  if (water > 0 && lambda >= BLOWOFF_LAMBDA) {
    const most = steamOf(water, f);
    steam =
      state === 'ice'
        ? Math.min(vapourPressureIce(t), most)
        : state === 'liquid'
          ? Math.min(saturationPressure(t), most)
          : most;
  }
  const airChanged = (steam >= GAS_GONE ? steam : undefined) !== s.air.water;
  if (lostWater === 0 && lostIces === 0 && !airChanged) return undefined;

  const set: Partial<BodyStateValues> = {};
  if (airChanged) {
    const air = { ...s.air };
    if (steam >= GAS_GONE) air.water = steam;
    else delete air.water;
    set.air = air;
  }
  if (icy && (lostWater > 0 || lostIces > 0)) {
    const lost = { ...s.lost };
    if (lostWater > 0) lost.water = (lost.water ?? 0) + lostWater / KG_PER_EARTH_MASS;
    if (lostIces > 0) lost.ices = (lost.ices ?? 0) + lostIces / KG_PER_EARTH_MASS;
    // All of an ingredient gone is all of it, to the bit: an icy body's water is all at its surface.
    if (waterGone) lost.water = start.ingredients.water;
    if (icesGone) lost.ices = start.ingredients.ices;
    set.lost = lost;
  }
  if (lostWater > 0) set.water = water;

  const floor = step?.floor ?? since;
  const dated = (share: number) => Math.max(floor, since + c.dt * Math.min(1, Math.max(0, share)));
  const icesLeft = icy && f.ingredients.ices > 0 && !icesGone;
  if (waterGone) {
    const changes: Partial<BodyStateValues> = { ...set, water: 0, waterState: 'none' };
    const goneAt = dated(Math.max(waterAfter, icesGone ? icesAfter : 0));
    if (s.wetYears > 0) changes.driedAt = dated(waterAfter);
    if (s.subsurfaceOcean) changes.subsurfaceOcean = false;
    const id = icy && !icesLeft ? 'ice-gone' : 'water-lost';
    const crossing: Crossing = { id, changes, time: goneAt };
    return { crossed: [crossing] };
  }
  if (icesGone && !(s.water > 0))
    return { crossed: [{ id: 'ice-gone', changes: set, time: dated(icesAfter) }] };
  return { set };
}

// ---- Air from ices (S16c-16) -----------------------------------------------------------------------

/**
 * Nitrogen made from ammonia, as a share of the body's ammonia per Gyr per unit of heat over
 * `ICE_OUTGAS_HEAT` (S16c-16). Titan's nitrogen came from ammonia ice, not from rock: its ¹⁴N/¹⁵N and
 * the lack of primordial argon say so (Niemann et al. 2005, Nature 438, 779), and it was turned into
 * N₂ by sunlight in an early warm air (Atreya, Donahue and Kuhn 1978, Science 201, 611) or by heat
 * inside (Glein 2015, Icarus 250, 570), mostly early, while the rock's heat of accretion and decay
 * was high. Set so that a hand-made Titan (`ices.test.ts`) keeps 1 to 2 bar at 4.5 Gyr. Includes
 * the mass ratio of N₂ to the ammonia it came from (28/34). To tune.
 */
export const AMMONIA_TO_N2 = 0.25;
/**
 * Heat, relative to Earth's interior heat today, over which an icy body's ammonia reaches its surface
 * as nitrogen (S16c-16). The rock's early heat (about 0.3 to 0.8 for a large icy moon, step 3's note)
 * is over it for the first one to two billion years, so the nitrogen comes early, as Titan's is
 * thought to have. To tune.
 */
export const ICE_OUTGAS_HEAT = 0.1;
/**
 * Nitrogen made by each large impact, as a share of the body's ammonia (S16c-16): the shock of an
 * impact turns ammonia into N₂ (McKay et al. 1988, Nature 332, 520). Includes N₂'s mass ratio. To tune.
 */
export const IMPACT_N2 = 1e-4;

/** N₂'s mass over that of the ammonia it is made from (2 NH₃ → N₂ + 3 H₂). */
export const N2_PER_AMMONIA = 28.014 / (2 * 17.031);

/**
 * Kilograms of ammonia within reach of an icy body's surface (S16c-16): ammonia's share of its ice
 * (`iceMix`; the `water` and `ices` ingredients left, as the deposits count it), in the ice and water
 * above the high-pressure ices, which lie under a column weighing `ROCK_FLOOR_PRESSURE` (Vance et al.
 * 2018) and seal what is below. All of a Titan's ice is a third of that much; a large icy planet's
 * is a small share. 0 for a body that isn't icy.
 */
export function ammoniaOf(f: BodyFixed): number {
  if (!f.icy || !f.iceMix || !(f.radius > 0) || !(f.gravity > 0)) return 0;
  const iceKg = (f.ingredients.water + f.ingredients.ices) * KG_PER_EARTH_MASS;
  const radiusM = f.radius * EARTH_RADIUS_KM * 1000;
  const reach = (ROCK_FLOOR_PRESSURE * 4 * Math.PI * radiusM * radiusM) / (f.gravity * EARTH_G);
  return Math.min(iceKg, reach) * f.iceMix.ammonia;
}

/** Bar at the surface of `kg` of gas spread over a body (`f.gravity`, `f.radius`). */
function barOf(kg: number, f: Pick<BodyFixed, 'gravity' | 'radius'>): number {
  const radiusM = f.radius * EARTH_RADIUS_KM * 1000;
  return (kg * f.gravity * EARTH_G) / (4 * Math.PI * radiusM * radiusM) / PA_PER_BAR;
}

/**
 * Air from ices (S16c-16), after `volcanism`: on an icy body with a surface, nitrogen from the
 * ammonia within reach (`ammoniaOf`) at `AMMONIA_TO_N2` × ammonia × (heat − `ICE_OUTGAS_HEAT`) per
 * Gyr, plus `IMPACT_N2` of it for each large impact due this step (the impact rule applies them
 * after the processes). It never takes the air's nitrogen past what all that ammonia would make,
 * a stand-in for the reservoir running out, which stage 6 doesn't track. The shoreline, Jeans
 * escape and freezing out (`keepingAir`, after it) decide what stays.
 */
export function iceOutgassing(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  c: StepContext,
): ProcessResult | undefined {
  if (!hasSurface(s, f)) return undefined;
  const ammonia = ammoniaOf(f);
  if (!(ammonia > 0)) return undefined;
  const heat = Math.max(0, s.heat - ICE_OUTGAS_HEAT) * (c.dt / 1e9);
  let impacts = 0;
  for (let k = s.impactsApplied; k < f.impacts.length && f.impacts[k]!.time <= c.time; k++) {
    impacts++;
  }
  const share = AMMONIA_TO_N2 * heat + IMPACT_N2 * impacts;
  if (!(share > 0)) return undefined;
  const now = s.air.nitrogen ?? 0;
  const most = barOf(ammonia * N2_PER_AMMONIA, f);
  const nitrogen = Math.max(now, Math.min(most, now + barOf(share * ammonia, f)));
  if (!(nitrogen > now)) return undefined;
  return { set: { air: { ...s.air, nitrogen } } };
}

// ---- Methane today, by duty cycle (S16c-16, S16c-7) ------------------------------------------------

/** A thick atmosphere, bar (Titan's is 1.5): the deposits' too (`rules/ices.ts`). */
export const THICK_AIR = 0.5;
/**
 * Air, bar, a body needs to keep the methane it resupplies (S16c-16): enough that its
 * `METHANE_SHARE_TODAY` reaches `HAZE_METHANE` and the `methane-air` deposit's 0.01 bar, so hazy,
 * outgassing and the deposit stay one fact. Haze itself needs no thick air: Pluto's forms under
 * 10 µbar (Gladstone et al. 2016, Science 351, aad8866). `THICK_AIR` until sprint 16c's step 8,
 * which left most generated Titans (0.1 to 0.4 bar) without methane.
 */
export const METHANE_AIR_MIN = 0.2;
/**
 * The chance that a body able to resupply its methane is doing so today (S16c-7, S16c-16): methane is
 * broken up by sunlight in 10 to 100 Myr (Atreya et al. 2006, Planet. Space Sci. 54, 1177), so
 * Titan's must be resupplied from inside, perhaps in episodes (Tobie, Lunine and Sotin 2006) whose
 * length is not known. To tune.
 */
export const METHANE_DUTY = 0.5;
/** Methane's share of the air while it is resupplied (S16c-16): Titan's is about 5% at the surface. */
export const METHANE_SHARE_TODAY = 0.05;

/**
 * A large icy body, km of radius, makes methane inside whatever its ices (S16c-16): Triton (1 353),
 * Pluto (1 188) and Eris (1 163), not Charon (606). Titan's methane may come from its interior
 * (Glein 2015, Icarus 250, 570). The deposits' `methane` rule reads it too (`rules/ices.ts`).
 */
export const LARGE_ICY_RADIUS = 1000;

/**
 * The least methane, bar, the ground must be warm enough to leave in the air (step 16b of sprint 16c):
 * the haze's and the `methane-air` deposit's. Colder than about 72 K it freezes out as fast as it comes up.
 */
const METHANE_AIRBORNE = 0.01;

/**
 * Whether a body could be resupplying methane today (S16c-16): icy and frozen, with methane in its ices as the
 * deposits count it (any share in `iceMix`, or a large icy body, `LARGE_ICY_RADIUS`), its `ices`
 * not all lost, under at least `METHANE_AIR_MIN` of air, and not so cold that methane freezes out.
 */
export function canOutgasMethane(s: Readonly<BodyStateValues>, f: BodyFixed): boolean {
  if (!hasSurface(s, f) || !f.icy || !f.iceMix || s.airless || s.waterState !== 'ice') return false;
  const methane = f.iceMix.methane > 0 || f.radius * EARTH_RADIUS_KM >= LARGE_ICY_RADIUS;
  const icesGone = (s.lost.ices ?? 0) > 0 && !(f.ingredients.ices > 0);
  const airborne = vapourPressureOf('methane', s.surfaceTemperature) >= METHANE_AIRBORNE;
  return methane && !icesGone && airborne && pressureOf(s.air) >= METHANE_AIR_MIN;
}

/**
 * Methane at the present day (S16c-16), by duty cycle (S16c-7): a body that `canOutgasMethane` draws
 * one number from `rng` (`<body>/ongoing/methane-outgassing` of stage 6) and is outgassing at
 * `METHANE_DUTY`; its air then holds `METHANE_SHARE_TODAY` methane. Otherwise sunlight has broken
 * its methane up. Returns the air to set, or undefined for no change. A present-day draw only, made
 * after the last step: methane's warming is left out of the history. Stage 6 makes methane nowhere
 * else, so methane in a body's last air means it is outgassing (`presentDay`).
 */
export function methaneToday(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  rng: () => Rng,
): BodyStateValues['air'] | undefined {
  if (!canOutgasMethane(s, f)) return undefined;
  if (!(next(rng()) < METHANE_DUTY)) return undefined;
  const rest = pressureOf(s.air) - (s.air.methane ?? 0);
  const share = (rest * METHANE_SHARE_TODAY) / (1 - METHANE_SHARE_TODAY);
  const most = vapourPressureOf('methane', s.surfaceTemperature);
  return { ...s.air, methane: Math.min(share, most) };
}
