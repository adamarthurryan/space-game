/**
 * Gases that condense (step 16b of sprint 16c in planning/sprint-16c.md): each gas of the air is at
 * most at its vapour pressure at the ground's temperature, worked out together with the greenhouse
 * the air itself makes. What is over it rains or freezes out.
 *
 * - **Carbon dioxide** lies on the ground (`BodyStateValues.co2Ground`), frozen under
 *   `CO2_TRIPLE.kelvin` and liquid above, and goes back into the air as the star warms it. A world near
 *   the outer edge of the habitable zone so keeps as much as its temperature allows, which is more
 *   than its warmth needs: 35 bar at 273 K, against some 8 for the most warming.
 * - **Nitrogen and methane** over theirs are dropped, as since S15-22: the deposits make their ices
 *   from the body's make-up.
 *
 * - **Steam** over a sea or ice is held to theirs too: what is over joins them, as the air's steam is
 *   part of the body's water. Where all the water is steam, `water` decides (`processes.ts`).
 *
 * Pure, and drawing nothing. Function declarations only, as `processes.ts` imports this and is
 * imported by it.
 */

import type { AtmosphereGas } from '../../../model/system/body';
import { vapourPressureIce } from './ices';
import { groundTemperature, saturationPressure } from './processes';
import type { BodyStateValues } from '../../../model/system/record';
import type { BodyFixed, StepContext } from './state';

type Gas = Exclude<AtmosphereGas, 'none'>;

/** Carbon dioxide's triple point: ice under it, liquid from it to the critical point. */
export const CO2_TRIPLE = { kelvin: 216.592, bar: 5.1795 } as const;
export const CO2_CRITICAL = { kelvin: 304.1282, bar: 73.773 } as const;

/**
 * Carbon dioxide's vapour pressure, bar, at `t` K, over ice or liquid: Span & Wagner 1996 (J. Phys.
 * Chem. Ref. Data 25, 1509), equations 3.12 (sublimation) and 3.13 (boiling), which meet at the triple
 * point. 1.013 bar at 194.7 K, 34.9 at 273.15. Without limit above the critical point, where nothing
 * condenses.
 */
export function co2VapourPressure(t: number): number {
  if (!(t > 0)) return 0;
  if (t >= CO2_CRITICAL.kelvin) return Infinity;
  if (t < CO2_TRIPLE.kelvin) {
    const x = 1 - t / CO2_TRIPLE.kelvin;
    const sum = -14.740846 * x + 2.4327015 * x ** 1.9 - 5.3061778 * x ** 2.9;
    return CO2_TRIPLE.bar * Math.exp((CO2_TRIPLE.kelvin / t) * sum);
  }
  const x = 1 - t / CO2_CRITICAL.kelvin;
  const sum = -7.0602087 * x + 1.9391218 * x ** 1.5 - 1.6463597 * x ** 2 - 3.2995634 * x ** 4;
  return CO2_CRITICAL.bar * Math.exp((CO2_CRITICAL.kelvin / t) * sum);
}

/**
 * Nitrogen's and methane's (S15-22): Clausius–Clapeyron from 1 bar at `at` K with L/R in K: 77.4 K and
 * about 6.8 kJ/mol, which gives Triton's ~15 μbar at 38 K; 111.7 K and 8.19 kJ/mol.
 */
export const FROSTS = {
  nitrogen: { at: 77.4, lOverR: 818 },
  methane: { at: 111.7, lOverR: 985 },
} as const;

/** The most of a gas, bar, the air holds over ground at `t` K (carbon dioxide, nitrogen, methane). */
export function vapourPressureOf(gas: 'carbon-dioxide' | keyof typeof FROSTS, t: number): number {
  if (gas === 'carbon-dioxide') return co2VapourPressure(t);
  const { at, lOverR } = FROSTS[gas];
  return Math.exp(-lOverR * (1 / t - 1 / at));
}

/** The most steam, bar, over a sea or ice at `t` K; no limit where all the water is steam. */
const steamOver = (state: BodyStateValues['waterState'], t: number): number =>
  state === 'ice' ? vapourPressureIce(t) : state === 'liquid' ? saturationPressure(t) : Infinity;

/** Rounds after which carbon dioxide only falls, and the most there are. */
const FREE_ROUNDS = 20;
const ROUNDS = 60;
/** The air has settled when no gas moves by more than this share. */
const SETTLED = 3e-3;
/** Less of a gas than this, bar, warms nothing worth working out again (under 0.1%). */
const TRACE = 1e-5;

/**
 * The ground's temperature and what the air holds at it, for a body with a surface: from the air it
 * has, each round lets what is over its vapour pressure fall and what lies on the ground rise, and
 * works out the temperature again, until they agree. Less air is a weaker greenhouse, so a cold
 * world's air may fall nearly all at once, as it would. `set` is what changed, absent for nothing.
 */
export function condensed(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  c: StepContext,
): { t: number; set?: Partial<BodyStateValues> } {
  let t = groundTemperature(s, f, c);
  const co2 = s.air['carbon-dioxide'] ?? 0;
  const total = co2 + s.co2Ground;
  // Most bodies hold nothing back: no gas is over its own limit, and none lies on the ground.
  const { nitrogen = 0, methane = 0, water = 0 } = s.air;
  if (
    !(s.co2Ground > 0) &&
    !(co2 > 0 && co2 > co2VapourPressure(t)) &&
    !(nitrogen > 0 && nitrogen > vapourPressureOf('nitrogen', t)) &&
    !(methane > 0 && methane > vapourPressureOf('methane', t)) &&
    !(water > 0 && water > steamOver(s.waterState, t))
  ) {
    return { t };
  }
  // One copy of the body and one of its air, changed in place from round to round.
  const air = { ...s.air };
  const now = { ...s, air };
  let warms = false;
  let moved = 0;
  const hold = (gas: Gas, was: number, p: number) => {
    if (p === was) return;
    const more = Math.max(p, was);
    moved = Math.max(moved, Math.abs(p - was) / more);
    warms ||= more >= TRACE;
    if (p > 0) air[gas] = p;
    else delete air[gas];
  };
  for (let k = 0; k < ROUNDS; k++) {
    moved = 0;
    warms = false;
    if (total > 0) {
      const was = air['carbon-dioxide'] ?? 0;
      const most = Math.min(total, co2VapourPressure(t));
      hold('carbon-dioxide', was, k < FREE_ROUNDS ? most : Math.min(was, most));
    }
    const { nitrogen: n = 0, methane: m = 0, water: w = 0 } = air;
    if (n > 0) hold('nitrogen', n, Math.min(n, vapourPressureOf('nitrogen', t)));
    if (m > 0) hold('methane', m, Math.min(m, vapourPressureOf('methane', t)));
    if (w > 0) hold('water', w, Math.min(w, steamOver(s.waterState, t)));
    if (moved <= SETTLED || !warms) break;
    t = groundTemperature(now, f, c);
  }
  return { t, set: { air, co2Ground: Math.max(0, total - (air['carbon-dioxide'] ?? 0)) } };
}
