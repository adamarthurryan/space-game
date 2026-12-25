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
 * Rotation and atmospheres come with the conversion (S13-23, S13-24).
 */

import type { Ingredient } from './types';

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

/** Bulk density in g/cm³, from mass in M⊕ and radius in R⊕. */
export function densityOf(mass: number, radius: number): number {
  return (EARTH_DENSITY * mass) / radius ** 3;
}

/** Surface gravity relative to Earth's, from mass in M⊕ and radius in R⊕. */
export function surfaceGravityOf(mass: number, radius: number): number {
  return mass / radius ** 2;
}
