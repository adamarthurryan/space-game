/**
 * The tool panel's texts (decision S7-22 in planning/sprint-7.md). Pure.
 */

import { calendarFromJd, jdFromSimTime } from '../../math/time';
import type { PlannedNode, ToolInfo } from '../../planning/types';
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
