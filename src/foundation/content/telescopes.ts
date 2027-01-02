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

/** The camera that one sensor has on one telescope: one of its real frames (sprint 16e's step 14b). */
export interface Camera {
  /** rad: the sky that one of its pixels covers, on a side. */
  pixel: number;
  /** rad: what one frame takes in. */
  field: { width: number; height: number };
  /** Seconds: the shortest exposure it can make of a whole frame. */
  shortest: number;
  /** Seconds that it takes to read a whole frame out: how soon one exposure can follow another (step 14d). */
  readout: number;
}

export interface Telescope {
  id: string;
  name: string;
  /** Metres. */
  aperture: number;
  /** Recorded, not used by the picture, which goes by its camera's pixels. */
  focalRatio: number;
  /** One for each of its sensors, but for the eye. */
  cameras: { readonly ccd: Camera; readonly thermal?: Camera };
  cooling: Cooling;
  /** Kelvin, in use: fixed, wherever the ship is and whichever way it points. */
  opticsTemperature: number;
  /** The wavelengths its optics pass, metres. */
  range: readonly [number, number];
  sensors: readonly SensorId[];
  scatter: Scatter;
  /** What it is modelled on, and where its figures are from. */
  source: string;
  /** The same of its cameras. */
  camerasSource: string;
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

/** A full-frame camera at a focal length in metres (`FULL_FRAME`). */
const fullFrame = (focalLength: number): Camera => ({
  pixel: 3.76e-6 / focalLength,
  field: { width: 0.036 / focalLength, height: 0.024 / focalLength },
  shortest: 32e-6,
  readout: 1 / 6.3,
});
const FULL_FRAME =
  'A full-frame camera, ZWO ASI6200 with the Sony IMX455 sensor: 36 × 24 mm in pixels of 3.76 µm, exposures from 32 µs (ZWO, ASI6200 Manual 1.4), 6.3 whole frames a second (ZWO, ASI6200 product page, its later model).';

/**
 * The share of a black body's light at 8 to 12 µm that a telescope's mirrors give off: 2% for each coated in gold (Keski-Kuha 2012, as the Origins
 * Space Telescope's study report gives it, arXiv:1912.06213), and four of them, as in Webb. Gemini's two of silver came to about 2% in all
 * (Gemini Observatory). It stands for every telescope with a thermal sensor: a class value.
 */
export const MIRRORS_GLOW = 0.08;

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
    cameras: {
      ccd: {
        pixel: 59.749e-6,
        field: { width: 3.5 * DEG, height: 3.5 * DEG },
        shortest: 5e-3,
        readout: 50.525,
      },
      thermal: {
        pixel: 0.25e-3,
        field: { width: 80e-3, height: 60e-3 },
        shortest: 1 / 30,
        readout: 1 / 30,
      },
    },
    cooling: 'active',
    opticsTemperature: 100,
    range: [0.38 * UM, 14.9 * UM],
    sensors: ['ccd', 'thermal'],
    scatter: CASSINIS_LENSES,
    source:
      "Cassini's wide-angle camera: 200 mm at f/3.5, 3.5° square, from 380 nm (NASA, Cassini Imaging Science Subsystem). One set of mirrors for light and heat, to 14.9 µm, as in THEMIS on Mars Odyssey (Christensen et al. 2004, Space Sci. Rev. 110, 85). Cooled to 100 K, as the infrared detector of L'Ralph on Lucy is (Olkin et al. 2021, arXiv:2104.04575): that its optics are so cold too is our assumption.",
    camerasSource:
      "Light: 1,024 pixels a side of 59.749 µrad, exposures from 5 ms (NASA Planetary Data System, Cassini ISS wide-angle camera description). Heat: THEMIS's, 320 × 240 pixels of 0.25 mrad, which takes 30 frames a second (Christensen et al. 2004); that one frame is as long as their interval is our assumption. A whole frame of light is read out and sent in 50.525 s, at the usual rate (Cassini ISS Data User's Guide, 2018).",
  },
  {
    id: 'refractor-100mm',
    name: '100 mm refractor',
    aperture: 0.1,
    focalRatio: 7.6,
    cameras: { ccd: fullFrame(0.757) },
    cooling: 'warm',
    opticsTemperature: ROOM,
    range: [0.38 * UM, 1 * UM],
    sensors: ['eye', 'ccd'],
    scatter: CASSINIS_LENSES,
    source:
      'Takahashi FC-100DF with its flattener: 757 mm, f/7.6, a 44 mm image circle (Takahashi Europe, TFK10110), with a full-frame sensor. The range and the temperature are our estimates.',
    camerasSource: FULL_FRAME,
  },
  {
    id: 'reflector-400mm',
    name: '0.4 m reflector',
    aperture: 0.432,
    focalRatio: 6.8,
    cameras: { ccd: fullFrame(2.939) },
    cooling: 'warm',
    opticsTemperature: ROOM,
    range: [0.38 * UM, 2.5 * UM],
    sensors: ['eye', 'ccd'],
    scatter: HUBBLES_MIRROR,
    source:
      'PlaneWave CDK17: 432 mm, 2,939 mm, f/6.8, a 70 mm image circle (PlaneWave product page), with a full-frame sensor. The range and the temperature are our estimates.',
    camerasSource: FULL_FRAME,
  },
  {
    id: 'class-1m',
    name: '1 m class',
    aperture: 1,
    focalRatio: 7.95,
    cameras: {
      ccd: {
        pixel: 0.389 * ARCSEC,
        field: { width: 26.6 * ARCMIN, height: 26.6 * ARCMIN },
        shortest: 0.13,
        readout: 28,
      },
    },
    cooling: 'warm',
    opticsTemperature: ROOM,
    range: [0.32 * UM, 2.5 * UM],
    sensors: ['eye', 'ccd'],
    scatter: HUBBLES_MIRROR,
    source:
      "Las Cumbres Observatory's 1 m telescopes, f/7.95 by the 0.389″ that a pixel of 15 µm covers, mirrors of aluminium under quartz, with the Sinistro camera, 26.6′ square (Las Cumbres Observatory, 1-meter specifications and Sinistro; Brown et al. 2013, arXiv:1305.2437). The range and the temperature are our estimates.",
    camerasSource:
      "Sinistro: pixels of 0.389″, coarser than the mirror's finest detail, as they are made for the air's blur. No shortest exposure was found for it: 0.13 s is how long its shutter's disc takes to move (Las Cumbres Observatory, shutter tuning), our assumption. 28 s from one frame to the next (Las Cumbres Observatory, Sinistro).",
  },
  {
    id: 'hubble-class',
    name: 'Hubble class',
    aperture: 2.4,
    focalRatio: 24,
    cameras: {
      ccd: {
        pixel: 0.0395 * ARCSEC,
        field: { width: 162 * ARCSEC, height: 162 * ARCSEC },
        shortest: 0.5,
        readout: 96,
      },
    },
    cooling: 'warm',
    opticsTemperature: 294,
    range: [0.11 * UM, 3 * UM],
    sensors: ['eye', 'ccd'],
    scatter: HUBBLES_MIRROR,
    source:
      "Hubble: f/24, 0.11 to 3 µm, where its own heat sets the end (STScI, HST Primer, an older edition: today's starts at 0.09); mirrors kept at 21 °C (NASA, Hubble's optics); the field of Wide Field Camera 3, 162″ square (STScI, WFC3 performance).",
    camerasSource:
      'The visible channel of Wide Field Camera 3: pixels of 0.0395″, exposures from 0.5 s, and 96 s to read a whole frame out (STScI, WFC3 Instrument Handbook, 2.2, 6.2 and 6.7).',
  },
  {
    id: 'roman-class',
    name: 'Roman class',
    aperture: 2.4,
    focalRatio: 7.9,
    cameras: {
      ccd: {
        pixel: 0.11 * ARCSEC,
        field: { width: 2800 * ARCSEC, height: 1400 * ARCSEC },
        shortest: 3.16,
        readout: 3.16,
      },
    },
    cooling: 'passive',
    opticsTemperature: 265,
    range: [0.4 * UM, 2.3 * UM],
    sensors: ['eye', 'ccd'],
    scatter: HUBBLES_MIRROR,
    source:
      "Roman: 2.4 m, f/7.9, mirrors at 265 K (NASA Goddard, Roman observatory technical parameters); the Wide Field Instrument's field, 2,800 by 1,400″ with its gaps, and 0.48 to 2.3 µm (STScI, Description of the WFI). Ours starts at 0.4 µm, to pass the blue band.",
    camerasSource:
      'The Wide Field Instrument: pixels of 0.11″, one of its frames read in 3.16 s, the least there is (STScI, Roman documentation, Description of the WFI and Imaging MultiAccum Tables). Its detectors see infrared light too: ours is the CCD that all telescopes here have. That an exposure follows another after one such frame is our assumption.',
  },
  {
    id: 'webb-class',
    name: 'Webb class',
    aperture: 6.5,
    focalRatio: 20,
    cameras: {
      ccd: {
        pixel: 0.031 * ARCSEC,
        field: { width: 5.1 * ARCMIN, height: 2.2 * ARCMIN },
        shortest: 10.737,
        readout: 10.737,
      },
      thermal: {
        pixel: 0.11 * ARCSEC,
        field: { width: 74 * ARCSEC, height: 113 * ARCSEC },
        shortest: 2.775,
        readout: 2.775,
      },
    },
    cooling: 'passive',
    opticsTemperature: 45,
    range: [0.6 * UM, 28.5 * UM],
    sensors: ['ccd', 'thermal'],
    scatter: HUBBLES_MIRROR,
    source:
      'Webb: 6.5 m, f/20 (STScI, JWST Telescope); mirrors at 34 to 55 K behind its sunshield (NASA, Is Webb at its final temperature?, 2022); 0.6 to 28.5 µm, as its mirrors are of gold, which takes in green and blue light (NASA, Webb fact sheet). So it has the red filter alone: no colour, and no use for an eye.',
    camerasSource:
      "Light: NIRCam's two fields of 2.2′ and the 44″ between them (STScI, NIRCam Field of View), taken as one; pixels of 0.031″, a whole frame read in 10.737 s (STScI, NIRCam Detector Subarrays). Heat: MIRI's imager, 0.11″ and 74 × 113″, a whole frame in 2.775 s (STScI, MIRI Imaging). Both are faster with a part of the frame, which ours don't do. That an exposure follows another after one such frame, to clear it, is our assumption.",
  },
  {
    id: 'class-8m',
    name: '8 m class',
    aperture: 8.1,
    focalRatio: 16,
    cameras: {
      ccd: {
        pixel: 0.0096 * ARCSEC,
        field: { width: 5.5 * ARCMIN, height: 5.5 * ARCMIN },
        shortest: 0.0383,
        readout: 0.0383,
      },
    },
    cooling: 'warm',
    opticsTemperature: 274,
    range: [0.4 * UM, 28 * UM],
    sensors: ['eye', 'ccd'],
    scatter: HUBBLES_MIRROR,
    source:
      'Gemini: 8.1 m, a focal length of 128.12 m (Gemini Observatory, telescope optics); mirrors of protected silver, good from 0.4 µm (SPIE 9906, 990632, 2016). Those in Hawaii stand in air of 1.3 °C on average (Maunakea; arXiv:2508.00245), and ours is as warm: an assumption, as it is in space.',
    camerasSource:
      "Two of Gemini's cameras in one, which nobody has built: the pixels of its speckle cameras, 0.0096″, as sharp as the mirror is, and their shortest exposure of a whole frame, 38.3 ms (Scott et al. 2021, Front. Astron. Space Sci. 8, 716560), over the 5.5′ of its GMOS (Gemini Observatory). GMOS's own pixels are 0.08″, for the air's blur. That frames follow each other as fast as the shortest is our assumption.",
  },
  {
    id: 'class-30m',
    name: '30 m class',
    aperture: 30,
    focalRatio: 15,
    cameras: {
      ccd: {
        pixel: 0.004 * ARCSEC,
        field: { width: 8.3 * ARCMIN, height: 3 * ARCMIN },
        shortest: 0.72,
        readout: 0.72,
      },
      thermal: {
        pixel: 0.029 * ARCSEC,
        field: { width: 30 * ARCSEC, height: 30 * ARCSEC },
        shortest: 1 / 150,
        readout: 1 / 150,
      },
    },
    cooling: 'passive',
    opticsTemperature: 45,
    range: [0.31 * UM, 28 * UM],
    sensors: ['eye', 'ccd', 'thermal'],
    scatter: HUBBLES_MIRROR,
    source:
      "The Thirty Meter Telescope: 30 m, a combined focal length of 450 m, 0.31 to 28 µm (National Astronomical Observatory of Japan, TMT); the field of its wide-field spectrometer, 8.3 by 3′ (TMT Detailed Science Case, arXiv:1505.01195). That one stands on warm ground. Ours is in space, and as cold as Webb's behind a sunshield: our assumption.",
    camerasSource:
      "Planned ones, none built. Light: the pixels of IRIS, 0.004″ (arXiv:1808.07495), read in 0.72 s (IRIS data rates, by its makers' sums), over the whole of that spectrometer's field, where IRIS takes in 34″: our assumption. Heat: MICHI, some 30″ on 1,024 pixels a side, so 0.029″ each (Packham, TMT Science Forum 2017), of a kind that is read up to 150 times a second (ESO, Aquarius). Those are the times that a readout takes too.",
  },
];

/**
 * - `eye`: 0.03 to 0.06 of the photons that enter it are used (Baylor 1979, as given in PMC3831599). It counts no
 *   electrons: nothing fills, and the eye's own limits are in `model/sensing/eye.ts`.
 * - `ccd`: the visible channel of Hubble's Wide Field Camera 3: 200 to 1,000 nm, 69% at 600 nm, 63,000 to 72,000
 *   electrons, 3.1 of read noise, and some 10.5 an hour in the dark (STScI, WFC3 Instrument Handbook, chapters 3 and 5).
 * - `thermal`: Webb's MIRI, arsenic-doped silicon: 60% from 6 to 12 µm, 200,000 electrons, 14 of read noise, 0.2 a
 *   second in the dark (Rieke et al. 2015, arXiv:1508.02362; STScI, MIRI Detector Overview). The band is ours, round
 *   10 µm. `needsBelow` is a choice: at 120 K a telescope's mirrors (`MIRRORS_GLOW`) shine at 10 µm about as much as a world of
 *   100 K does (Planck's law). The detector has a cooler of its own.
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

/** The filters a sensor has on a telescope: those whose light its optics pass, but for a tenth at most. */
export const filtersOf = (telescope: Telescope, sensor: Sensor): readonly FilterId[] =>
  sensor.id !== 'ccd'
    ? sensor.filters
    : sensor.filters.filter((id) => {
        const { centre, width } = FILTERS[id];
        return telescope.range[0] <= centre - 0.4 * width;
      });
