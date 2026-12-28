/**
 * The colours of what the ground is made of (S16d-2 in planning/sprint-16d.md): real hues, then one
 * stretch for every map.
 *
 * Each unit has two ends, by its `mix`: its own colour, and that of the darker material in it. They are
 * reflectances from 0 to 1 in linear red, green and blue. The brightnesses are the round values usually given for
 * the real places named; the hues are judged from their colour pictures. None was read from a paper
 * for this, so they are starting points for the first look, not measurements.
 */

import type { SurfaceUnit } from './units';

export type Reflectance = readonly [number, number, number];

export interface UnitColour {
  /** With none of the second material, and with nothing else. */
  clean: Reflectance;
  dark: Reflectance;
  /** How much brighter fresh ground is than ground worn by space, as a factor. */
  fresh: number;
}

/** Only the units drawn so far: painting another is an error, not a wrong colour. */
export const PALETTE: Partial<Record<SurfaceUnit, UnitColour>> = {
  // The Moon: feldspar highlands, and the iron-rich ground of its far side's great basin.
  regolith: { clean: [0.22, 0.205, 0.185], dark: [0.105, 0.09, 0.076], fresh: 1.9 },
  // Its seas: red, low in titanium, to blue-grey, high in it.
  lava: { clean: [0.092, 0.076, 0.062], dark: [0.05, 0.048, 0.048], fresh: 1.9 },
  // Rhea's clean ice, to Callisto's dark plains.
  'water-ice': { clean: [0.66, 0.68, 0.7], dark: [0.095, 0.08, 0.066], fresh: 1.25 },
  // Charon's pole and Pluto's dark belt, over ice.
  tholin: { clean: [0.6, 0.54, 0.47], dark: [0.17, 0.082, 0.05], fresh: 1.15 },
  // Pluto's nitrogen plain and Triton's south.
  'volatile-ice': { clean: [0.86, 0.82, 0.74], dark: [0.4, 0.32, 0.25], fresh: 1.05 },
};

/**
 * The stretch (S16d-2), as enhanced-colour mission pictures have: hues this many times farther from grey, and a
 * power on the brightness, which lifts dark worlds enough to see while they stay darker than bright ones.
 * To be set at look 1.
 */
export const SATURATION = 1.45;
const BRIGHTNESS_POWER = 0.8;
const BRIGHTEST = 0.9;

/** A reflectance as brightness on the screen, linear, 0 to 1. */
export const shown = (reflectance: number): number =>
  BRIGHTEST * (Math.max(0, reflectance) / BRIGHTEST) ** BRIGHTNESS_POWER;

/** Linear light, 0 to 1, as an sRGB byte. */
export function srgbByte(linear: number): number {
  const v = Math.max(0, Math.min(1, linear));
  return 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
}
