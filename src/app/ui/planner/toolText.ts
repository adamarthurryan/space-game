/**
 * The tool panel's texts (decision S7-22 in planning/archive/sprint-7.md). Pure.
 */

import { calendarFromJd, jdFromSimTime } from '../../../foundation/math/time';
import type { PlannedBurn, PlannedNode, ToolInfo } from '../../../gameplay/planning/types';
import {
  formatAngle,
  formatCountdown,
  formatDate,
  formatDistance,
  formatDuration,
  formatCloseDistance,
  formatCloseSpeed,
  formatDv,
  AUTO_UNITS,
  type UnitPrefs,
} from '../format';

/** Close-range formats, shared with the map's approach markers (S9-10). */
export { formatCloseDistance, formatCloseSpeed };

/** `Departure · in 3 d 4 h · 3590.2 m/s`. */
export function nodeLine(n: PlannedNode, now: number, u: UnitPrefs = AUTO_UNITS): string {
  const dv = Math.hypot(n.dv.prograde, n.dv.normal, n.dv.radial);
  return `${n.label} · in ${formatCountdown(n.t - now)} · ${formatDv(dv, u)}`;
}

/**
 * A proposed node's burn (S11-22): `Burn in 58 min → 1 h 3 min (4 min 50 s) · 3141.4 m/s, +11.2
 * m/s for the finite burn`: its start, end and duration, the corrected Δv, and how much the
 * correction for the finite burn added to the tool's impulsive solution.
 */
export function burnLine(b: PlannedBurn, now: number, u: UnitPrefs = AUTO_UNITS): string {
  const sign = b.correction < 0 ? '−' : '+';
  return (
    `Burn in ${formatCountdown(b.tStart - now)} → ${formatCountdown(b.tEnd - now)} ` +
    `(${formatDuration(b.duration)}) · ${formatDv(b.dv, u)}, ` +
    `${sign}${formatDv(Math.abs(b.correction), u)} for the finite burn`
  );
}

/** The readouts as label/value pairs; a date also says how far ahead it is. */
export function readoutLines(
  info: ToolInfo,
  epochJd: number,
  now: number,
  u: UnitPrefs = AUTO_UNITS,
): [string, string][] {
  return info.readouts.map((r): [string, string] => {
    switch (r.unit) {
      case 'km':
        return [r.key, formatDistance(r.value, u)];
      case 'km/s':
        return [r.key, formatDv(r.value, u)];
      case 'm':
        return [r.key, formatCloseDistance(r.value, u)];
      case 'm/s':
        return [r.key, formatCloseSpeed(r.value, u)];
      case 'check':
        return [r.key, r.value ? '✓' : '✗'];
      case 'rad':
        return [r.key, formatAngle(r.value)];
      case 's':
        return [r.key, formatDuration(r.value)];
      case 'km²/s²':
        return [r.key, `${r.value.toFixed(2)} km²/s²`];
      case 'count':
        return [r.key, String(r.value)];
      case 'date':
        return [
          r.key,
          `${formatDate(calendarFromJd(jdFromSimTime(epochJd, r.value)))} (in ${formatCountdown(r.value - now)})`,
        ];
      default: {
        const never: never = r.unit;
        return never;
      }
    }
  });
}
