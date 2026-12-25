/**
 * Physical properties that follow from a body's mass and ingredients (S13-22).
 *
 * Radius, in three regimes. The exponents were checked against Chen & Kipping (2017,
 * "Forecaster"): R ∝ M^0.279 below ~2 M⊕, M^0.589 for Neptunian worlds, M^−0.044 for Jovian.
 * Their Neptunian and Jovian normalisations include inflated hot Jupiters and give ~4.3 R⊕ at
 * 17 M⊕ and ~14 R⊕ near Saturn's mass, so the curves here are anchored to Neptune and Jupiter
 * instead. The solid regime is Zeng et al. (2016): R = (1.07 − 0.21 × core mass fraction) ×
 * M^(1/3.7), so Earth comes out at 1 R⊕ and an iron-rich world smaller; ice puffs it up, to
 * about 1.25× at half ice and 1.5× all ice.
 *
 * Moons and small bodies take their radius from a density instead (S14-21): the planets' curve is
 * fitted to worlds of around an Earth mass, and would make a 10¹⁹ kg body about 450 kg/m³.
 *
 * Rotation and atmospheres come with the conversion (S13-23, S13-24).
 */

import { G } from '../../foundation/math/units';
import { MAJOR_MASS_THRESHOLD_KG } from '../../model/system/body';
import { EARTH_MASSES_PER_SUN } from './spacing';
import type { Ingredient } from './types';

/** The Sun's GM, km³/s². */
export const GM_SUN = 1.327_124_400_18e11;
/** Earth's GM, km³/s², consistent with `EARTH_MASSES_PER_SUN`. */
export const GM_EARTH = GM_SUN / EARTH_MASSES_PER_SUN;

/** Earth's mean radius, km. */
export const EARTH_RADIUS_KM = 6371;
/** Earth's mean density, g/cm³. */
export const EARTH_DENSITY = 5.514;

/** Solid worlds (Zeng et al. 2016): R⊕ = (1.07 − 0.21 CMF) × M^SOLID_EXPONENT. */
export const SOLID_EXPONENT = 1 / 3.7;
/** How much ice widens a solid world, per unit ice fraction. */
export const ICE_PUFF = 0.5;
/** Neptunian worlds: R ∝ M^0.589 (Chen & Kipping 2017), through Neptune (17.15 M⊕, 3.88 R⊕). */
export const NEPTUNIAN_EXPONENT = 0.589;
const NEPTUNE = { mass: 17.15, radius: 3.88 } as const;
/** Jovian worlds: R ∝ M^−0.044 (Chen & Kipping 2017), through Jupiter (317.8 M⊕, 11.21 R⊕). */
export const JOVIAN_EXPONENT = -0.044;
const JUPITER = { mass: 317.8, radius: 11.21 } as const;

/** Above this share of gas, a body has a thick envelope and follows the gaseous curves. */
export const ENVELOPE_GAS_FRACTION = 0.02;

export type Composition = Readonly<Record<Ingredient, number>>;

export function totalMass(m: Composition): number {
  return m.iron + m.rock + m.water + m.ices + m.gas;
}

/** A solid world's radius in R⊕, from its mass (M⊕), iron share of its rock and its ice share. */
export function solidRadius(mass: number, coreFraction: number, iceFraction: number): number {
  return (1.07 - 0.21 * coreFraction) * mass ** SOLID_EXPONENT * (1 + ICE_PUFF * iceFraction);
}

/** A Neptune-like world's radius in R⊕. */
export function neptunianRadius(mass: number): number {
  return NEPTUNE.radius * (mass / NEPTUNE.mass) ** NEPTUNIAN_EXPONENT;
}

/** A gas giant's radius in R⊕: the Neptunian curve until it meets the nearly flat Jovian one. */
export function giantRadius(mass: number): number {
  return Math.min(neptunianRadius(mass), JUPITER.radius * (mass / JUPITER.mass) ** JOVIAN_EXPONENT);
}

/** Radius in Earth radii from mass by ingredient (S13-22). */
export function radiusOf(m: Composition): number {
  const total = totalMass(m);
  if (!(total > 0)) return 0;
  if (m.gas / total >= ENVELOPE_GAS_FRACTION) {
    // A thin envelope (an ice giant) follows Neptune; a thick one the giant curve.
    return m.gas / total >= 0.5 ? giantRadius(total) : neptunianRadius(total);
  }
  const metal = m.iron + m.rock;
  const coreFraction = metal > 0 ? m.iron / metal : 0;
  const iceFraction = (m.water + m.ices) / total;
  return solidRadius(total, coreFraction, iceFraction);
}

// ---- Moons and small bodies (S14-21) ------------------------------------------------------------

/** The density of each solid ingredient, g/cm³. Moons and small bodies hold no gas. */
export const INGREDIENT_DENSITY: Readonly<Record<Exclude<Ingredient, 'gas'>, number>> = {
  iron: 7.8,
  rock: 3.3,
  water: 0.95,
  ices: 1.0,
};
/** Bodies under the major-body mass (10¹⁹ kg) are rubble, with this share of empty space. */
export const RUBBLE_POROSITY = 0.2;

const KG_PER_EARTH_MASS = GM_EARTH / G;
const KG_PER_KM3 = 1e12; // of 1 g/cm³

/** The solid volume of `m`, km³, without any empty space. */
function solidVolumeKm3(m: Composition): number {
  const d = INGREDIENT_DENSITY;
  const parts = m.iron / d.iron + m.rock / d.rock + m.water / d.water + m.ices / d.ices;
  return (parts * KG_PER_EARTH_MASS) / KG_PER_KM3;
}

/** A moon's or small body's radius, km, from its mass by ingredient in M⊕ (S14-21). */
export function smallRadiusKm(m: Composition): number {
  const rubble = totalMass(m) * KG_PER_EARTH_MASS < MAJOR_MASS_THRESHOLD_KG;
  const volume = solidVolumeKm3(m) / (rubble ? 1 - RUBBLE_POROSITY : 1);
  return Math.cbrt((3 * volume) / (4 * Math.PI));
}

/**
 * The inverse of `smallRadiusKm`: the mass by ingredient, M⊕, of a body of this radius and make-up
 * (`makeUp` in any unit; only its proportions count). A body too light to be solid is rubble.
 */
export function smallMassOf(makeUp: Composition, radiusKm: number): Record<Ingredient, number> {
  const volume = (4 / 3) * Math.PI * radiusKm ** 3;
  const solid = volume / solidVolumeKm3(makeUp);
  const rubble = totalMass(makeUp) * solid * KG_PER_EARTH_MASS < MAJOR_MASS_THRESHOLD_KG;
  return scaleMass(makeUp, solid * (rubble ? 1 - RUBBLE_POROSITY : 1));
}

/** Every ingredient times `factor`. */
export function scaleMass(m: Composition, factor: number): Record<Ingredient, number> {
  return {
    iron: m.iron * factor,
    rock: m.rock * factor,
    water: m.water * factor,
    ices: m.ices * factor,
    gas: m.gas * factor,
  };
}

/** Bulk density in g/cm³, from mass in M⊕ and radius in R⊕. */
export function densityOf(mass: number, radius: number): number {
  return (EARTH_DENSITY * mass) / radius ** 3;
}

/** Surface gravity relative to Earth's, from mass in M⊕ and radius in R⊕. */
export function surfaceGravityOf(mass: number, radius: number): number {
  return mass / radius ** 2;
}
