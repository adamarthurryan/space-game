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
 * What an icy body loses goes into `lost` (S16c-5), so its mass, radius, gravity and escape speed
 * fall with it (`bulkOf`). Pure; draws nothing.
 */

import { G as G_KM, SECONDS_PER_JULIAN_YEAR } from '../../../foundation/math/units';
import { EARTH_RADIUS_KM, GM_EARTH } from '../physical';
import {
  ESCAPE_MAX,
  ESCAPE_TIME,
  GAS_GONE,
  pressureOf,
  saturationPressure,
  shorelineRatio,
  steamOf,
  TRIPLE_PRESSURE,
  WATER_GONE,
  WATER_LOSS_TIME,
  type Crossing,
  type ProcessResult,
} from './processes';
import {
  EARTH_OCEAN,
  isGiant,
  startOf,
  type BodyFixed,
  type BodyStateValues,
  type StepContext,
} from './state';

// Nothing imported from `processes.ts` is read at the top level here, and `iceLoss` is a function
// declaration, since the two modules import each other.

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
 * shoreline (`shore`, per year) take it from the air; when all of it is vapour, `floor` (per year)
 * also takes it (sunlight breaking up steam, `WATER_LOSS_TIME`).
 */
function escapeOf(
  stock: number,
  pBar: number,
  supply: number,
  molecule: number,
  t: number,
  body: { area: number; g: number; lambda: number; dtYears: number; shore: number; floor: number },
): number {
  const { area, g, lambda, dtYears, shore, floor } = body;
  const held = (pBar * PA_PER_BAR * area) / g;
  if (!(held < stock)) {
    // All of it is vapour: it falls by e at the escape's rate over what there is.
    if (lambda < BLOWOFF_LAMBDA) return stock;
    const all = (stock * g) / area / PA_PER_BAR;
    const jeans = lambda < JEANS_SAFE_LAMBDA ? jeansFlux(all, molecule, t, g, lambda) : 0;
    const rate = (jeans * area * SECONDS_PER_JULIAN_YEAR) / stock + shore + floor;
    return stock * -Math.expm1(-rate * dtYears);
  }
  if (lambda < BLOWOFF_LAMBDA) return Math.min(stock, supply);
  const jeans =
    lambda < JEANS_SAFE_LAMBDA
      ? jeansFlux(pBar, molecule, t, g, lambda) * area * dtYears * SECONDS_PER_JULIAN_YEAR
      : 0;
  return Math.min(stock, supply, jeans + held * shore * dtYears);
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
  c: StepContext,
): ProcessResult | undefined {
  if (!ownVapour(s, f) || !(f.radius > 0)) return undefined;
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
      floor: state === 'vapour' ? 1 / WATER_LOSS_TIME : 0,
    });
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
      floor: 0,
    });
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

  const air = { ...s.air };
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
  if (steam >= GAS_GONE) air.water = steam;
  else delete air.water;
  const airChanged = air.water !== s.air.water;
  if (lostWater === 0 && lostIces === 0 && !airChanged) return undefined;

  const set: Partial<BodyStateValues> = {};
  if (airChanged) set.air = air;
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

  const icesLeft = icy && f.ingredients.ices > 0 && !icesGone;
  if (waterGone) {
    const changes: Partial<BodyStateValues> = { ...set, water: 0, waterState: 'none' };
    if (s.wetYears > 0) changes.driedAt = c.time;
    if (s.subsurfaceOcean) changes.subsurfaceOcean = false;
    const crossing: Crossing = { id: icy && !icesLeft ? 'ice-gone' : 'water-lost', changes };
    return { crossed: [crossing] };
  }
  if (icesGone && !(s.water > 0)) return { crossed: [{ id: 'ice-gone', changes: set }] };
  return { set };
}
