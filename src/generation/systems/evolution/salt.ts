/**
 * An ocean's salt (S16e-8 in planning/sprint-16e.md), kg per kg of water. Draws nothing.
 *
 * Water takes up what dissolves of the rock it meets, and keeps it: salt neither escapes to space with the
 * water nor freezes into the ice. So it is the rock's salt over the water that is liquid today, and an ocean
 * that has shrunk or is mostly frozen is the saltier, up to what water can hold.
 */

import { SALT_MOST } from '../../../model/system/body';
import type { BodyStateValues } from '../../../model/system/record';
import { conductingShell, radiogenicHeat, thickestShell } from './processes';
import {
  EARTH_OCEAN,
  EARTH_ROCK,
  startOf,
  surfaceWater,
  tidalHeatAt,
  type BodyFixed,
} from './state';

/**
 * Salt to the kg of rock on a rocky world: by the Earth's sea, 35 g in each kg of seawater (36 to the kg of
 * water), over the Earth's rock. The Earth's oldest seas were about as salty as today's (Marty et al. 2018,
 * C. R. Geoscience 350, 154), though some have them up to twice as salty (Knauth 1998, Nature 395, 554).
 */
export const ROCK_SALT = (0.0363 * EARTH_OCEAN) / EARTH_ROCK;
/**
 * …and in the dark rock icy bodies are made of, whose salts never boiled off: 700 parts per million of
 * chlorine (717 ± 110 in CI meteorites, 310 to 470 in CM ones: Lodders & Fegley 2023, arXiv:2301.03674) as
 * table salt, all dissolved. Sulfates, which may outweigh it in Europa (Zolotov & Shock 2001, J. Geophys. Res. 106, 32815),
 * are left out: how much of them dissolves is known to no better than a factor of a thousand.
 */
export const DARK_ROCK_SALT = (700e-6 * 58.44) / 35.45;

const KG_PER_EARTH_MASS = 5.9722e24;
const M_PER_EARTH_RADIUS = 6.371e6;
/** Ice I's, kg/m³. */
const ICE_DENSITY = 920;
/** An ocean under ice is never counted as less than this share of the water: the shell's own sum is rough. */
const LEAST_LEFT = 1 / 30;

/**
 * The share of an icy body's water that is liquid under its shell: the shell conducts the heat of the rock
 * and the tides, as `conductingShell`, and is no thicker than `thickestShell`. Ices that deep water presses
 * solid, as in Ganymede, aren't taken off, nor is the salt they hold.
 */
function liquidShare(s: Readonly<BodyStateValues>, f: BodyFixed, age: number, water: number) {
  const made = radiogenicHeat(f, age);
  const conducting = (conductingShell(s, f, age) * made) / (made + tidalHeatAt(f, age));
  const shell = Math.min(thickestShell(f), conducting);
  const radius = f.radius * M_PER_EARTH_RADIUS;
  const ice = (4 / 3) * Math.PI * (radius ** 3 - Math.max(0, radius - shell) ** 3) * ICE_DENSITY;
  return Math.max(LEAST_LEFT, 1 - ice / (water * KG_PER_EARTH_MASS));
}

/**
 * How much of a rocky world's rock its first water reached, over the Earth's: all of it at the most, and
 * half at the Earth's share of water to rock. So a world born drier has less salt too, and only one that lost
 * its water is left with a brine. The half is a choice: water finds no more rock than it can run through.
 */
function reached(joined: BodyFixed): number {
  const share = (surfaceWater(joined) * EARTH_ROCK) / joined.ingredients.rock;
  return (2 * share) / (1 + share);
}

/** The salt of a body's ocean at the star's age, for a body that has one. */
export function saltOf(s: Readonly<BodyStateValues>, f: BodyFixed, age: number): number {
  const joined = startOf(f);
  const salt =
    joined.ingredients.rock * (joined.icy ? DARK_ROCK_SALT : ROCK_SALT * reached(joined));
  const water = s.water * EARTH_OCEAN;
  // Under hydrogen none of it is frozen, nor, to speak of, under a snowball's kilometre of ice.
  const liquid =
    f.icy && s.subsurfaceOcean && !(s.envelope > 0) ? water * liquidShare(s, f, age, water) : water;
  return liquid > 0 ? Math.min(salt / liquid, SALT_MOST) : SALT_MOST;
}
