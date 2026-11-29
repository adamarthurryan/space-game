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
  formatDv,
} from '../format';

/** A close-range distance: `200.0 m` below 1 km, else as formatDistance. */
export function formatCloseDistance(km: number): string {
  return Math.abs(km) < 1 ? `${(km * 1000).toFixed(1)} m` : formatDistance(km);
}

/** A close-range speed: `0.35 m/s` below 1 km/s, else as formatDv. */
export function formatCloseSpeed(kmps: number): string {
  return Math.abs(kmps) < 1 ? `${(kmps * 1000).toFixed(2)} m/s` : formatDv(kmps);
}

/** `Departure · in 3 d 4 h · 3590.2 m/s`. */
export function nodeLine(n: PlannedNode, now: number): string {
  const dv = Math.hypot(n.dv.prograde, n.dv.normal, n.dv.radial);
  return `${n.label} · in ${formatCountdown(n.t - now)} · ${formatDv(dv)}`;
}

/** The readouts as label/value pairs; a date also says how far ahead it is. */
export function readoutLines(info: ToolInfo, epochJd: number, now: number): [string, string][] {
  return info.readouts.map((r): [string, string] => {
    switch (r.unit) {
      case 'km':
        return [r.key, formatDistance(r.value)];
      case 'km/s':
        return [r.key, formatDv(r.value)];
      case 'm':
        return [r.key, formatCloseDistance(r.value)];
      case 'm/s':
        return [r.key, formatCloseSpeed(r.value)];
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
