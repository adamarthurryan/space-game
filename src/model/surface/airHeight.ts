/**
 * How high a world's air stands, which is how far past the edge of day it still catches its star's light (`app/render/twilight.ts`; sprint
 * 16d's closing changes): worked out from its gases, gravity and starlight, for generated worlds and the real ones by the same rule.
 */

import { M_PER_KM } from '../../foundation/math/units';
import { getBody, type AtmosphereGas, type BodyId, type BodySystem } from '../system/body';
import { distanceOf, WEIGHTS } from './aurora';
import { starOf } from './input';

/** J / mol K. */
const GAS_CONSTANT = 8.314;
/** K: the Earth's, as seen from space: about its air's temperature some kilometres up, where twilight's light is caught. */
const EARTH_ALOFT = 255;

/**
 * Titan's smog thins out over 45 km a scale height near where its limb is as good as opaque (García Muñoz & Cabrera 2018, Mon. Not. R. Astron. Soc.
 * doi 10.1093/mnras/stx2428), over the 18 km of nitrogen as cold as its light from the Sun makes it: smog soaks up starlight, warms the air it hangs in, and thins out no faster
 * than that. The only smog measured so, and so every world's.
 */
const SMOG_TALL = 45 / 18.3;

/** What the real worlds' air is made of, as they store none, and who among them has smog. */
const REAL_WEIGHTS: Readonly<Record<string, { weight: number; smog?: true }>> = {
  venus: { weight: 44 },
  earth: { weight: 29 },
  mars: { weight: 44 },
  titan: { weight: 28, smog: true },
  jupiter: { weight: 2.3 },
  saturn: { weight: 2.3 },
  uranus: { weight: 2.6 },
  neptune: { weight: 2.6 },
};

export interface AirHeight {
  /** How many of its air's scale heights a world's radius is: the Earth's some 850. The fewer, the longer its twilight. */
  gas: number;
  /** …and of its smog's, for a world that has any. */
  smog: number;
}

/** Grams a mole of a mixture, by its gases' shares. */
function weightOf(main: AtmosphereGas, gases: Readonly<Partial<Record<string, number>>>): number {
  let [sum, all] = [0, 0];
  for (const [gas, bar] of Object.entries(gases)) {
    sum += WEIGHTS[gas as AtmosphereGas] * (bar ?? 0);
    all += bar ?? 0;
  }
  return all > 0 ? sum / all : WEIGHTS[main];
}

/** Null for a body without air. A scale height is RT / μg, at the temperature its starlight keeps the air at above the ground's own warmth. */
export function airHeight(system: BodySystem, id: BodyId): AirHeight | null {
  const body = getBody(system, id);
  const { world } = body;
  if (body.class === 'star' || (world ? world.atmosphere.main === 'none' : !REAL_WEIGHTS[id]))
    return null;
  const weight = world
    ? weightOf(world.atmosphere.main, world.atmosphere.gases)
    : REAL_WEIGHTS[id]!.weight;
  const light = (starOf(system, body).star?.luminosity ?? 1) / distanceOf(system, body) ** 2;
  const aloft = EARTH_ALOFT * light ** 0.25;
  const gravity = (body.mu / body.radius ** 2) * M_PER_KM;
  const km = (GAS_CONSTANT * aloft) / (weight * gravity);
  const gas = body.radius / km;
  return { gas, smog: gas / SMOG_TALL };
}

/** Whether a real world is wrapped in smog. */
export const realSmog = (id: BodyId): boolean => REAL_WEIGHTS[id]?.smog === true;
