/**
 * The colours of what the ground is made of (S16d-2 in planning/sprint-16d.md): real hues, and as
 * bright as they are. There is no stretch: look 1's cut sheet offered several, and the user chose none.
 *
 * Each unit has two ends, by its `mix`: its own colour, and that of the darker material in it. They are
 * reflectances from 0 to 1 in linear red, green and blue. The brightnesses are the round values usually given for
 * the real places named; the hues are judged from their colour pictures. None was read from a paper
 * for this, so they are starting points for the first look, not measurements.
 */

import type { SurfaceUnit } from './units';

export type Reflectance = readonly [number, number, number];

export interface UnitColour {
  /** With none of the second material, and with nothing else. */
  clean: Reflectance;
  dark: Reflectance;
  /** How much brighter fresh ground is than ground worn by space, as a factor. */
  fresh: number;
}

/**
 * New rock's hue beside old soil's, as a factor: light and the star's wind redden ground as they darken it. Clementine saw
 * fresh highland craters some 15% less red from 415 to 750 nm than the soil round them (quoted from memory), of which these
 * are red's and blue's parts; on NASA's colour map of the Moon the brightest 2% is as much bluer than the dullest third.
 */
export const NEW_ROCK: Reflectance = [0.955, 1, 1.05];

/**
 * The dark end of an airless battered world's lava, bluest where richest in titanium: some 5% bluer over green than the
 * ground round it, as between the Moon's seas and its highlands on NASA's colour map, and no more.
 */
export const SEA_LAVA: Reflectance = [0.0515, 0.0485, 0.0452];

/** Only the units drawn so far: painting another is an error, not a wrong colour. A giant's are below. */
export const PALETTE: Partial<Record<SurfaceUnit, UnitColour>> = {
  // The Moon: feldspar highlands, and the iron-rich ground of its far side's great basin.
  regolith: { clean: [0.24, 0.225, 0.205], dark: [0.1, 0.0875, 0.075], fresh: 1.9 },
  // The Moon's highlands about where they are nearly pure feldspar, to where more iron is mixed in.
  'pale-crust': { clean: [0.262, 0.248, 0.229], dark: [0.15, 0.134, 0.118], fresh: 1.9 },
  // Mercury's plains, poor in iron and nearly as pale as the ground round them, to the Moon's seas, blue-grey where
  // richest in titanium.
  lava: { clean: [0.142, 0.128, 0.114], dark: [0.052, 0.049, 0.048], fresh: 1.9 },
  // Rhea's clean ice, to ground as dark as Callisto's and Umbriel's: neutral here, as Umbriel's (`dirtTint` in paint.ts).
  'water-ice': { clean: [0.66, 0.68, 0.7], dark: [0.0825, 0.081, 0.079], fresh: 1.25 },
  // Snow new each winter, to old firn with the dust of a summer on it.
  snow: { clean: [0.76, 0.78, 0.8], dark: [0.46, 0.45, 0.43], fresh: 1 },
  // Charon's pole and Pluto's dark belt, over ice.
  tholin: { clean: [0.6, 0.54, 0.47], dark: [0.17, 0.082, 0.05], fresh: 1.15 },
  // Pluto's nitrogen plain and Triton's south.
  'volatile-ice': { clean: [0.86, 0.82, 0.74], dark: [0.4, 0.32, 0.25], fresh: 1.05 },
  // Shelves over pale sand, to open ocean (as maps of the Earth's sea floor are tinted, not as it is lit).
  water: { clean: [0.1, 0.25, 0.27], dark: [0.013, 0.034, 0.074], fresh: 1 },
  // Snow on thick floes, to thin new ice over dark water.
  'sea-ice': { clean: [0.7, 0.74, 0.78], dark: [0.27, 0.38, 0.47], fresh: 1 },
  // Quartz sand and dust, to wet clay: both without rust, which the air adds (`rustTint` in paint.ts).
  soil: { clean: [0.37, 0.335, 0.28], dark: [0.105, 0.093, 0.075], fresh: 1 },
  // Granite, to dark, wet or basaltic rock.
  'bare-rock': { clean: [0.3, 0.285, 0.265], dark: [0.115, 0.107, 0.1], fresh: 1 },
  // A flow on Hawaii some years old, to one just cooled, glassy and black.
  'new-lava': { clean: [0.07, 0.066, 0.063], dark: [0.028, 0.027, 0.027], fresh: 1 },
  // Pumice and cinders, to black basalt glass, as on the Moon's dark mantles.
  ash: { clean: [0.125, 0.115, 0.105], dark: [0.04, 0.0375, 0.036], fresh: 1.3 },
  // Dry grass and scrub over pale ground, to closed forest, as the Earth's from orbit (`starGreen` in paint.ts).
  plants: { clean: [0.155, 0.165, 0.062], dark: [0.03, 0.055, 0.019], fresh: 1 },
  // Blooms of chalky drifters off cold coasts, to the green of rich water: over blue sea, so both dark.
  plankton: { clean: [0.04, 0.15, 0.13], dark: [0.016, 0.062, 0.036], fresh: 1 },
  // Enceladus, the whitest thing there is under a star, to the blue walls of its cracks.
  'new-ice': { clean: [0.82, 0.84, 0.86], dark: [0.33, 0.47, 0.56], fresh: 1.05 },
  // Europa: its pale plains, to the brown of its newest ridges.
  'brine-ice': { clean: [0.68, 0.62, 0.53], dark: [0.2, 0.108, 0.062], fresh: 1.05 },
  // Iapetus's dark face, which sends back some 4 or 5% of the light.
  'dark-dust': { clean: [0.12, 0.085, 0.06], dark: [0.042, 0.031, 0.024], fresh: 1 },
  // Dried lake beds: pale clay and lime, to mud stained and half buried.
  'sea-bed': { clean: [0.45, 0.415, 0.35], dark: [0.19, 0.17, 0.14], fresh: 1.1 },
  // A salt flat, to salt under dust.
  salt: { clean: [0.7, 0.68, 0.64], dark: [0.4, 0.365, 0.315], fresh: 1.05 },
  // Io: pale frost of sulfur dioxide on yellow sulfur, to the brown-red round its vents and at its poles.
  sulfur: { clean: [0.72, 0.68, 0.46], dark: [0.3, 0.13, 0.05], fresh: 1.05 },
  // Quartz dunes, as the Sahara's before their rust, to Mars's of basalt.
  dunes: { clean: [0.4, 0.35, 0.27], dark: [0.1, 0.088, 0.078], fresh: 1 },
  // Rock that cooled on melt: grey and weathered by hot gas, to a black new skin.
  crust: { clean: [0.125, 0.115, 0.106], dark: [0.03, 0.028, 0.0265], fresh: 1 },
  // By the light that falls on it alone; its own is `glow.ts`'s.
  melt: { clean: [0.05, 0.042, 0.037], dark: [0.035, 0.03, 0.028], fresh: 1 },
};

/**
 * Lava under air: its dry end is weathered and buried in dust, not the Moon's bare sea floor.
 */
export const DUSTY_LAVA: Reflectance = [0.215, 0.185, 0.15];
/**
 * …and its dark end is weathered too, as gas and water turn a flow's black glass to rust and clay: Hawaii's flows go from black to brown in some
 * thousands of years, while the ground is still bare rock. Only what is new (`new-lava`) stays black. A judgement, by pictures of Hawaii's.
 */
export const WEATHERED_LAVA: Reflectance = [0.105, 0.079, 0.058];

/** Ground's rust: iron oxides made cool and wet (goethite, ochre) and hot or dry (hematite, red), as factors. */
export const OCHRE: Reflectance = [1.1, 0.95, 0.73];
export const HEMATITE: Reflectance = [1.24, 0.82, 0.57];

/**
 * Sea in which iron is rusting, over a pale shelf and out from land. When life first made oxygen, the iron dissolved in the
 * sea turned to fine iron hydroxide: that takes the blue out of the light, as water itself takes the red, so what is
 * left is green. After Matsuo et al. 2025 (Nature Ecology & Evolution 9, 599; known here by its abstract and reports
 * of it, not read whole). It rests on models of the Archaean sea and on the green waters round one island today, Iwo Island
 * in Japan. How green is a judgement: as dark as other deep water, or nearly.
 */
export const IRON_SEA: UnitColour = {
  clean: [0.13, 0.215, 0.135],
  dark: [0.02, 0.042, 0.028],
  fresh: 1,
};

/** A Hycean world: white water clouds, to clear blue hydrogen over dark ocean. A judgement: none has been seen. */
export const HYCEAN_COLOURS: readonly Reflectance[] = [
  [0.78, 0.8, 0.81],
  [0.52, 0.6, 0.66],
  [0.23, 0.35, 0.47],
  [0.075, 0.155, 0.255],
];

/** A giant's clouds, from its highest, brightest zones to the deepest dark of its belts. */
export interface CloudColours {
  /** K, in balance with the starlight. */
  balance: number;
  tops: readonly [Reflectance, Reflectance, Reflectance, Reflectance, Reflectance];
}

/**
 * By temperature, after Sudarsky, Burrows & Pinto (2000), whose classes are ammonia clouds (to about
 * 150 K), water clouds (to 250), clear air, blue by its own scattering (350 to 800), air darkened by
 * sodium and potassium (900 to 1400), and clouds of silicate and iron (over 1400). Between them the
 * colours are mixed. Saturn's and Jupiter's are judged from their pictures; the other three were
 * never seen close, so only their hue and order are the paper's.
 */
export const GIANT_COLOURS: readonly CloudColours[] = [
  {
    // Colder than Saturn, methane is still scarce in a big one's air: pale, a little green.
    balance: 45,
    tops: [
      [0.68, 0.7, 0.62],
      [0.56, 0.6, 0.54],
      [0.45, 0.5, 0.46],
      [0.34, 0.39, 0.37],
      [0.22, 0.27, 0.27],
    ],
  },
  {
    // Saturn.
    balance: 81,
    tops: [
      [0.76, 0.68, 0.5],
      [0.66, 0.55, 0.36],
      [0.54, 0.42, 0.25],
      [0.4, 0.29, 0.17],
      [0.25, 0.18, 0.12],
    ],
  },
  {
    // Jupiter.
    balance: 110,
    tops: [
      [0.8, 0.75, 0.66],
      [0.67, 0.56, 0.43],
      [0.47, 0.32, 0.2],
      [0.29, 0.165, 0.095],
      [0.15, 0.115, 0.105],
    ],
  },
  {
    // Water clouds.
    balance: 190,
    tops: [
      [0.86, 0.87, 0.87],
      [0.76, 0.79, 0.81],
      [0.58, 0.64, 0.7],
      [0.38, 0.47, 0.57],
      [0.2, 0.29, 0.41],
    ],
  },
  {
    balance: 270,
    tops: [
      [0.74, 0.78, 0.82],
      [0.52, 0.6, 0.7],
      [0.3, 0.41, 0.56],
      [0.16, 0.26, 0.42],
      [0.085, 0.15, 0.3],
    ],
  },
  {
    // Clear.
    balance: 400,
    tops: [
      [0.22, 0.34, 0.54],
      [0.135, 0.235, 0.44],
      [0.08, 0.155, 0.34],
      [0.047, 0.1, 0.25],
      [0.028, 0.06, 0.17],
    ],
  },
  {
    balance: 750,
    tops: [
      [0.13, 0.19, 0.33],
      [0.085, 0.13, 0.26],
      [0.055, 0.085, 0.19],
      [0.036, 0.055, 0.13],
      [0.022, 0.034, 0.085],
    ],
  },
  {
    // Alkali metals.
    balance: 1050,
    tops: [
      [0.105, 0.08, 0.085],
      [0.068, 0.05, 0.058],
      [0.044, 0.033, 0.042],
      [0.029, 0.021, 0.03],
      [0.018, 0.013, 0.02],
    ],
  },
  {
    // Silicate clouds.
    balance: 1450,
    tops: [
      [0.52, 0.44, 0.36],
      [0.36, 0.27, 0.2],
      [0.22, 0.145, 0.1],
      [0.12, 0.075, 0.055],
      [0.06, 0.04, 0.036],
    ],
  },
];

/**
 * Methane over the clouds takes the red out of what they send back, where there is much of it and the air is
 * cold enough for high clear layers: Uranus's and Neptune's pale cyan to blue (Irwin et al. 2024 for how
 * alike and how pale the two really are).
 */
export const METHANE_COLOURS: CloudColours['tops'] = [
  [0.62, 0.76, 0.76],
  [0.43, 0.61, 0.66],
  [0.27, 0.44, 0.56],
  [0.155, 0.28, 0.45],
  [0.08, 0.155, 0.31],
];

/** What haze looks like, thin over the clouds to thick, by the same temperature. */
export const HAZE_COLOURS: readonly { balance: number; colour: Reflectance }[] = [
  // Ices of methane.
  { balance: 50, colour: [0.5, 0.66, 0.7] },
  // Tholins over ammonia, as on Saturn and Titan.
  { balance: 105, colour: [0.62, 0.56, 0.38] },
  // Over water clouds.
  { balance: 190, colour: [0.72, 0.69, 0.56] },
  // Soot and tar.
  { balance: 330, colour: [0.62, 0.5, 0.33] },
  { balance: 550, colour: [0.43, 0.27, 0.165] },
  // Salts and little else.
  { balance: 900, colour: [0.24, 0.21, 0.235] },
];

/** Jupiter's red spot at its deepest; storms elsewhere are as white or as dark as the clouds there. */
export const RED_STORM: Reflectance = [0.42, 0.15, 0.08];

/** Hot gas by its own light, as bright as clouds of these colours would be: a hot day's heart, then its edge. */
export const GLOW_COLOURS: readonly [Reflectance, Reflectance, Reflectance] = [
  [0.85, 0.5, 0.2],
  [0.62, 0.22, 0.06],
  [0.36, 0.11, 0.045],
];

/** Linear light, 0 to 1, as an sRGB byte. */
export function srgbByte(linear: number): number {
  const v = Math.max(0, Math.min(1, linear));
  return 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
}
