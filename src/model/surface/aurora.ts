/**
 * Who has aurorae, and where, how strong and of what colour they are (sprint 16d's step 9b): worked out from the saved
 * `BodySystem` alone, for generated worlds and the real planets by the same rules. `app/render/auroraMaterial.ts` draws them.
 *
 * A star's wind presses a magnetic field in until the two balance. The field lines that reach that far come down in a ring round
 * each magnetic pole, and electrons that follow them make the air shine there. So a strong field in a thin wind has a small ring, and
 * a weak one near its star a wide one.
 */

import { AU_KM, DEG, G, M_PER_KM, TWO_PI } from '../../foundation/math/units';
import { createRng, fork, next, normal, range } from '../../foundation/math/rng';
import {
  bodyDensity,
  getBody,
  type AtmosphereGas,
  type Body,
  type BodyId,
  type BodySystem,
  type StarInfo,
  type WorldFacts,
} from '../system/body';
import { luminanceAt } from './glow';
import { starOf } from './input';

/** A colour as it is shown on black, 0 to 1. */
export type AuroraColour = readonly [number, number, number];

/** One ring, round one magnetic pole. */
export interface AuroraOval {
  /** Where its field comes out of the ground, rad: latitude, and east longitude in the body's own frame. */
  latitude: number;
  longitude: number;
  /** Rad from there to the ring at midnight. */
  size: number;
}

export interface Aurora {
  ovals: readonly [north: AuroraOval, south: AuroraOval];
  /** The power that comes down on each square metre of it, over the Earth's (`EARTH_FLUX`). */
  strength: number;
  /** cd/m², its mean over the ring, looked at from straight above: what an eye sees of it, slow as that is to red and violet light. */
  luminance: number;
  /**
   * How much of it the wind drives, and not the planet's own spin, 0 to 1: a wind's ring is wider, brighter and nearer the
   * equator towards midnight; a spin's is narrow and even.
   */
  windy: number;
  /** Its lower edge, most of it, and its tops. */
  colours: { low: AuroraColour; body: AuroraColour; high: AuroraColour };
  /** The heights it shines between, over the body's radius. */
  base: number;
  top: number;
  /** For its folds: no two alike. */
  seed: number;
}

const EARTH = { radius: 6371, density: 5514, gravity: 9.82, dayHours: 23.93, mass: 5.972e24 };
const JUPITER_MASS = 1.898e27;
const JUPITER_RADIUS = 69_911;
/** Gauss at the magnetic equator (IGRF-13, 2020: Alken et al. 2021, Earth Planets Space 73, 49). */
const EARTH_FIELD = 0.298;
const JUPITER_FIELD = 4.17;
/** Years: the Sun's, and a system's whose ground tells nothing of its age. */
const SUN_AGE = 4.57e9;

// ---- The real planets ---------------------------------------------------------------------------

/** A planet's field as a dipole beside its centre. */
interface Dipole {
  /** Gauss at the equator, at the body's radius. */
  field: number;
  /** Rad off the spin axis, towards this east longitude, in the north. */
  tilt: number;
  towards: number;
  /** Its middle's place from the body's, over the radius: along the axis, and out from it towards a longitude. */
  offset: { up: number; out: number; towards: number };
}

/**
 * Measured. The Earth's: IGRF-13. Jupiter's: Connerney et al. 2018 (Geophys. Res. Lett. 45, 2590), and the offset of the older O6 model,
 * near enough. Saturn's: Cao et al. 2020 (Icarus 344, 113541), with no tilt to be found. Uranus's and Neptune's: the offset dipoles of
 * Ness et al. 1986 and 1989 (Science 233, 85; 246, 1473). Their longitudes, and which way each lies off the middle, are rough, and since Voyager have drifted by
 * more than a turn against the map's.
 */
const REAL_FIELDS: Readonly<Record<string, Dipole>> = {
  earth: {
    field: EARTH_FIELD,
    tilt: 9.4 * DEG,
    towards: -72.7 * DEG,
    offset: { up: 0.035, out: 0.085, towards: 140 * DEG },
  },
  jupiter: {
    field: JUPITER_FIELD,
    tilt: 10.3 * DEG,
    towards: 163.4 * DEG,
    offset: { up: 0, out: 0.12, towards: -149 * DEG },
  },
  saturn: { field: 0.211, tilt: 0, towards: 0, offset: { up: 0.047, out: 0, towards: 0 } },
  uranus: {
    field: 0.228,
    tilt: 58.6 * DEG,
    towards: 0,
    offset: { up: 0.3, out: 0.03, towards: 0 },
  },
  neptune: {
    field: 0.133,
    tilt: 46.8 * DEG,
    towards: -72 * DEG,
    offset: { up: -0.24, out: 0.49, towards: 70 * DEG },
  },
};

/** The real planets' air, as they store none: only what shines in it. */
const REAL_AIR: Readonly<
  Record<string, Pick<WorldFacts['atmosphere'], 'gases' | 'main' | 'oxygen'>>
> = {
  earth: { main: 'nitrogen', gases: { nitrogen: 0.78 }, oxygen: true },
};
const HYDROGEN_AIR = { main: 'hydrogen', gases: {}, oxygen: false } as const;

// ---- Who has one --------------------------------------------------------------------------------

/** A hydrogen envelope, with no ground known under it. */
const hasEnvelope = (world: WorldFacts): boolean =>
  world.surface === 'gaseous' || world.surface === 'hycean';

/**
 * kg/m² of air that stops the electrons of an aurora, of 1 to 10 keV (Fang et al. 2010, Geophys. Res. Lett. 37, L22106, has them stop
 * by some 1e-4 to 1e-3; their numbers from memory, not checked again): with less they strike the ground.
 */
const STOPPING_AIR = 1e-3;
const PA_PER_BAR = 1e5;

/**
 * Whether a world has a live magnetic field. The facts say it of worlds with ground only. A hydrogen envelope lies over a hot, stirring and
 * conducting inside, and the four real giants all have fields, so those worlds are taken to have one.
 */
export const hasField = (world: WorldFacts): boolean =>
  hasEnvelope(world) || world.traits.includes('magnetic-field');

function hasAir(body: Body, world: WorldFacts): boolean {
  const { main, pressure } = world.atmosphere;
  if (main === 'none') return false;
  return pressure === undefined || (pressure * PA_PER_BAR) / gravityOf(body) >= STOPPING_AIR;
}

const gravityOf = ({ mu, radius }: Body): number => (mu / radius ** 2) * M_PER_KM;
const spinOf = ({ rotation }: Body): number => Math.abs(rotation?.wRate ?? 0);
const EARTH_SPIN = TWO_PI / (EARTH.dayHours * 3600);
const JUPITER_SPIN = TWO_PI / (9.925 * 3600);

// ---- The field's strength -----------------------------------------------------------------------

/** The least a tangled field keeps of its dipole. The models give a tenth or less: a round figure. */
const TANGLED = 0.05;

/**
 * **The one place that says how strong a field is:** gauss at the magnetic equator, at the body's radius. The save keeps only whether there is a field; if
 * it ever keeps the strength, return that here, and all else follows.
 *
 * - *A world with ground:* a dynamo's dipole goes as its core's volume and the cube root of the heat that drives it, and not by spin (Olson &
 *   Christensen 2006, Earth Planet. Sci. Lett. 250, 561), unless it turns so slowly that the field tangles, past a local Rossby
 *   number of 0.12, the Earth's being about 0.09. The core's size is from the density (Zeng, Sasselov & Jacobsen 2016,
 *   Astrophys. J. 819, 127; its share of the radius is near the square root of that of the mass, Zeng & Jacobsen 2017, 837, 164), and its heat
 *   goes as the gravity, as the generator's own rule for who has a field does.
 * - *A gas giant:* by the heat it gives off (Christensen, Holzwarth & Reiners 2009, Nature 457, 167), with Reiners & Christensen's formula
 *   (2010, Astron. Astrophys. 522, A13) and a giant's cooling (Burrows & Liebert 1993, Rev. Mod. Phys. 65, 301), so
 *   that Jupiter comes out as it is. Saturn does too.
 * - *An ice giant, or any lesser envelope:* what Uranus and Neptune have, as no rule is agreed on.
 */
export function fieldStrength(system: BodySystem, id: BodyId): number {
  const body = getBody(system, id);
  const real = REAL_FIELDS[id];
  if (!body.world) return real?.field ?? 0;
  if (!hasField(body.world)) return 0;
  const mass = body.mu / G;
  if (hasEnvelope(body.world)) {
    const m = mass / JUPITER_MASS;
    const r = body.radius / JUPITER_RADIUS;
    const heat = m ** 2.64 * (systemAge(system) / SUN_AGE) ** -1.3;
    // The metal lies deeper in a light one, and the dipole fades on its way up.
    const depth = Math.max(0, 1 - 0.17 / m) ** 3 / (1 - 0.17) ** 3;
    return Math.max(JUPITER_FIELD * ((m * heat ** 2) / r ** 7) ** (1 / 6) * depth, ICE_FIELD);
  }
  const radius = body.radius / EARTH.radius;
  const gravity = gravityOf(body) / EARTH.gravity;
  const iron = clamp((1.07 - radius / (mass / EARTH.mass) ** (1 / 3.7)) / 0.21, 0.05, 0.8);
  const core = Math.sqrt(iron / (0.07 / 0.21));
  const dense = bodyDensity(body) / EARTH.density;
  const stirring = gravity ** 2 / dense;
  const across = core * radius;
  const rossby =
    0.09 *
    Math.sqrt(stirring) *
    (Math.max(spinOf(body), 1e-9) / EARTH_SPIN) ** (-7 / 6) *
    across ** (-1 / 3);
  const dipole = clamp((0.12 / rossby) ** 2, TANGLED, 1);
  return EARTH_FIELD * core ** 3 * Math.sqrt(dense) * Math.cbrt(stirring * across) * dipole;
}
/** Between Uranus's and Neptune's. */
const ICE_FIELD = 0.18;

const clamp = (x: number, a: number, b: number): number => Math.min(Math.max(x, a), b);

// ---- The wind -----------------------------------------------------------------------------------

/**
 * Years: about how old a system is. The bodies don't say, but ground that was never renewed is as old as its world, so the
 * oldest ground in the system comes near. The Sun's age where no ground tells.
 */
export function systemAge(system: BodySystem): number {
  let oldest = 0;
  for (const { world } of Object.values(system.bodies))
    if (world?.cratering) oldest = Math.max(oldest, world.surfaceAge);
  return oldest > 1e8 ? oldest : SUN_AGE;
}

/**
 * The pressure of a star's wind at a distance (AU), over that of the Sun's on the Earth, about 2 nPa.
 *
 * A star loses mass as R² Ω^1.33 / M^3.36 (Johnstone et al. 2015, Astron. Astrophys. 577, A28), and slows with age as t^−0.566 (Mamajek & Hillenbrand
 * 2008, Astrophys. J. 687, 1264), the small ones the slowest: about as their mass, from the Sun's 25 days to the hundred of old red dwarfs. All
 * their winds are taken to be as fast as the Sun's. A red giant's is thick and slow: Reimers's law (1975), at a twentieth of the speed.
 */
export function windPressure(star: StarInfo, age: number, au: number): number {
  const radius = Math.sqrt(star.luminosity) / (star.temperature / 5772) ** 2;
  const mass = star.phase ? 1 : Math.max(star.luminosity, 1e-4) ** 0.25;
  // The youngest turn no faster than this: their winds stop growing with it.
  const spin = Math.min(mass * (age / SUN_AGE) ** -0.566, 15);
  const quiet = (radius ** 2 * spin ** 1.33) / mass ** 3.36;
  const giant = star.phase === 'red-giant' ? (20 * star.luminosity * radius) / mass / 20 : 0;
  return (quiet + giant) / au ** 2;
}

/** Where a body stands from its star, AU: a moon at its planet's distance. */
export function distanceOf(system: BodySystem, body: Body): number {
  let at = body;
  for (;;) {
    const parent = at.parentId === null ? null : getBody(system, at.parentId);
    if (!parent) return 1;
    if (parent.class === 'star') return Math.max((at.orbit?.a ?? AU_KM) / AU_KM, 1e-3);
    at = parent;
  }
}

/**
 * How far off the wind is held, over the body's radius, under a field and a pressure over the Earth's: where the two balance (Chapman & Ferraro). The
 * Earth's stands at 10.
 */
export const standoff = (field: number, pressure: number): number =>
  Math.max(10 * ((field / EARTH_FIELD) ** 2 / pressure) ** (1 / 6), 1.5);

/** Rad: the widest ring drawn, for a field pressed almost to the ground. */
const WIDEST = 55 * DEG;
/** The ring's field lines go this much of the way out that the field holds: so the Earth's comes down 67° from its magnetic equator. */
const RING_REACH = 0.655;

/**
 * Rad from the magnetic pole to the ring: a dipole's line that goes out to L radii comes down where sin²θ = 1 / L (so sized by the
 * standoff in Vidotto et al. 2013, Astron. Astrophys. 557, A67). `far` is how far the pole lies from the dipole's own middle, for one off the
 * centre: the weak side's ring is the wider.
 */
export function ovalSize(stands: number, far = 1): number {
  const out = RING_REACH * stands;
  return Math.min(Math.asin(Math.min(far ** 1.5 / Math.sqrt(out), 1)), WIDEST);
}

/**
 * How strongly a giant's own spin drives its ring, over what the wind does at the Earth: by Jupiter, whose ring Galileo's camera saw from straight above at 80 to 300
 * kilorayleighs of visible light (Vasavada et al. 1999, J. Geophys. Res. 104, 27133), which takes some 100 mW/m² at hydrogen's `LIGHT_YIELD`. Its 130 and Saturn's 5 kilorayleighs
 * come out of this one number.
 */
const SPIN_POWER = 3.4;

// ---- Brightness ---------------------------------------------------------------------------------

/** cd/m² of a thousand rayleighs at a wavelength (nm), for an eye that takes this share of it: 1 R is 10¹⁰ / 4π photons a second to the square metre and steradian. */
export const candelas = (kilorayleighs: number, nm: number, eye: number): number =>
  ((kilorayleighs * 1e13) / (4 * Math.PI)) * (1.98645e-16 / nm) * 683 * eye;
/** …of oxygen's green line, which lies where an eye sees best. */
export const greenLight = (kilorayleighs: number): number => candelas(kilorayleighs, 557.7, 0.9966);
/**
 * mW/m² that electrons bring down over the Earth's ring, in the mean of all weather: 17.4 GW a hemisphere (Newell, Sotirelis & Wing 2009, J. Geophys. Res. 114, A09207: 12.6
 * diffuse, 3.3 and 1.5 in arcs), over a ring 23° in radius and some 6° wide, 1.0 × 10¹³ m². So a mean of about 2.5 kilorayleighs, between classes I (1) and II (10)
 * of the scale observers use; a III (100) comes in storms and a IV (1000) hardly ever.
 */
export const EARTH_FLUX = 1.7;
/** Kilorayleighs of the green line to the mW/m²: 1.73 ± 0.51 and 1.23 ± 0.44 on two nights (Steele & McEwen's comparison of the ground's and HILAT's measurements). */
const GREEN_YIELD = 1.5;

// ---- Colour -------------------------------------------------------------------------------------

type Light = Aurora['colours'];

/**
 * What each gas shines with under electrons, as an eye sees it on black.
 *
 * - *Nitrogen:* the blue-violet of N₂⁺ (391 and 428 nm), and at the lower edge the crimson of N₂'s first positive bands (Vallance Jones 1974,
 *   "Aurora").
 * - *Oxygen:* atoms' green (557.7 nm), and above it, where nothing knocks them first, their slow red (630 nm).
 * - *Carbon dioxide:* the same green from the oxygen it breaks into, seen on Mars (Knutsen et al. 2025, Sci. Adv. 11, eads1563), under the violet of CO₂⁺; hardly any
 *   red, which the gas puts out.
 * - *Hydrogen:* its Balmer lines (656 and 486 nm): pink below and purple above on Saturn (Dyudina et al. 2016, Icarus 263, 32).
 * - *Water:* hydrogen's red and oxygen's. *Methane:* CH's blue-violet (431 nm) and hydrogen's red. *Rock vapour:* sodium's yellow (589 nm), as
 *   on Io.
 */
const LIGHTS: Readonly<Record<Exclude<AtmosphereGas, 'none'> | 'oxygen', Light>> = {
  nitrogen: { low: [0.95, 0.25, 0.5], body: [0.32, 0.36, 1], high: [0.42, 0.2, 0.95] },
  oxygen: { low: [0.55, 1, 0.45], body: [0.16, 1, 0.4], high: [1, 0.12, 0.18] },
  'carbon-dioxide': { low: [0.5, 0.85, 0.8], body: [0.2, 0.9, 0.62], high: [0.5, 0.32, 1] },
  hydrogen: { low: [1, 0.5, 0.58], body: [1, 0.36, 0.52], high: [0.6, 0.24, 0.95] },
  water: { low: [1, 0.6, 0.55], body: [1, 0.32, 0.32], high: [1, 0.12, 0.2] },
  methane: { low: [0.55, 0.5, 1], body: [0.45, 0.42, 1], high: [0.95, 0.25, 0.45] },
  'rock-vapour': { low: [1, 0.8, 0.35], body: [1, 0.62, 0.18], high: [1, 0.36, 0.1] },
};
/**
 * cd/m² that each gas gives an eye for every mW/m² of electrons. Oxygen's is measured, and nitrogen's and hydrogen's are worked out from measurements; the rest are
 * judgements beside those.
 *
 * - *Nitrogen:* its red bands give some 900 to 2,400 kilorayleighs where the green line gives 100 (Gattinger & Vallance Jones 1974; Shemansky 1968), mostly past 700 nm: about a
 *   tenth of them where an eye sees a fourteenth part as well as green; its violet (0.2 kilorayleighs to the mW/m², Rees & Luckey 1974) adds next to nothing.
 * - *Hydrogen:* Jupiter's, see `SPIN_POWER`: 1.5 kilorayleighs of all visible light to the mW/m², of which about half is its red line, a quarter the blue one and the rest spread evenly.
 * - *Carbon dioxide:* the green line, seen on Mars in 2024 at 0.1 kilorayleighs, but for unknown power: half the Earth's yield.
 * - *Water, methane:* hydrogen's lines and violet. *Rock vapour:* sodium's yellow line, as good to an eye as the green.
 */
const LIGHT_YIELD: Readonly<Record<keyof typeof LIGHTS, number>> = {
  nitrogen: 0.08 * greenLight(GREEN_YIELD),
  oxygen: greenLight(GREEN_YIELD),
  'carbon-dioxide': 0.5 * greenLight(GREEN_YIELD),
  hydrogen: candelas(0.75, 656.3, 0.073) + candelas(0.37, 486.1, 0.185) + candelas(0.37, 600, 0.19),
  water: 0.1 * greenLight(GREEN_YIELD),
  methane: 0.05 * greenLight(GREEN_YIELD),
  'rock-vapour': greenLight(GREEN_YIELD),
};

/** The weight of living worlds' oxygen beside all their other gas: a fifth of the Earth's air, and most of its light. */
const OXYGEN_WEIGHT = 5;

/** The colours of a mixture: each gas by its share, and the brightest part made whole; and the cd/m² it gives for a mW/m². */
export function auroraColours({
  main,
  gases,
  oxygen,
}: Pick<WorldFacts['atmosphere'], 'gases' | 'main' | 'oxygen'>): Light & { perFlux: number } {
  const parts: [Light, number, number][] = Object.entries(gases).map(([gas, bar]) => [
    LIGHTS[gas as keyof typeof LIGHTS],
    bar,
    LIGHT_YIELD[gas as keyof typeof LIGHTS],
  ]);
  if (parts.length === 0 && main !== 'none') parts.push([LIGHTS[main], 1, LIGHT_YIELD[main]]);
  const total = parts.reduce((sum, [, w]) => sum + w, 0);
  if (oxygen) parts.push([LIGHTS.oxygen, OXYGEN_WEIGHT * total, LIGHT_YIELD.oxygen]);
  const all = parts.reduce((sum, [, w]) => sum + w, 0);
  const perFlux = parts.reduce((sum, [, w, v]) => sum + w * v, 0) / Math.max(all, 1e-9);
  const mix = (at: keyof Light): AuroraColour => {
    const c = [0, 1, 2].map((k) => parts.reduce((sum, [l, w]) => sum + w * l[at][k]!, 0));
    const most = Math.max(...c, 1e-9);
    return [c[0]! / most, c[1]! / most, c[2]! / most];
  };
  return { low: mix('low'), body: mix('body'), high: mix('high'), perFlux };
}

// ---- Where --------------------------------------------------------------------------------------

/**
 * A generated world's dipole, by its seed. Rocky dynamos and gas giants lie near their spin axes (the Earth's 9°, Jupiter's 10°, Saturn's none), a tenth of the
 * radius or less off the middle; ice giants' and tangled ones at any slant, and further off (Uranus's 59°, Neptune's 47°).
 */
function dipoleOf(world: WorldFacts, wild: boolean): Omit<Dipole, 'field'> {
  const rng = fork(createRng(world.seed), 'magnetic-poles');
  const tilt = wild ? range(rng, 20, 65) : Math.min(Math.abs(normal(rng, 0, 9)), 30);
  const towards = range(rng, -Math.PI, Math.PI);
  const off = next(rng) * (wild ? 0.4 : 0.1);
  const up = range(rng, -1, 1);
  return {
    tilt: tilt * DEG,
    towards,
    offset: {
      up: off * up,
      out: off * Math.sqrt(1 - up * up),
      towards: range(rng, -Math.PI, Math.PI),
    },
  };
}

type V = [number, number, number];
/** East-pointing, north last: x to longitude 0, y to 90° east. */
const place = (r: number, longitude: number, z: number): V => [
  r * Math.cos(longitude),
  r * Math.sin(longitude),
  z,
];

/** A magnetic pole: rad, and how far it is from the dipole's own middle, in radii. */
interface Pole {
  latitude: number;
  longitude: number;
  far: number;
}

/** Where the axis of a dipole meets the sphere, north then south, and how far from its middle. */
export function polesOf({ tilt, towards, offset }: Omit<Dipole, 'field'>): [Pole, Pole] {
  const axis = place(Math.sin(tilt), towards, Math.cos(tilt));
  const from = place(offset.out, offset.towards, offset.up);
  const along = axis.reduce((sum, a, k) => sum + a * from[k]!, 0);
  const off = from.reduce((sum, a) => sum + a * a, 0);
  const reach = Math.sqrt(along * along + 1 - off);
  const pole = (sign: 1 | -1): Pole => {
    const far = reach - sign * along;
    const [x, y, z] = from.map((c, k) => c + sign * far * axis[k]!) as V;
    return { latitude: Math.asin(clamp(z, -1, 1)), longitude: Math.atan2(y, x), far };
  };
  return [pole(1), pole(-1)];
}

/** Grams a mole, for how high the air stands. */
export const WEIGHTS: Readonly<Record<AtmosphereGas, number>> = {
  'carbon-dioxide': 44,
  nitrogen: 28,
  methane: 16,
  water: 18,
  hydrogen: 2.3,
  'rock-vapour': 30,
  none: 29,
};
/** km, of the Earth's lower edge. */
const EARTH_BASE = 100;
/** Pa: about where the electrons stop, for that. */
const STOPS_AT = 0.03;
/** The tops stand this many times as high as the lower edge: the Earth's near 300 km. */
const TOPS = 3;

/** Over the radius: high enough to be clear of the clouds' shells, and no higher than still reads as air. */
const BASE_LIMITS = [0.012, 0.03] as const;
/** The least a curtain stands, for giants, whose own are too thin to be seen: a shell's least height (S8b-20) and a little. */
const LEAST_TALL = 0.02;

/** The heights it shines between: some fifteen scale heights up, where the air is thin enough. */
function heights(body: Body, world: WorldFacts | undefined): Pick<Aurora, 'base' | 'top'> {
  const { main, pressure = 1 } = world?.atmosphere ?? { main: 'hydrogen' as const, pressure: 1 };
  let km = EARTH_BASE;
  if (body.id !== 'earth') {
    const scale = (8.314 * (world?.temperature ?? 150)) / (WEIGHTS[main] * gravityOf(body));
    km = 0.8 * scale * Math.log(Math.max((pressure * PA_PER_BAR) / STOPS_AT, Math.E));
  }
  const base = clamp(km / body.radius, ...BASE_LIMITS);
  return { base: 1 + base, top: 1 + base + clamp((TOPS - 1) * base, LEAST_TALL, 0.06) };
}

/**
 * A body's aurora, or null: it needs a live magnetic field and air. Deterministic: all chance is from `world.seed`. The real Ganymede's and Mercury's are left out, as the
 * game gives them no air.
 */
export function auroraOf(system: BodySystem, id: BodyId): Aurora | null {
  const body = getBody(system, id);
  const { world } = body;
  if (
    body.class === 'star' ||
    (world ? !hasField(world) || !hasAir(body, world) : !REAL_FIELDS[id])
  )
    return null;
  const field = fieldStrength(system, id);
  const star = starOf(system, body).star ?? { type: 'G', luminosity: 1, temperature: 5772 };
  const pressure = windPressure(star, systemAge(system), distanceOf(system, body));
  const envelope = world ? hasEnvelope(world) : id !== 'earth';
  // A slow or an icy dynamo's field lies any way.
  const wild =
    !!world && (envelope ? body.mu / G < 0.17 * JUPITER_MASS : spinOf(body) < EARTH_SPIN / SLOW);
  const stands = standoff(field, pressure);
  const [north, south] = polesOf(world ? dipoleOf(world, wild) : REAL_FIELDS[id]!);
  const oval = ({ latitude, longitude, far }: Pole): AuroraOval => ({
    latitude,
    longitude,
    size: ovalSize(stands, far),
  });
  // The power goes as the field and the root of the wind's pressure, by the standoff's area over the ring's.
  const wind = Math.sqrt(pressure);
  const spin = envelope
    ? (SPIN_POWER * spinOf(body) * body.radius) / (JUPITER_SPIN * JUPITER_RADIUS)
    : 0;
  const { perFlux, ...colours } = auroraColours(world?.atmosphere ?? REAL_AIR[id] ?? HYDROGEN_AIR);
  const strength = (field / EARTH_FIELD) * (wind + spin);
  return {
    ovals: [oval(north), oval(south)],
    strength,
    luminance: strength * EARTH_FLUX * perFlux,
    windy: wind / (wind + spin),
    colours,
    ...heights(body, world),
    seed: world?.seed ?? 1,
  };
}
/** Days of the Earth's: turning slower than this, a rocky world's field is tangled. */
const SLOW = 3;

/** Lux of the Sun's light on ground square to it, over the Earth's air (its illuminance constant, near 133,000). */
export const SUNLIGHT = 133_000;
const SUN_KELVIN = 5772;

/** Lux of its star's light on ground square to it, over a world's air: by the star's power, its distance, and how much of the light an eye sees, less of a cool star's. */
export function daylight(system: BodySystem, id: BodyId): number {
  const body = getBody(system, id);
  const { luminosity, temperature } = starOf(system, body).star ?? {
    luminosity: 1,
    temperature: SUN_KELVIN,
  };
  const seen = (kelvin: number) => luminanceAt(kelvin) / kelvin ** 4;
  return (
    ((SUNLIGHT * luminosity) / distanceOf(system, body) ** 2) *
    (seen(temperature) / seen(SUN_KELVIN))
  );
}
