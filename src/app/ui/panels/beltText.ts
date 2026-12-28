/**
 * Belts and rings in words (S16b-26, S16b-27 in planning/sprint-16b.md): the inspector's rows, and
 * the lines the system browser shares. Pure.
 */

import { KG_PER_EARTH_MASS } from '../../../generation/systems/physical';
import type { Belt, BeltClass, Rings } from '../../../model/system/body';
import { formatAngle, formatMass, formatScientific } from '../format';

/** Two figures, in words from a million: "5 900", "820 000", "2.8 million", "1.4 billion". */
export function roughCount(n: number): string {
  // Rounded first, so that 999 999 is a million.
  const x = Number(n.toPrecision(2));
  if (x >= 1e9) return `${Number((x / 1e9).toPrecision(2))} billion`;
  if (x >= 1e6) return `${Number((x / 1e6).toPrecision(2))} million`;
  return x.toLocaleString('en-GB');
}

const BELT_CLASS_NAME: Readonly<Record<BeltClass, string>> = {
  stony: 'stony',
  carbonaceous: 'carbon-rich',
  metal: 'metal',
  icy: 'icy',
};

/** Earth masses to two figures: "0.02 M⊕", "4.0 × 10⁻⁴ M⊕". */
export function beltMassText(kg: number): string {
  const mass = kg / KG_PER_EARTH_MASS;
  return mass >= 1e-3 ? `${Number(mass.toPrecision(2))} M⊕` : formatScientific(mass, 'M⊕', 1);
}

/** "17%", or "0.2%" for a share that would be under 1%. */
const percentText = (share: number) => `${(100 * share).toFixed(share < 0.00995 ? 1 : 0)}%`;

/**
 * A belt's kinds by number, most first: "75% carbon-rich, 17% stony, 8% metal". Rare ones, as the
 * metal among Trojans, show down to 0.1%.
 */
export const beltKindsText = (composition: Belt['composition']): string =>
  (Object.entries(composition) as [BeltClass, number][])
    .filter(([, share]) => share >= 0.0005)
    .sort(([, x], [, y]) => y - x)
    .map(([kind, share]) => `${percentText(share)} ${BELT_CLASS_NAME[kind]}`)
    .join(', ');

/** The inspector's rows for one belt (S16b-26). */
export function beltRows(b: Belt, distance: (km: number) => string): [string, string][] {
  return [
    ['Inner edge', distance(b.inner)],
    ['Outer edge', distance(b.outer)],
    ['Total mass', beltMassText(b.mass)],
    ['Largest radius', distance(b.largestRadius)],
    ['Over 1 km radius', roughCount(b.counts.over1km)],
    ['Over 10 km', roughCount(b.counts.over10km)],
    ['Over 100 km', roughCount(b.counts.over100km)],
    ['Made of', beltKindsText(b.composition)],
    ['Typical eccentricity', b.eccentricity.toFixed(2)],
    ['Typical inclination', formatAngle(b.inclination)],
  ];
}

/** "Bright ice rings, 1.3 to 2.4 planet radii" (S16b-29). `radius` is the planet's, km. */
export function ringsLine(
  r: Pick<Rings, 'kind' | 'composition' | 'inner' | 'outer'>,
  radius: number,
): string {
  const radii = (km: number) => (km / radius).toFixed(1);
  const kind = r.kind === 'bright' ? 'Bright' : 'Faint';
  return `${kind} ${r.composition} rings, ${radii(r.inner)} to ${radii(r.outer)} planet radii`;
}

/** The inspector's rows for a planet's rings (S16b-27). */
export function ringRows(r: Rings, radius: number): [string, string][] {
  const radii = (km: number) => (km / radius).toFixed(1);
  return [
    ['Rings', `${r.kind === 'bright' ? 'Bright' : 'Faint'}, ${r.composition}`],
    ['Rings span', `${radii(r.inner)} to ${radii(r.outer)} radii`],
    ['Rings mass', formatMass(r.mass)],
  ];
}
