/**
 * From a thermal camera's counts to temperatures, and to the colours that stand for them (sprint 16e's step 13). A temperature here is that of a
 * black body as bright in the camera's band: what a real thermal camera gives too.
 */

import { SENSORS } from '../../foundation/content/telescopes';
import { thermalRadiance } from './light';

/** Metres: the thermal sensor's band. */
export const HEAT_RANGE = SENSORS.thermal.range;

/** K: what the tables below go from and to. A star hotter than this is worked out by itself. */
export const KELVINS = [20, 6500] as const;
/** Steps of each. */
export const HEAT_STEPS = 1024;

const [COLDEST, HOTTEST] = KELVINS.map(Math.log) as [number, number];
/** ln W/m²/sr of a temperature in the sensor's band. */
const radianceLog = (kelvin: number): number => Math.log(thermalRadiance(kelvin, HEAT_RANGE));
const between = (table: Float32Array, x: number): number => {
  const k = Math.min(table.length - 2, Math.max(0, Math.floor(x)));
  const u = Math.min(1, Math.max(0, x - k));
  return table[k]! * (1 - u) + table[k + 1]! * u;
};

/** ln of the radiance (W/m²/sr), by even steps of ln K: for the shader, and read here as it is there (`RADIANCE_AT`). */
export const RADIANCE_TABLE = Float32Array.from({ length: HEAT_STEPS }, (_, k) =>
  radianceLog(Math.exp(COLDEST + ((HOTTEST - COLDEST) * k) / (HEAT_STEPS - 1))),
);
/** ln of the radiance at the table's ends. */
export const RADIANCE_LOGS = [RADIANCE_TABLE[0]!, RADIANCE_TABLE[HEAT_STEPS - 1]!] as const;

/** ln K, by even steps of the radiance's logarithm between those. */
export const KELVIN_TABLE = Float32Array.from({ length: HEAT_STEPS }, (_, k) => {
  const wanted = RADIANCE_LOGS[0] + ((RADIANCE_LOGS[1] - RADIANCE_LOGS[0]) * k) / (HEAT_STEPS - 1);
  let [low, high] = [COLDEST, HOTTEST];
  for (let n = 0; n < 40; n++) {
    const middle = (low + high) / 2;
    if (radianceLog(Math.exp(middle)) < wanted) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
});

/** `thermalRadiance` in the sensor's band, by its table: within 1 part in 1,000. */
export const radianceAt = (kelvin: number): number =>
  Math.exp(
    between(
      RADIANCE_TABLE,
      ((Math.log(kelvin) - COLDEST) / (HOTTEST - COLDEST)) * (HEAT_STEPS - 1),
    ),
  );
/** K: how hot a black body is that shines this brightly in the band, W/m²/sr. None is under `KELVINS`' first. */
export const kelvinAt = (radiance: number): number =>
  radiance > 0
    ? Math.exp(
        between(
          KELVIN_TABLE,
          ((Math.log(radiance) - RADIANCE_LOGS[0]) / (RADIANCE_LOGS[1] - RADIANCE_LOGS[0])) *
            (HEAT_STEPS - 1),
        ),
      )
    : KELVINS[0];

/**
 * The colours from cold to hot, sRGB: matplotlib's "inferno" (van der Walt & Smith 2015, CC0), made for equal steps to look equal, and to be told apart in
 * grey and without red or green. Without its first tenth, which goes to black: that is for what is colder than the scale, and for what isn't
 * counted at all, as an empty sky.
 */
export const HEAT_COLOURS = (
  '160b39 260c51 360961 470b6a 57106e 65156e 751b6e 84206b 932667 a32c61 b1325a c03a51 cc4248 ' +
  'd94d3d e45a31 ec6726 f37819 f8870e fb9906 fcac11 fbbe23 f7d13d f3e35a f2f482 fcffa4'
).split(' ');

/** The temperatures, K, that the first and the last colour stand for. */
export interface HeatScale {
  from: number;
  to: number;
}

/** What a thermal picture came to, K. */
export interface HeatReading extends HeatScale {
  /** The coldest and the hottest counted on the target (or in the picture, if it shows no disc); null with nothing counted. */
  coldest: number | null;
  hottest: number | null;
  /** What is colder than this can't be told from the grain. */
  least: number;
  /** What is hotter than this fills a pixel. */
  most: number;
}

/** How far over the noise of an empty pixel a count must be to be shown, in its standard deviations: the usual three. */
export const COUNTED_FROM = 3;
/** Up to this share of the pixels that stand out so is taken for grain: of a bell curve it is 0.13%, and this is well over it. A choice (sprint 16e's step 14b). */
export const BY_CHANCE = 0.01;
/** The least that the automatic scale spans, over its hottest: a tenth. So that an even world doesn't show its grain alone. A choice. */
const LEAST_SPAN = 0.1;

/** The automatic scale: from the coldest to the hottest. */
export function autoScale(coldest: number, hottest: number): HeatScale {
  const wider = Math.max(0, LEAST_SPAN * hottest - (hottest - coldest)) / 2;
  return { from: coldest - wider, to: hottest + wider };
}
