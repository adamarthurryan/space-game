/**
 * The formatters and parsers bound to the unit settings (S10-23 in planning/archive/sprint-10.md). A
 * component that shows a distance, a speed, a Δv or a ship mass calls `useFormat()`, and
 * re-renders when a unit setting changes. The bound parsers take the field's shown text as
 * their second argument, as `QuantityField` passes it, so a bare number is read in the unit
 * the field shows.
 */

import { useSettings, type UnitPrefs } from '../store/settings';
import {
  distanceUnit,
  dvUnit,
  formatCloseDistance,
  formatCloseSpeed,
  formatDistance,
  formatDv,
  formatShipMass,
  formatSpeed,
} from './format';
import { parseDistance, parseShipMass, parseSpeed, shownUnit } from './parse';

export interface Formatters {
  units: UnitPrefs;
  distance(km: number): string;
  speed(kmps: number): string;
  dv(kmps: number): string;
  closeDistance(km: number): string;
  closeSpeed(kmps: number): string;
  shipMass(kg: number): string;
  /** A distance in km; a bare number is in the unit `shown` ends in. */
  parseDistance(text: string, shown?: string): number | null;
  /** A speed or Δv in km/s; a bare number is in the unit `shown` ends in. */
  parseSpeed(text: string, shown?: string): number | null;
  /** A ship mass in kg; a bare number is in the unit `shown` ends in. */
  parseShipMass(text: string, shown?: string): number | null;
}

const cache = new WeakMap<UnitPrefs, Formatters>();

/** The formatters for `u`, one object per prefs object. */
export function formattersFor(u: UnitPrefs): Formatters {
  const hit = cache.get(u);
  if (hit) return hit;
  const f: Formatters = {
    units: u,
    distance: (km) => formatDistance(km, u),
    speed: (kmps) => formatSpeed(kmps, u),
    dv: (kmps) => formatDv(kmps, u),
    closeDistance: (km) => formatCloseDistance(km, u),
    closeSpeed: (kmps) => formatCloseSpeed(kmps, u),
    shipMass: (kg) => formatShipMass(kg, u),
    parseDistance: (text, shown = '') =>
      parseDistance(text, shownUnit(shown, ['m', 'km', 'AU'] as const, distanceUnit(0, u))),
    parseSpeed: (text, shown = '') =>
      parseSpeed(text, shownUnit(shown, ['m/s', 'km/s'] as const, dvUnit(u))),
    parseShipMass: (text, shown = '') =>
      parseShipMass(text, shownUnit(shown, ['kg', 't'] as const, u.mass === 't' ? 't' : 'kg')),
  };
  cache.set(u, f);
  return f;
}

/** The formatters for the current unit settings; re-renders when they change. */
export function useFormat(): Formatters {
  return formattersFor(useSettings((s) => s.units));
}
