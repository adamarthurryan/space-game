/**
 * The words and rules of the sensors view's panel (sprint 16e in planning/sprint-16e.md). Pure. Every value a field shows reads
 * back as typed input (decision 182).
 */

import {
  FILTERS,
  type Cooling,
  type Filter,
  type FilterId,
  type Sensor,
  type Telescope,
} from '../../../foundation/content/telescopes';
import {
  bandOf,
  KELVINS,
  kelvinAt,
  LONGEST,
  MOST_DARK_FILTERS,
  mosaicOf,
  colourLeft,
  lasts,
  lightTime,
  progressOf,
  cameraOf,
  magnificationOf,
  ownWarmth,
  PUPIL,
  sharpness,
  wavelengthOf,
  type Balance,
  type Exposure,
  type EyeCondition,
  type FieldLimits,
  type HeatReading,
  type HeatScale,
  type Histogram,
  type Stack,
  type Stretch,
  type View,
} from '../../../model/sensing';
import {
  settingsOf,
  type EyeReading,
  type SensorReading,
  type SensorsState,
  type Taking,
} from '../../store/useSensors';
import { formatDuration, formatTemperature } from '../format';
import { parseDuration } from '../parse';

export const NO_SHIPS = 'There is no ship to look from';

/** Three significant figures, whole from 100 on, with the decade of the rounded value: `1.00`, `12.5`, `640`. */
function threeFigures(x: number): string {
  if (!(Math.abs(x) > 0)) return '0';
  const rounded = Number(x.toPrecision(3));
  return rounded.toFixed(Math.max(0, 2 - Math.floor(Math.log10(Math.abs(rounded)))));
}
const roundsTo = (x: number) => Number(x.toPrecision(3));

// Integration times (S16e-18), from the camera's shortest to an hour.

const SUBSECOND: readonly [unit: string, seconds: number][] = [
  ['ps', 1e-12],
  ['ns', 1e-9],
  ['µs', 1e-6],
  ['ms', 1e-3],
  ['s', 1],
];

/** `30.0 ns`, `5.20 µs`, `3.00 ms`, `2.70 s`, and from a minute on as other durations are: `2 min 53 s`, `1 h 00 min`. */
export function formatExposure(seconds: number): string {
  if (roundsTo(seconds) >= 60) return formatDuration(seconds);
  const [unit, size] =
    SUBSECOND.find(([, s]) => roundsTo(seconds / s) < 1000) ?? SUBSECOND[SUBSECOND.length - 1]!;
  return `${threeFigures(seconds / size)} ${unit}`;
}

/** Seconds from `250 µs` (or `us`), `3ms`, `1/250 s`, `2.7`, `2 min 53 s` or `1 h`. A bare number is in the unit the field shows. */
export function parseExposure(text: string, shown = ''): number | null {
  const m =
    /^\s*(\d+(?:\.\d*)?|\.\d+)(?:\s*\/\s*(\d+(?:\.\d*)?))?\s*(ps|ns|[uµμ]s|ms|s)?\s*$/i.exec(text);
  if (!m) return parseDuration(text);
  // A fraction is a shutter's, in seconds.
  const bare = m[2] ? 's' : (/^[\d.]+ (ps|ns|µs|ms|s)$/.exec(shown)?.[1] ?? 's');
  const unit = (m[3] ?? bare).toLowerCase().replace(/[uμµ]s/, 'µs');
  const size = SUBSECOND.find(([u]) => u === unit)![1];
  const value = (Number(m[1]) / Number(m[2] ?? 1)) * size;
  return Number.isFinite(value) ? value : null;
}

/** What an automatic exposure came to, and why it isn't longer (`model/sensing/auto.ts` has the rules). `marked`: by a part of the picture. */
export function autoText(reading: SensorReading | null, marked: boolean): string {
  const part = marked ? 'the brightest of the marked part' : 'the brightest part';
  if (!reading?.auto) return `As long as ${part} takes to be just under full`;
  const { end, burns } = reading.auto;
  const why = {
    full: `for ${burns ? part.replace('brightest part', 'brightest ground') : part} to be just under full`,
    smear: 'as longer would smear what is seen by over a pixel',
    shortest: "this camera's shortest, though what is seen smears",
    longest: 'the longest there is',
    nothing: `as there is nothing to see${marked ? ' in the marked part' : ''}, however long it takes`,
  }[end];
  const left = { star: '. The star is left to burn out', lava: '. Lava is left to burn out' };
  return `${formatExposure(lightTime(reading.stack))}${reading.stack.filters > 1 ? ' through each filter' : ''}, ${why}${burns ? left[burns] : ''}`;
}

const COLOURS = ['red', 'green', 'blue'] as const;
/** What an exposure is made of, and how long it takes: `4.00 ms`, `12 × 50.0 s = 10 min 00 s`, `3 colours × 4 × 50.0 s = 10 min 00 s`. */
export function stackText(stack: Stack): string {
  const { exposure, subframes, filters } = stack;
  const parts = [
    ...(filters > 1 ? [`${filters} colours`] : []),
    ...(subframes > 1 ? [String(subframes)] : []),
    formatExposure(exposure.seconds),
  ];
  return parts.length > 1 ? `${parts.join(' × ')} = ${formatExposure(lasts(stack))}` : parts[0]!;
}
/** An exposure under way at a time of the game's: the share of it that is done, and `Exposing, 3 min 20 s of 10 min 00 s: subframe 2 of 4, green`. */
export function progressText(
  { stack, began }: Pick<Taking, 'stack' | 'began'>,
  t: number,
): { share: number; text: string } {
  const ran = Math.min(lasts(stack), Math.max(0, t - began));
  const { share, subframe, filter } = progressOf(stack, ran);
  const at = [
    ...(stack.subframes > 1 ? [`subframe ${subframe + 1} of ${stack.subframes}`] : []),
    ...(stack.filters > 1 ? [COLOURS[filter]!] : []),
  ].join(', ');
  const time = `${ran === 0 ? '0 s' : formatExposure(ran)} of ${formatExposure(lasts(stack))}`;
  return { share, text: `Exposing, ${time}${at ? `: ${at}` : ''}` };
}
/** What the switch for one exposure after another does, for a camera that takes so many seconds to read out. */
export const repeatHint = (readout: number): string =>
  `One exposure after another. Those of up to a second or so show what is there now; longer ones are ${formatExposure(readout)} apart, which this camera takes to read one out. Off, a finished exposure stays. Until you choose, only the short ones repeat.`;

/** Why a time can't be set, or null. */
export function exposureRefusal(seconds: number, shortest: number): string | null {
  if (seconds > LONGEST) return `At most ${formatExposure(LONGEST)}`;
  // The shortest as it is shown can be typed.
  if (!(seconds >= shortest * 0.995))
    return `At least ${formatExposure(shortest)}, this camera's shortest`;
  return null;
}

/** The next time up or down of 1, 2, 5, 10, 20, 50…, as camera dials have them, within what can be set. */
export function stepExposure(seconds: number, up: boolean, shortest: number): number {
  const decade = Math.floor(Math.log10(seconds) + 1e-9);
  const series = [-1, 0, 1, 2].flatMap((d) => [1, 2, 5].map((k) => k * 10 ** (decade + d)));
  const next = up
    ? series.find((s) => s > seconds * 1.001)!
    : series.filter((s) => s < seconds * 0.999).at(-1)!;
  return Math.min(LONGEST, Math.max(shortest, next));
}

/** `1/1000`, and from a hundred-thousandth on `10⁻⁵`: the light that some dark filters pass, each a tenth. */
const passedText = (darkFilters: number): string =>
  darkFilters < 5 ? `1/${10 ** darkFilters}` : `10⁻${superscript(darkFilters)}`;
/** `none`, `1, which passes 1/10 of the light`, `3, which pass 1/1000 of the light`. */
export const darkFiltersText = ({ darkFilters = 0 }: Exposure): string =>
  darkFilters === 0
    ? 'none'
    : `${darkFilters}, which ${darkFilters === 1 ? 'passes' : 'pass'} ${passedText(darkFilters)} of the light`;
/** An exposure with a dark filter more or fewer; null if there can't be. */
export function stepDarkFilters(exposure: Exposure, more: boolean): Exposure | null {
  const darkFilters = (exposure.darkFilters ?? 0) + (more ? 1 : -1);
  if (darkFilters < 0 || darkFilters > MOST_DARK_FILTERS) return null;
  return darkFilters === 0 ? { seconds: exposure.seconds } : { ...exposure, darkFilters };
}
const superscript = (n: number): string =>
  String(n).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)]!);

// Angles on the sky.

const DEG = Math.PI / 180;
const ANGLES: readonly [unit: string, rad: number][] = [
  ['°', DEG],
  ['′', DEG / 60],
  ['″', DEG / 3600],
];

/** `12.5°`, `2.70′`, `0.0577″`: in the largest unit that gives at least 1. */
export function formatSkyAngle(rad: number): string {
  const [unit, size] = ANGLES.find(([, s]) => roundsTo(rad / s) >= 1) ?? ANGLES[2]!;
  return `${threeFigures(rad / size)}${unit}`;
}

/** rad from `1.5°`, `1.5 deg`, `20′`, `20'`, `3″` or `3"`. A bare number is in the unit the field shows. */
export function parseSkyAngle(text: string, shown = ''): number | null {
  const m = /^\s*(\d+(?:\.\d*)?|\.\d+)\s*(°|deg|′|'|″|")?\s*$/i.exec(text);
  if (!m) return null;
  const unit = (m[2] ?? shown.at(-1) ?? '°').toLowerCase().replace('deg', '°');
  const size = ANGLES.find(([u]) => u === unit.replace("'", '′').replace('"', '″'))?.[1] ?? DEG;
  const rad = Number(m[1]) * size;
  return rad > 0 ? rad : null;
}

// Telescopes, sensors and filters.

export const apertureText = ({ aperture }: Telescope): string =>
  aperture < 1 ? `${Math.round(aperture * 1000)} mm` : `${Number(aperture.toFixed(1))} m`;

/** Why a telescope doesn't carry a sensor, or null if it does. */
export function sensorRefusal(telescope: Telescope, sensor: Sensor): string | null {
  if (telescope.sensors.includes(sensor.id)) return null;
  if (sensor.id === 'eye')
    return telescope.range[0] > sensor.range[0] * 1.5
      ? `Its gold mirrors pass too little of the light that an eye sees`
      : `The ${lower(telescope.name)} has no eyepiece`;
  return `Its own warmth would drown the world's: it needs optics under ${formatTemperature(sensor.needsBelow ?? 0)}, and these are at ${formatTemperature(telescope.opticsTemperature)}`;
}
const lower = (name: string) => name[0]!.toLowerCase() + name.slice(1);

/** What a sensor is, in a line. */
export const SENSOR_HINT: Readonly<Record<Sensor['id'], string>> = {
  eye: 'An eye at the eyepiece. It gets used to the light by itself, so there is no exposure to set.',
  ccd: 'A camera for visible light, which counts it pixel by pixel.',
  thermal: 'A camera for the heat that a world gives off itself, by day and by night.',
};

const micrometres = (m: number) => (m * 1e6).toPrecision(2).replace(/\.0$/, '');
/** `400 to 690 nm`, or `8 to 12 µm`. */
export function bandText(sensor: Sensor, filter: Filter): string {
  const [from, to] = bandOf(sensor, filter);
  return to < 2e-6
    ? `${Math.round(from * 1e9)} to ${Math.round(to * 1e9)} nm`
    : `${micrometres(from)} to ${micrometres(to)} µm`;
}
export function filterHint(sensor: Sensor, id: FilterId): string {
  if (id === 'colour') return 'Three exposures, through red, green and blue, put together';
  return `${id === 'clear' ? 'All the light' : 'Light'} from ${bandText(sensor, FILTERS[id])}`;
}

const COOLING: Readonly<Record<Cooling, string>> = {
  warm: 'Not cooled',
  passive: 'Cold behind a sunshield',
  active: 'Cooled by a machine',
};

/** rad: the finest detail through a filter; of a colour picture, in the middle of visible light. */
export const finestDetail = (telescope: Telescope, sensor: Sensor, filter: FilterId): number =>
  sharpness(telescope.aperture, wavelengthOf(sensor, FILTERS[filter]));

/** How wide an angle is at a distance: the same unit as the distance. */
export const spanAt = (rad: number, distance: number): number =>
  2 * distance * Math.tan(Math.min(rad, 3) / 2);

const SPANS: readonly [unit: string, km: number][] = [
  ['m', 1e-3],
  ['cm', 1e-5],
  ['mm', 1e-6],
];
/** A length seen through a telescope, km: `640 m`, `4.35 cm`, and from a kilometre on as other distances are. */
export function formatSpan(km: number, formatDistance: (km: number) => string): string {
  if (roundsTo(km) >= 1) return formatDistance(km);
  const [unit, size] = SPANS.find(([, s]) => roundsTo(km / s) >= 1) ?? SPANS[2]!;
  return `${threeFigures(km / size)} ${unit}`;
}

/** The Facts section: what the telescope is, and what it makes out at the target, whose distance (km) is null without one. */
export function telescopeFacts(
  telescope: Telescope,
  sensor: Sensor,
  filter: FilterId,
  target: { name: string; distance: number } | null,
  formatDistance: (km: number) => string,
): [string, string][] {
  const finest = finestDetail(telescope, sensor, filter);
  const camera = cameraOf(telescope, sensor);
  const rows: [string, string][] = [
    ['Aperture', apertureText(telescope)],
    ['Finest detail', formatSkyAngle(finest)],
  ];
  if (target)
    rows.push([`…at ${target.name}`, formatSpan(spanAt(finest, target.distance), formatDistance)]);
  rows.push([
    'Optics',
    `${COOLING[telescope.cooling]}, ${formatTemperature(telescope.opticsTemperature)}`,
  ]);
  if (camera) {
    const { width, height } = camera.field;
    rows.push(
      ['A pixel', formatSkyAngle(camera.pixel)],
      ['A frame', `${formatSkyAngle(width)} × ${formatSkyAngle(height)}`],
      ['Shortest exposure', formatExposure(camera.shortest)],
    );
  }
  const warmth = ownWarmth(telescope, sensor);
  if (warmth > 0) rows.push(['Own warmth', `as bright as ${formatTemperature(kelvinAt(warmth))}`]);
  // No instrument's own figure: say so where it is used.
  if (sensor.needsBelow !== null)
    rows.push(['Heat needs optics', `under ${formatTemperature(sensor.needsBelow)} (assumed)`]);
  return rows;
}

// Zoom (S16e-20).

/** Why the view can't go nearer or farther, or null. */
export function zoomRefusal(
  { field }: View,
  { min, max }: FieldLimits,
  nearer: boolean,
  { telescope, sensor }: { telescope: Telescope; sensor: Sensor },
): string | null {
  // A rounding's difference is no room to zoom in.
  if (nearer) return field > min * 1.0001 ? null : 'Nearer shows nothing finer';
  if (field < max * 0.9999) return null;
  return sensor.id === 'eye'
    ? `An eye sees no wider through ${apertureText(telescope)}, or has no need to`
    : 'As many frames as a picture is put together from';
}
export function fieldRefusal(field: number, { min, max }: FieldLimits): string | null {
  // A limit as it is shown can be typed.
  if (field < min * 0.995) return `At least ${formatSkyAngle(min)} here`;
  if (field > max * 1.005) return `At most ${formatSkyAngle(max)} here`;
  return null;
}
/** `15 × 13 = 195 frames of 2.70′ × 2.70′`, for a picture `aspect` times as wide as it is high; null where one frame takes it all in. */
export function mosaicText(
  telescope: Telescope,
  sensor: Sensor,
  { field }: View,
  aspect: number,
): string | null {
  const camera = cameraOf(telescope, sensor);
  if (!camera) return null;
  const { columns, rows } = mosaicOf(camera, field, aspect);
  if (columns * rows === 1) return null;
  const { width, height } = camera.field;
  return `${columns} × ${rows} = ${columns * rows} frames of ${formatSkyAngle(width)} × ${formatSkyAngle(height)}`;
}
export const magnificationText = (view: View): string => `×${threeFigures(magnificationOf(view))}`;

// The eye at the eyepiece (S16e-14, S16e-16, S16e-20).

/** The magnification, the least there can be, and the beam that leaves the eyepiece, which the pupil sets a limit to. */
export function eyepieceRows({ aperture }: Telescope, view: View): [string, string][] {
  const magnification = magnificationOf(view);
  return [
    ['Magnification', magnificationText(view)],
    ['Least that the eye takes in', `×${threeFigures(aperture / PUPIL)}`],
    ['Beam into the eye', `${threeFigures((aperture / magnification) * 1000)} mm`],
  ];
}
export const PUPIL_HINT = `The beam that leaves the eyepiece is the aperture over the magnification wide. A pupil in the dark is ${PUPIL * 1000} mm: a wider beam would be lost, and a narrower one dims the view.`;

/** What the eye makes of the view now. */
export const EYE_CONDITION: Readonly<Record<EyeCondition, string>> = {
  settled: 'Used to the light',
  dazzled: 'Dazzled, until it is used to the light',
  blind: 'Blind, until it is used to the dark',
};
/** `4620 cd/m²`, `0.450 cd/m²`. */
const formatLuminance = (light: number): string =>
  light < 1e-5
    ? 'none'
    : `${light < 1e-3 ? light.toExponential(1).replace(/e-(\d)/, (_, power) => ` × 10⁻${superscript(power)}`) : threeFigures(light)} cd/m²`;
/** How much colour an eye sees by a light, cd/m². */
function colourText(light: number): string {
  const left = colourLeft(light);
  if (left <= 0) return 'None: too dim';
  return left < 1 ? `Some ${Math.max(5, Math.round(left * 20) * 5)}% of it` : 'All of it';
}
export const eyeRows = ({ light, condition }: EyeReading): [string, string][] => [
  ['Eye', EYE_CONDITION[condition]],
  ['Light in view', formatLuminance(light)],
  ['Colour', colourText(light)],
];

// Counts of light: electrons.

const ELECTRONS = 'e⁻';
/** `52000 e⁻`: whole, as electrons are, but for a mean under 10. */
export const formatElectrons = (n: number): string =>
  `${n > 0 && n < 9.95 && !Number.isInteger(n) ? n.toFixed(1) : Math.round(n)} ${ELECTRONS}`;
export function parseElectrons(text: string): number | null {
  const m = /^\s*(\d+(?:\.\d*)?|\.\d+)\s*(?:e⁻|e-|e)?\s*$/i.exec(text);
  return m ? Number(m[1]) : null;
}
/** Why two points can't be set, or null. */
export function stretchRefusal({ black, white }: Stretch, fullWell: number): string | null {
  if (black < 0) return 'Black is at least 0';
  if (white > fullWell) return `A pixel holds ${formatElectrons(fullWell)}`;
  if (!(black < white)) return 'Black has to be under white';
  return null;
}
/** What a stretch set by hand starts from: the picture's own, or else all that a pixel holds. */
export const firstStretch = (sensor: Sensor, auto: Stretch | null): Stretch =>
  auto ?? { black: 0, white: sensor.fullWell, curve: 'linear' };
/** Seconds: what an exposure set by hand starts from without a picture to go by: an ordinary one, a choice. */
export const FIRST_EXPOSURE = 0.01;

export const CURVES: readonly { id: Stretch['curve']; label: string; title: string }[] = [
  {
    id: 'linear',
    label: 'Linear',
    title: "As bright as it is: the picture's light is the world's",
  },
  { id: 'log', label: 'Log', title: 'Lifts what is dark, to see a night side beside a crescent' },
];
export const BALANCES: readonly { id: Balance; label: string; title: string }[] = [
  { id: 'star', label: 'To the star', title: "White ground in this star's light is white" },
  { id: 'counted', label: 'As counted', title: 'What the sensor counted in each band, untouched' },
  {
    id: 'each',
    label: 'Each band on its own',
    title: 'No cast: brings out differences, near what an eye used to the view sees',
  },
];

/** A share of the pixels: `none`, `under 0.1%`, `2.5%`. */
function shareText(share: number): string {
  if (share <= 0) return 'none';
  return share < 0.001 ? 'under 0.1%' : `${threeFigures(100 * share)}%`;
}
/** The share of the pixels that are full. */
function saturated(h: Histogram): number {
  const pixels = h.counts.reduce((sum, n) => sum + n, 0);
  // The last step is almost full too: only when the brightest pixel is full are they.
  return h.most >= h.fullWell && pixels > 0 ? h.counts[h.counts.length - 1]! / pixels : 0;
}
const fullness = (h: Histogram) => `${Math.round((100 * h.most) / h.fullWell)}% full`;
/** What the histogram says in words: its darkest and brightest pixels, the mean, and how much of the picture is saturated. */
export const histogramRows = (h: Histogram): [string, string][] => [
  ['Darkest', formatElectrons(h.least)],
  ['Mean', formatElectrons(h.mean)],
  ['Brightest', `${formatElectrons(h.most)}, ${fullness(h)}`],
  ['Saturated', shareText(saturated(h))],
];
/** The same in a line, for one band of three: `0 to 32500 e⁻ · mean 8133 · 50% full`. */
export function histogramLine(h: Histogram): string {
  const bare = (n: number) => formatElectrons(n).replace(` ${ELECTRONS}`, '');
  const full = saturated(h);
  return [
    `${bare(h.least)} to ${formatElectrons(h.most)}`,
    `mean ${bare(h.mean)}`,
    full > 0 ? `${shareText(full)} saturated` : fullness(h),
  ].join(' · ');
}

// Temperatures: the thermal sensor's scale.

/** K from `288`, `288 K` or `95.5 K`. */
export function parseTemperature(text: string): number | null {
  const m = /^\s*(\d+(?:\.\d*)?|\.\d+)\s*k?\s*$/i.exec(text);
  return m ? Number(m[1]) : null;
}
/** K: what the two ends of a scale are at least apart, so that its numbers differ. */
const APART = 1;
/** Why a scale can't be set, or null. */
export function scaleRefusal({ from, to }: HeatScale): string | null {
  const [least, most] = KELVINS;
  if (from < least) return `At least ${formatTemperature(least)}`;
  if (to > most) return `At most ${formatTemperature(most)}`;
  return to - from >= APART ? null : 'The coldest has to be under the hottest';
}
/** What a scale set by hand starts from: the picture's own, in whole kelvins, or from the Moon's night to its noon. */
export const firstScale = (heat: HeatReading | undefined): HeatScale =>
  heat
    ? {
        from: Math.max(KELVINS[0], Math.floor(heat.from)),
        to: Math.min(KELVINS[1], Math.ceil(heat.to)),
      }
    : { from: 95, to: 385 };
/** The scale that the thermal picture on the screen is drawn by; null for another sensor's, or before there is one. */
export function shownScale(
  state: SensorsState & { reading: SensorReading | null },
): HeatScale | null {
  if (state.sensor !== 'thermal') return null;
  const { scale } = settingsOf(state);
  return scale === 'auto' ? (state.reading?.heat ?? null) : scale;
}
/** Some three to six round temperatures between a scale's ends. */
export function scaleTicks({ from, to }: HeatScale): number[] {
  const rough = (to - from) / 5;
  const decade = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, decade * ([1, 2, 5, 10].find((k) => k * decade >= rough) ?? 10));
  const ticks = [];
  for (let k = Math.ceil(from / step); k * step <= to; k++) ticks.push(k * step);
  return ticks;
}
/** What the picture says of the target's heat. */
export function heatRows({
  coldest,
  hottest,
  least,
  most,
}: Omit<HeatReading, 'from' | 'to'>): [string, string][] {
  const none = `none over ${formatTemperature(least)}`;
  const isLost = coldest !== null && coldest < 1.03 * least;
  return [
    [
      'Coldest',
      coldest === null
        ? none
        : isLost
          ? `under ${formatTemperature(least)}`
          : formatTemperature(coldest),
    ],
    [
      'Hottest',
      hottest === null
        ? none
        : hottest >= 0.999 * most
          ? `over ${formatTemperature(most)}`
          : formatTemperature(hottest),
    ],
    ['Counts from', `${formatTemperature(least)} to ${formatTemperature(most)}`],
  ];
}
export const HEAT_HINT =
  "As hot as a black body this bright. What fills less than a pixel reads too cold, and so does a world's edge.";
