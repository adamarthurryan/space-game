/**
 * The telescopes a ship may carry, their sensors and filters (S16e-13 to S16e-15 in planning/sprint-16e.md): a
 * fixed list of named classes, each modelled on a real instrument. What a telescope needs (cold optics, its real
 * field) is recorded for later costs and limits, and not enforced. Imported directly, not through `registry`.
 * Lengths are metres, angles rad.
 */

export type Cooling = 'warm' | 'passive' | 'active';
export type SensorId = 'eye' | 'ccd' | 'thermal';
export type FilterId = 'clear' | 'blue' | 'green' | 'red' | 'colour';

/**
 * How its optics scatter light far from where it belongs, beside diffraction (sprint 16e's step 11b; `model/sensing/halo.ts` has the formulas):
 * by what roughness polishing left on its mirror and the dust on it, or all as it was measured in the sky.
 */
export type Scatter =
  | {
      by: 'roughness';
      /** Metres: of the mirror's surface, rms, in ripples shorter than `ripples`. */
      rms: number;
      /** Metres: the longest ripples measured. */
      ripples: number;
      /** How steeply their light falls far out, by this power of the angle. */
      slope: number;
      /** The share of the mirror that dust covers. */
      dust: number;
    }
  | {
      by: 'measured';
      /** The share of a point's light in a steradian, near its middle. */
      peak: number;
      /** rad: even to about here, and falling by the power `slope` beyond. */
      shoulder: number;
      slope: number;
    };

export interface Telescope {
  id: string;
  name: string;
  /** Metres. */
  aperture: number;
  /** Recorded, not used by the picture: zoom stands in for it (S16e-21). */
  focalRatio: number;
  /** The real sensor's field, rad: drawn as an outline. */
  field: { width: number; height: number };
  cooling: Cooling;
  /** Kelvin, in use. */
  opticsTemperature: number;
  /** The wavelengths its optics pass, metres. */
  range: readonly [number, number];
  sensors: readonly SensorId[];
  scatter: Scatter;
  /** What it is modelled on, and where its figures are from. */
  source: string;
}

export interface Sensor {
  id: SensorId;
  name: string;
  /** Metres. */
  range: readonly [number, number];
  filters: readonly FilterId[];
  /** Electrons per photon. */
  efficiency: number;
  /** Electrons a pixel holds. */
  fullWell: number;
  /** Electrons of noise per read. */
  readNoise: number;
  /** Electrons per second in the dark. */
  dark: number;
  /** The warmest optics it works behind, kelvin: recorded, and used only to say which telescopes carry it. */
  needsBelow: number | null;
}

export interface Filter {
  id: FilterId;
  name: string;
  /** Metres. */
  centre: number;
  width: number;
  /** How much of each of the map's three bands it passes: red, green, blue. */
  bands: readonly [number, number, number];
}

const NM = 1e-9;
const UM = 1e-6;
const ARCSEC = Math.PI / 648_000;
const ARCMIN = 60 * ARCSEC;
const DEG = 60 * ARCMIN;

/** K: warm optics, at a room's temperature, for instruments made to be used in the open air. */
const ROOM = 290;

/** What a full-frame sensor, 36 × 24 mm, takes in at a focal length in metres. */
const fullFrame = (focalLength: number): Telescope['field'] => ({
  width: 0.036 / focalLength,
  height: 0.024 / focalLength,
});

/**
 * Hubble's main mirror as it was measured in orbit: 0.0096 waves of 633 nm in ripples under 120 mm, falling by the power 2.5 (Hasan and
 * Burrows 1995, PASP 107, 289, their equations 11 to 15). It scatters 1.9% of green light. Measured from the 20th to about the 1,000th
 * diffraction ring (2″ to 100″); farther out it is the same law drawn on. It stands for every telescope with mirrors here, as no others'
 * figures were found that go so far out: a class value. It is a very smooth one, so smaller, cheaper mirrors may well scatter more.
 *
 * Dust covered some 1% of it before launch, by photographs (the same paper, 5.3). It matters most past some 400″.
 */
const HUBBLES_MIRROR: Scatter = {
  by: 'roughness',
  rms: 6.08e-9,
  ripples: 0.12,
  slope: 2.5,
  dust: 0.01,
};
/**
 * Cassini's wide-angle camera, from stars and moons seen in flight (West et al. 2010, Planet. Space Sci. 58, 1475; the patterns as published,
 * `COISS_0011/calib/xpsf` in NASA's Planetary Data System). Fitted by us to those through its red, green and blue filters, with a round
 * opening's diffraction (`model/sensing/halo.ts`) taken off, from 12 to 512 pixels (2.5′ to 1.8°), where it follows them to some 45%. It holds
 * 5% of the light, 3.4% within what was measured; they have 2.9 to 4.7%. No order by wavelength shows in the three. It is a camera with
 * lenses, so it stands for the refractor too: a class value. (Lenses for the night sky seen from the ground, with the air's own scatter, give
 * a fifth to one and a half times as much between 0.06 and 0.3°: Liu et al. 2022, arXiv:2110.11598.)
 */
const CASSINIS_LENSES: Scatter = {
  by: 'measured',
  peak: 243,
  shoulder: 4.18e-3,
  slope: 2.5,
};

/** Smallest first. */
export const TELESCOPES: readonly Telescope[] = [
  {
    id: 'close-range-camera',
    name: 'Close-range camera',
    aperture: 0.057,
    focalRatio: 3.5,
    field: { width: 3.5 * DEG, height: 3.5 * DEG },
    cooling: 'active',
    opticsTemperature: 100,
    range: [0.38 * UM, 14.9 * UM],
    sensors: ['ccd', 'thermal'],
    scatter: CASSINIS_LENSES,
    source:
      "Cassini's wide-angle camera: 200 mm at f/3.5, 3.5° square, from 380 nm (NASA, Cassini Imaging Science Subsystem). One set of mirrors for light and heat, to 14.9 µm, as in THEMIS on Mars Odyssey (Christensen et al. 2004, Space Sci. Rev. 110, 85). Cooled to 100 K, as the infrared detector of L'Ralph on Lucy is (Olkin et al. 2021, arXiv:2104.04575): that its optics are so cold too is our assumption.",
  },
  {
    id: 'refractor-100mm',
    name: '100 mm refractor',
    aperture: 0.1,
    focalRatio: 7.6,
    field: fullFrame(0.757),
    cooling: 'warm',
    opticsTemperature: ROOM,
    range: [0.38 * UM, 1 * UM],
    sensors: ['eye', 'ccd'],
    scatter: CASSINIS_LENSES,
    source:
      'Takahashi FC-100DF with its flattener: 757 mm, f/7.6, a 44 mm image circle (Takahashi Europe, TFK10110), with a full-frame sensor. The range and the temperature are our estimates.',
  },
  {
    id: 'reflector-400mm',
    name: '0.4 m reflector',
    aperture: 0.432,
    focalRatio: 6.8,
    field: fullFrame(2.939),
    cooling: 'warm',
    opticsTemperature: ROOM,
    range: [0.38 * UM, 2.5 * UM],
    sensors: ['eye', 'ccd'],
    scatter: HUBBLES_MIRROR,
    source:
      'PlaneWave CDK17: 432 mm, 2,939 mm, f/6.8, a 70 mm image circle (PlaneWave product page), with a full-frame sensor. The range and the temperature are our estimates.',
  },
  {
    id: 'class-1m',
    name: '1 m class',
    aperture: 1,
    focalRatio: 7.95,
    field: { width: 26.6 * ARCMIN, height: 26.6 * ARCMIN },
    cooling: 'warm',
    opticsTemperature: ROOM,
    range: [0.32 * UM, 2.5 * UM],
    sensors: ['eye', 'ccd'],
    scatter: HUBBLES_MIRROR,
    source:
      "Las Cumbres Observatory's 1 m telescopes, f/7.95 by the 0.389″ that a pixel of 15 µm covers, mirrors of aluminium under quartz, with the Sinistro camera, 26.6′ square (Las Cumbres Observatory, 1-meter specifications and Sinistro; Brown et al. 2013, arXiv:1305.2437). The range and the temperature are our estimates.",
  },
  {
    id: 'hubble-class',
    name: 'Hubble class',
    aperture: 2.4,
    focalRatio: 24,
    field: { width: 162 * ARCSEC, height: 162 * ARCSEC },
    cooling: 'warm',
    opticsTemperature: 294,
    range: [0.11 * UM, 3 * UM],
    sensors: ['eye', 'ccd'],
    scatter: HUBBLES_MIRROR,
    source:
      "Hubble: f/24, 0.11 to 3 µm, where its own heat sets the end (STScI, HST Primer, an older edition: today's starts at 0.09); mirrors kept at 21 °C (NASA, Hubble's optics); the field of Wide Field Camera 3, 162″ square (STScI, WFC3 performance).",
  },
  {
    id: 'roman-class',
    name: 'Roman class',
    aperture: 2.4,
    focalRatio: 7.9,
    field: { width: 2800 * ARCSEC, height: 1400 * ARCSEC },
    cooling: 'passive',
    opticsTemperature: 265,
    range: [0.4 * UM, 2.3 * UM],
    sensors: ['eye', 'ccd'],
    scatter: HUBBLES_MIRROR,
    source:
      "Roman: 2.4 m, f/7.9, mirrors at 265 K (NASA Goddard, Roman observatory technical parameters); the Wide Field Instrument's field, 2,800 by 1,400″ with its gaps, and 0.48 to 2.3 µm (STScI, Description of the WFI). Ours starts at 0.4 µm, to pass the blue band.",
  },
  {
    id: 'class-6m',
    name: '6 m class',
    aperture: 6.5,
    focalRatio: 20,
    field: { width: 5.1 * ARCMIN, height: 2.2 * ARCMIN },
    cooling: 'passive',
    opticsTemperature: 45,
    range: [0.4 * UM, 28.5 * UM],
    sensors: ['eye', 'ccd', 'thermal'],
    scatter: HUBBLES_MIRROR,
    source:
      "Webb: 6.5 m, f/20 (STScI, JWST Telescope); mirrors at 34 to 55 K behind its sunshield (NASA, Is Webb at its final temperature?, 2022); NIRCam's two fields of 2.2′ and the 44″ between them (STScI, NIRCam Field of View); 0.6 to 28.5 µm (NASA, Webb fact sheet). Its gold mirrors pass no green or blue. Ours are of protected silver, good from 0.4 µm, as Gemini's are (SPIE 9906, 990632, 2016).",
  },
  {
    id: 'class-30m',
    name: '30 m class',
    aperture: 30,
    focalRatio: 15,
    field: { width: 8.3 * ARCMIN, height: 3 * ARCMIN },
    cooling: 'passive',
    opticsTemperature: 45,
    range: [0.31 * UM, 28 * UM],
    sensors: ['eye', 'ccd', 'thermal'],
    scatter: HUBBLES_MIRROR,
    source:
      "The Thirty Meter Telescope: 30 m, a combined focal length of 450 m, 0.31 to 28 µm (National Astronomical Observatory of Japan, TMT); the field of its wide-field spectrometer, 8.3 by 3′ (TMT Detailed Science Case, arXiv:1505.01195). That one stands on warm ground. Ours is in space, and as cold as Webb's behind a sunshield: our assumption.",
  },
];

/**
 * - `eye`: 0.03 to 0.06 of the photons that enter it are used (Baylor 1979, as given in PMC3831599). It counts no
 *   electrons: nothing fills, and the eye's own limits are in `model/sensing/eye.ts`.
 * - `ccd`: the visible channel of Hubble's Wide Field Camera 3: 200 to 1,000 nm, 69% at 600 nm, 63,000 to 72,000
 *   electrons, 3.1 of read noise, and some 10.5 an hour in the dark (STScI, WFC3 Instrument Handbook, chapters 3 and 5).
 * - `thermal`: Webb's MIRI, arsenic-doped silicon: 60% from 6 to 12 µm, 200,000 electrons, 14 of read noise, 0.2 a
 *   second in the dark (Rieke et al. 2015, arXiv:1508.02362; STScI, MIRI Detector Overview). The band is ours, round
 *   10 µm. `needsBelow` is worked out: a telescope's mirrors give off about a tenth of a black body's light, so at
 *   120 K they shine at 10 µm as much as a world of 100 K does (Planck's law). The detector has a cooler of its own.
 */
export const SENSORS: Readonly<Record<SensorId, Sensor>> = {
  eye: {
    id: 'eye',
    name: 'Eye',
    range: [380 * NM, 780 * NM],
    filters: ['clear'],
    efficiency: 0.05,
    fullWell: Infinity,
    readNoise: 0,
    dark: 0,
    needsBelow: null,
  },
  ccd: {
    id: 'ccd',
    name: 'CCD',
    range: [200 * NM, 1000 * NM],
    filters: ['clear', 'blue', 'green', 'red', 'colour'],
    efficiency: 0.69,
    fullWell: 65_000,
    readNoise: 3.1,
    dark: 0.003,
    needsBelow: null,
  },
  thermal: {
    id: 'thermal',
    name: 'Thermal',
    range: [8 * UM, 12 * UM],
    filters: ['clear'],
    efficiency: 0.6,
    fullWell: 200_000,
    readNoise: 14,
    dark: 0.2,
    needsBelow: 120,
  },
};

/**
 * The bands are Baader's blue, green and red imaging filters: 400 to 510, 490 to 580 and 595 to 690 nm (Sommers-Bausch
 * Observatory, Filter Information). `clear` is their sum and `colour` the three taken one after another, so each
 * has the width of the whole. They are for visible light: the thermal sensor's `clear` is its own whole range.
 */
export const FILTERS: Readonly<Record<FilterId, Filter>> = {
  clear: { id: 'clear', name: 'Clear', centre: 545 * NM, width: 290 * NM, bands: [1, 1, 1] },
  blue: { id: 'blue', name: 'Blue', centre: 455 * NM, width: 110 * NM, bands: [0, 0, 1] },
  green: { id: 'green', name: 'Green', centre: 535 * NM, width: 90 * NM, bands: [0, 1, 0] },
  red: { id: 'red', name: 'Red', centre: 642.5 * NM, width: 95 * NM, bands: [1, 0, 0] },
  colour: { id: 'colour', name: 'Colour', centre: 545 * NM, width: 290 * NM, bands: [1, 1, 1] },
};
