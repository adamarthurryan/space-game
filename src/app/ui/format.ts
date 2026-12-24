/**
 * Display formatting for the panels. Distances, speeds, Δv and ship masses take the unit
 * settings (S10-22, S10-23 in planning/sprint-10.md); the default, `AUTO_UNITS`, is the
 * behaviour from before units could be switched: km below 1e7 km and AU above (S2-18), km/s
 * from 1 km/s, plan Δv in m/s (S5b-18), and ship masses in t from 10 t. Body masses, close-range
 * readouts below 1 km and 1 m/s (S9-10), durations, dates and angles don't change with them.
 * Every shown value reads back as typed input (decision 182): see `parse.ts`.
 */

import { formatCountdown, formatDate } from '../../foundation/math/time';
import { AUTO_UNITS, type UnitPrefs } from '../store/settings';

/** Re-exported: the sim builds notification texts with them too (S6-17). */
export { formatCountdown, formatDate };
export { AUTO_UNITS, type UnitPrefs };

const SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const MINUS = '−';

/** A warp rate as a power of ten: `×1`, `×10`, `×10⁶`. Other rates are shown in full. */
export function formatWarp(rate: number): string {
  const exp = Math.log10(rate);
  if (!Number.isInteger(exp) || exp < 0) return `×${rate}`;
  if (exp <= 1) return `×${rate}`;
  const sup = [...String(exp)].map((c) => SUPERSCRIPT[Number(c)]).join('');
  return `×10${sup}`;
}

const AU_KM = 149_597_870.7;
const DAY = 86_400;
const YEAR = 365.25 * DAY;
/** No digit grouping anywhere: a shown value must read back as typed input (decision 182). */
const THOUSANDS = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
  useGrouping: false,
});

/** A number with a fixed count of decimals, never in exponent form, signed with `-`. */
const fixed = (x: number, decimals: number) => x.toFixed(Math.min(20, Math.max(0, decimals)));

/** Decimals for about 4 significant figures, at least `min`. */
const sigDecimals = (x: number, min: number) =>
  x === 0 ? min : Math.max(min, 3 - Math.floor(Math.log10(Math.abs(x))));

/** The unit formatDistance shows a value in. */
export function distanceUnit(km: number, u: UnitPrefs = AUTO_UNITS): 'km' | 'AU' {
  if (u.distance !== 'auto') return u.distance;
  return Math.abs(km) >= 1e7 ? 'AU' : 'km';
}

/**
 * `6771 km` below 1e7 km (one decimal under 100 km), `1.524 AU` above, with auto units. Fixed
 * to km, larger values stay in whole km; fixed to AU, values under 0.01 AU keep 4 significant
 * figures (`0.00004526 AU`).
 */
export function formatDistance(km: number, u: UnitPrefs = AUTO_UNITS): string {
  if (!Number.isFinite(km)) return '∞';
  if (distanceUnit(km, u) === 'AU') {
    const au = km / AU_KM;
    return `${fixed(au, Math.abs(au) >= 0.01 ? 3 : sigDecimals(au, 3))} AU`;
  }
  if (Math.abs(km) < 100) return `${km.toFixed(1)} km`;
  return `${THOUSANDS.format(km)} km`;
}

/**
 * `7.67 km/s`, or `340 m/s` below 1 km/s, with auto units. Fixed to m/s, always whole m/s;
 * fixed to km/s, three decimals below 1 km/s (`0.340 km/s`).
 */
export function formatSpeed(kmps: number, u: UnitPrefs = AUTO_UNITS): string {
  const mps = u.speed === 'm/s' || (u.speed === 'auto' && Math.abs(kmps) < 1);
  if (mps) return `${THOUSANDS.format(kmps * 1000)} m/s`;
  return `${kmps.toFixed(Math.abs(kmps) < 1 ? 3 : 2)} km/s`;
}

const DV = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  useGrouping: false,
});
const DV_KMPS = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 4,
  maximumFractionDigits: 4,
  useGrouping: false,
});

/** The unit formatDv shows a value in. */
export function dvUnit(u: UnitPrefs = AUTO_UNITS): 'm/s' | 'km/s' {
  return u.speed === 'km/s' ? 'km/s' : 'm/s';
}

/**
 * Plan Δv (S5b-18 in planning/sprint-5b.md): m/s with one decimal and no digit grouping
 * (decision 182), `3131.0 m/s`, `0.4 m/s`, `−12.0 m/s`, with auto or m/s units; fixed to km/s,
 * four decimals (`3.1310 km/s`), the same 0.1 m/s. A ship's own Δv and orbital speeds use
 * formatSpeed.
 */
export function formatDv(kmps: number, u: UnitPrefs = AUTO_UNITS): string {
  const km = dvUnit(u) === 'km/s';
  const text = (km ? DV_KMPS : DV).format(Math.abs(km ? kmps : kmps * 1000));
  const negative = kmps < 0 && !/^0\.0+$/.test(text);
  return `${negative ? MINUS : ''}${text} ${km ? 'km/s' : 'm/s'}`;
}

/** A close-range distance: `200.0 m` below 1 km in any units, else as formatDistance (S9-10). */
export function formatCloseDistance(km: number, u: UnitPrefs = AUTO_UNITS): string {
  return Math.abs(km) < 1 ? `${(km * 1000).toFixed(1)} m` : formatDistance(km, u);
}

/**
 * A close-range speed (S9-10): `0.35 m/s` below 1 km/s, else as formatDv. With speeds fixed to
 * km/s, only speeds below 1 m/s stay in m/s (S10-23).
 */
export function formatCloseSpeed(kmps: number, u: UnitPrefs = AUTO_UNITS): string {
  const limit = u.speed === 'km/s' ? 0.001 : 1;
  return Math.abs(kmps) < limit ? `${(kmps * 1000).toFixed(2)} m/s` : formatDv(kmps, u);
}

/** The unit formatShipMass shows a value in. */
export function massUnit(kg: number, u: UnitPrefs = AUTO_UNITS): 'kg' | 't' {
  if (u.mass !== 'auto') return u.mass;
  return Math.abs(kg) >= 10_000 ? 't' : 'kg';
}

/**
 * A ship's mass, its modules' or its propellant's (S10-23): `1320.5 t` from 10 t and `5400 kg`
 * below, with auto units. Fixed to t, up to three decimals below 10 t (`0.25 t`); fixed to kg,
 * whole kg. Body masses use formatMass.
 */
export function formatShipMass(kg: number, u: UnitPrefs = AUTO_UNITS): string {
  if (massUnit(kg, u) === 'kg') return `${THOUSANDS.format(kg)} kg`;
  const t = kg / 1000;
  const digits = Math.abs(t) < 10 ? 3 : 1;
  return `${t.toLocaleString('en-US', { maximumFractionDigits: digits, useGrouping: false })} t`;
}

/** `42.0 s`, `12 min 5 s`, `23 h 56 min`, `27 d 7 h`, `1.881 yr`. */
export function formatDuration(s: number): string {
  const a = Math.abs(s);
  const sign = s < 0 ? MINUS : '';
  if (a < 60) return `${sign}${a.toFixed(1)} s`;
  if (a < 3600) return `${sign}${Math.floor(a / 60)} min ${Math.floor(a % 60)} s`;
  if (a < DAY) return `${sign}${Math.floor(a / 3600)} h ${Math.floor((a % 3600) / 60)} min`;
  if (a < YEAR) return `${sign}${Math.floor(a / DAY)} d ${Math.floor((a % DAY) / 3600)} h`;
  return `${sign}${(a / YEAR).toFixed(3)} yr`;
}

/** Radians as `23.44°`. */
export function formatAngle(rad: number): string {
  const deg = (rad * 180) / Math.PI;
  return `${deg < 0 ? MINUS : ''}${Math.abs(deg).toFixed(2)}°`;
}

/** Scientific notation with 4 significant figures and a superscript exponent. */
export function formatScientific(x: number, unit: string): string {
  if (x === 0) return `0 ${unit}`;
  const exp = Math.floor(Math.log10(Math.abs(x)));
  let mantissa = x / 10 ** exp;
  let e = exp;
  if (Math.abs(Number(mantissa.toFixed(3))) >= 10) {
    mantissa /= 10;
    e += 1;
  }
  const sup = [...String(Math.abs(e))].map((c) => SUPERSCRIPT[Number(c)]).join('');
  return `${mantissa.toFixed(3)} × 10${e < 0 ? '⁻' : ''}${sup} ${unit}`;
}

/** `5.972 × 10²⁴ kg`. */
export function formatMass(kg: number): string {
  return formatScientific(kg, 'kg');
}
