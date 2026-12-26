/**
 * Display formatting for the panels. Distances, speeds, Δv and ship masses take the unit
 * settings (S10-22, S10-23 in planning/archive/sprint-10.md); the default, `AUTO_UNITS`, is the
 * behaviour from before units could be switched: km below 1e7 km and AU above (S2-18), km/s
 * from 1 km/s, plan Δv in m/s (S5b-18), and ship masses in t from 10 t. Body masses, close-range
 * readouts below 1 km and 1 m/s (S9-10), durations, dates and angles don't change with them.
 * Every shown value reads back as typed input (decision 182): see `parse.ts`.
 *
 * Fixed decimals (S12-11 in planning/archive/sprint-12.md): a unit prints the same count of decimals
 * whatever the value (`412.0 km`, never `412 km`), and where an auto unit or a decimal band
 * changes with magnitude, the band is chosen from the value as rounded for display, so a value
 * just under a threshold never shows the next band's first value (`99.96 km` is `100.0 km`,
 * `999.6 m/s` is `1.00 km/s`). A unit fixed in the settings prints the precision of the auto
 * band below it: km/s with three decimals (whole m/s), t with three (whole kg).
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

/** `|x|` as shown with `decimals`: the value a band threshold is checked against (S12-11). */
const shown = (x: number, decimals: number) => Math.abs(Number(fixed(x, decimals)));

/**
 * 4 significant figures, at least `min` decimals, with the decade chosen from the rounded value,
 * so `0.0099999` is `0.01000`, not `0.010000`.
 */
function fixedSig(x: number, min: number): string {
  const d = sigDecimals(x, min);
  const text = fixed(x, d);
  const d2 = sigDecimals(Number(text), min);
  return d2 < d ? fixed(x, d2) : text;
}

/** One decimal of km, the precision of every km readout. */
const KM_DECIMALS = 1;

/** The unit formatDistance shows a value in: AU from 1e7 km as shown (S12-11). */
export function distanceUnit(km: number, u: UnitPrefs = AUTO_UNITS): 'km' | 'AU' {
  if (u.distance !== 'auto') return u.distance;
  return shown(km, KM_DECIMALS) >= 1e7 ? 'AU' : 'km';
}

/**
 * `6771.4 km` (always one decimal, S12-11) below 1e7 km and `1.524 AU` above, with auto units.
 * Fixed to km, larger values stay in km; fixed to AU, values under 0.01 AU keep 4 significant
 * figures (`0.00004526 AU`).
 */
export function formatDistance(km: number, u: UnitPrefs = AUTO_UNITS): string {
  if (!Number.isFinite(km)) return '∞';
  if (distanceUnit(km, u) === 'AU') {
    const au = km / AU_KM;
    return `${shown(au, 3) >= 0.01 ? fixed(au, 3) : fixedSig(au, 3)} AU`;
  }
  return `${fixed(km, KM_DECIMALS)} km`;
}

/**
 * `7.67 km/s`, or `340 m/s` below 1 km/s as shown, with auto units. Fixed to m/s, always whole
 * m/s; fixed to km/s, always three decimals (`0.340 km/s`, `7.671 km/s`; S12-11).
 */
export function formatSpeed(kmps: number, u: UnitPrefs = AUTO_UNITS): string {
  const mps = u.speed === 'm/s' || (u.speed === 'auto' && shown(kmps * 1000, 0) < 1000);
  if (mps) return `${THOUSANDS.format(kmps * 1000)} m/s`;
  return `${fixed(kmps, u.speed === 'km/s' ? 3 : 2)} km/s`;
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
 * Plan Δv (S5b-18 in planning/archive/sprint-5b.md): m/s with one decimal and no digit grouping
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

/**
 * A close-range distance: `200.0 m` below 1 km as shown in any units, else as formatDistance
 * (S9-10).
 */
export function formatCloseDistance(km: number, u: UnitPrefs = AUTO_UNITS): string {
  return shown(km * 1000, 1) < 1000 ? `${fixed(km * 1000, 1)} m` : formatDistance(km, u);
}

/**
 * A close-range speed (S9-10): `0.35 m/s` below 1 km/s as shown, else as formatDv. With speeds
 * fixed to km/s, only speeds below 1 m/s stay in m/s (S10-23).
 */
export function formatCloseSpeed(kmps: number, u: UnitPrefs = AUTO_UNITS): string {
  const limit = u.speed === 'km/s' ? 1 : 1000;
  return shown(kmps * 1000, 2) < limit ? `${fixed(kmps * 1000, 2)} m/s` : formatDv(kmps, u);
}

/** The unit formatShipMass shows a value in: t from 10 t as shown, with auto units (S12-11). */
export function massUnit(kg: number, u: UnitPrefs = AUTO_UNITS): 'kg' | 't' {
  if (u.mass !== 'auto') return u.mass;
  return shown(kg, 0) >= 10_000 ? 't' : 'kg';
}

/**
 * A ship's mass, its modules' or its propellant's (S10-23): `1320.5 t` from 10 t and `5400 kg`
 * below, with auto units. Fixed to t, always three decimals (`0.250 t`, `1320.500 t`; S12-11);
 * fixed to kg, whole kg. Body masses use formatMass.
 */
export function formatShipMass(kg: number, u: UnitPrefs = AUTO_UNITS): string {
  if (massUnit(kg, u) === 'kg') return `${THOUSANDS.format(kg)} kg`;
  return `${fixed(kg / 1000, u.mass === 't' ? 3 : 1)} t`;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/**
 * `42.0 s`, `12 min 05 s`, `23 h 56 min`, `27 d 07 h`, `1.881 yr`: the lower unit padded to two
 * digits (S12-12 in planning/archive/sprint-12.md), seconds with a decimal below a minute only. Units
 * are truncated, and `59.96 s` is `1 min 00 s`, never `60.0 s` (S12-11).
 */
export function formatDuration(s: number): string {
  const a = Math.abs(s);
  const sign = s < 0 ? MINUS : '';
  if (shown(a, 1) < 60) return `${sign}${a.toFixed(1)} s`;
  const m = Math.max(a, 60);
  if (a < 3600) return `${sign}${Math.floor(m / 60)} min ${pad2(Math.floor(m % 60))} s`;
  if (a < DAY) return `${sign}${Math.floor(a / 3600)} h ${pad2(Math.floor((a % 3600) / 60))} min`;
  if (a < YEAR) return `${sign}${Math.floor(a / DAY)} d ${pad2(Math.floor((a % DAY) / 3600))} h`;
  return `${sign}${(a / YEAR).toFixed(3)} yr`;
}

/** Radians as `23.44°`. */
export function formatAngle(rad: number): string {
  const deg = (rad * 180) / Math.PI;
  return `${deg < 0 ? MINUS : ''}${Math.abs(deg).toFixed(2)}°`;
}

/** Scientific notation with `digits` after the point (4 figures) and a superscript exponent. */
export function formatScientific(x: number, unit: string, digits = 3): string {
  if (x === 0) return `0 ${unit}`;
  const exp = Math.floor(Math.log10(Math.abs(x)));
  let mantissa = x / 10 ** exp;
  let e = exp;
  if (Math.abs(Number(mantissa.toFixed(digits))) >= 10) {
    mantissa /= 10;
    e += 1;
  }
  const sup = [...String(Math.abs(e))].map((c) => SUPERSCRIPT[Number(c)]).join('');
  return `${mantissa.toFixed(digits)} × 10${e < 0 ? '⁻' : ''}${sup} ${unit}`;
}

/** `5.972 × 10²⁴ kg`. */
export function formatMass(kg: number): string {
  return formatScientific(kg, 'kg');
}

/**
 * A mean density, from kg/m³ (S14-27 in planning/sprint-14.md): `5.51 g/cm³`. Two decimals,
 * and two significant figures under 0.01, so that a red giant's isn't `0.00` (`0.000067 g/cm³`).
 */
export function formatDensity(kgPerM3: number): string {
  const x = kgPerM3 / 1000;
  const small = x > 0 && shown(x, 2) < 0.01;
  return `${fixed(x, small ? 1 - Math.floor(Math.log10(x)) : 2)} g/cm³`;
}

/**
 * A surface gravity, `9.81 m/s²`: two decimals from 0.1 m/s² as shown, two significant figures
 * below, so that a comet's isn't `0.00 m/s²` (`0.00028 m/s²`).
 */
export function formatGravity(kmPerS2: number): string {
  const x = kmPerS2 * 1000;
  const small = x > 0 && shown(x, 2) < 0.1;
  return `${fixed(x, small ? 1 - Math.floor(Math.log10(x)) : 2)} m/s²`;
}

/** A luminosity in solar units, to three significant figures, without its unit. */
export function formatLuminosity(suns: number): string {
  return suns >= 100 ? suns.toFixed(0) : suns.toPrecision(3);
}

/** A temperature in kelvin, whole: `288 K` (S15-37 in planning/sprint-15.md). */
export function formatTemperature(kelvin: number): string {
  return `${Math.round(kelvin)} K`;
}

/**
 * A pressure, from bar (S15-37): three significant figures in bar from 0.1 bar (`1.01 bar`,
 * `92.3 bar`, whole from 1 000), in mbar below (`6.36 mbar`, `0.0012 mbar`: two significant
 * figures under 1 mbar).
 */
export function formatPressure(bar: number): string {
  if (bar === 0) return '0 bar';
  if (shown(bar, 3) >= 0.1) return `${bar >= 1000 ? fixed(bar, 0) : bar.toPrecision(3)} bar`;
  const mbar = bar * 1000;
  if (mbar < 0.001) return '< 0.001 mbar';
  return `${mbar >= 1 ? mbar.toPrecision(3) : Number(mbar.toPrecision(2)).toString()} mbar`;
}
