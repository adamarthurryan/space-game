/**
 * The porkchop plot's geometry and colours (decision S8-17 in planning/archive/sprint-8.md). Pure, so it
 * is tested in the node environment.
 *
 * Departure runs across, time of flight up. The colour is a single-hue sequential ramp on
 * log(Δv / Δv_min), clamped at 3 × the minimum: on the dark panel the cheapest cells are the
 * brightest step and the costliest recede towards the surface. Cells with no value are hatched.
 */

import { calendarFromJd, jdFromSimTime } from '../../../foundation/math/time';
import {
  CELL_REASONS,
  cellTimes,
  type PorkchopGrid,
  type PorkchopSpec,
} from '../../../gameplay/planning/porkchop';
import { AUTO_UNITS, formatDate, formatDuration, formatDv, type UnitPrefs } from '../format';

export const PLOT_W = 240;
export const PLOT_H = 160;
/** Δv above this multiple of the minimum takes the last ramp step. */
export const CLAMP = 3;

/**
 * The sequential blue ramp (steps 100–600 of the dataviz reference palette), cheapest (brightest
 * on the dark surface) first. It stops at step 600, which still clears 2:1 against the panel, so
 * a costly cell is never mistaken for a hatched one.
 */
export const RAMP = [
  '#cce3fd',
  '#b6d5f8',
  '#9dc8f7',
  '#84b9f3',
  '#6aabf1',
  '#519ced',
  '#338ced',
  '#257de0',
  '#2370cd',
  '#1b64be',
  '#1757ac',
] as const;

/** The cell under a point of the plot, or null outside it. */
export function cellAt(
  x: number,
  y: number,
  spec: Pick<PorkchopSpec, 'dep' | 'tof'>,
): { i: number; j: number } | null {
  if (x < 0 || y < 0 || x >= PLOT_W || y >= PLOT_H) return null;
  const i = Math.floor((x / PLOT_W) * spec.dep.n);
  const j = Math.floor(((PLOT_H - y) / PLOT_H) * spec.tof.n);
  return { i: Math.min(i, spec.dep.n - 1), j: Math.min(j, spec.tof.n - 1) };
}

/** A cell's rectangle on the plot (y down). */
export function cellRect(
  i: number,
  j: number,
  spec: Pick<PorkchopSpec, 'dep' | 'tof'>,
): { x: number; y: number; w: number; h: number } {
  const w = PLOT_W / spec.dep.n;
  const h = PLOT_H / spec.tof.n;
  return { x: i * w, y: PLOT_H - (j + 1) * h, w, h };
}

const hex = (c: string) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));
const toHex = (rgb: number[]) =>
  '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

/** The colour of a value, interpolated along RAMP on log(dv / min); null for no value. */
export function cellColor(dv: number, min: number): string | null {
  if (!Number.isFinite(dv) || !(min > 0)) return null;
  const u = Math.max(0, Math.min(1, Math.log(dv / min) / Math.log(CLAMP)));
  const x = u * (RAMP.length - 1);
  const k = Math.min(RAMP.length - 2, Math.floor(x));
  const a = hex(RAMP[k]!);
  const b = hex(RAMP[k + 1]!);
  const f = x - k;
  return toHex(a.map((v, n) => v + (b[n]! - v) * f));
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Ticks on the departure axis at month or year boundaries: years when the span is over two
 * years, else every month, or every 3 months when that would crowd the axis.
 */
export function depTicks(
  spec: Pick<PorkchopSpec, 'dep'>,
  epochJd: number,
): { x: number; label: string }[] {
  const { from, to } = spec.dep;
  const cal = (t: number) => calendarFromJd(jdFromSimTime(epochJd, t));
  const a = cal(from);
  const b = cal(to);
  const months = (b.year - a.year) * 12 + (b.month - a.month);
  const every = months > 24 ? 12 : months > 8 ? 3 : 1;
  const out: { x: number; label: string }[] = [];
  let y = a.year;
  let m = a.month + 1;
  for (let k = 0; k < 400; k++, m++) {
    if (m > 12) {
      m = 1;
      y++;
    }
    if ((every === 12 && m !== 1) || (every === 3 && (m - 1) % 3 !== 0)) continue;
    const t = simTimeAt(epochJd, y, m);
    if (t > to) break;
    if (t < from) continue;
    out.push({
      x: ((t - from) / (to - from)) * PLOT_W,
      label: every === 12 ? String(y) : m === 1 ? `${MONTHS[0]} ${y}` : MONTHS[m - 1]!,
    });
  }
  return out;
}

/** Sim seconds at 0h on the 1st of a month (proleptic Gregorian, Meeus). */
function simTimeAt(epochJd: number, year: number, month: number): number {
  const [Y, M] = month <= 2 ? [year - 1, month + 12] : [year, month];
  const A = Math.floor(Y / 100);
  const B = 2 - A + Math.floor(A / 4);
  const jd = Math.floor(365.25 * (Y + 4716)) + Math.floor(30.6001 * (M + 1)) + 1 + B - 1524.5;
  return (jd - epochJd) * 86_400;
}

/** Ticks on the time-of-flight axis, at round numbers of days. */
export function tofTicks(spec: Pick<PorkchopSpec, 'tof'>): { y: number; label: string }[] {
  const { min, max } = spec.tof;
  const days = (max - min) / 86_400;
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500].find((s) => days / s <= 5) ?? 1000;
  const out: { y: number; label: string }[] = [];
  for (let d = Math.ceil(min / 86_400 / step) * step; d * 86_400 <= max; d += step) {
    out.push({ y: PLOT_H - ((d * 86_400 - min) / (max - min)) * PLOT_H, label: `${d} d` });
  }
  return out;
}

/** The hover lines for a cell: dates, flight time, and the Δv split or why it has none. */
export function hoverText(
  grid: PorkchopGrid,
  spec: PorkchopSpec,
  i: number,
  j: number,
  epochJd: number,
  u: UnitPrefs = AUTO_UNITS,
): string[] {
  const { tDep, tArr } = cellTimes(spec, i, j);
  const date = (t: number) => formatDay(epochJd, t);
  const lines = [
    `Depart ${date(tDep)} · arrive ${date(tArr)}`,
    `Flight ${formatDuration(tArr - tDep)}`,
  ];
  const k = i * spec.tof.n + j;
  const reason = grid.reason[k] ?? 0;
  if (reason !== 0) {
    lines.push(CELL_REASONS[reason]!);
    return lines;
  }
  const total = grid.dv[k]!;
  const dep = grid.dvDep[k]!;
  const arr = total - dep;
  lines.push(
    spec.capture
      ? `${formatDv(total, u)} = dep ${formatDv(dep, u)} + ${spec.targetSoi ? 'capture' : 'match'} ${formatDv(arr, u)}`
      : `${formatDv(total, u)} departure`,
  );
  return lines;
}

/** A date without the time: `2031-01-13`. */
export const formatDay = (epochJd: number, t: number): string =>
  formatDate(calendarFromJd(jdFromSimTime(epochJd, t))).slice(0, 10);
