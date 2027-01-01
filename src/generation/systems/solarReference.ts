/**
 * The real Solar System, hand-classified in the generator's terms, for the detailed statistics'
 * Solar System column (`detailStats.ts`, `planning/notes/stats-16c.md`). The real system's bodies
 * carry no `WorldFacts`, so each planet and each moon above the major-body mass (10¹⁹ kg) is
 * judged here as the generator would describe it today, by the definitions of `WORLD_TRAITS`,
 * `SurfaceType` and `traits.ts`.
 *
 * Rules of classification:
 * - **Confirmed facts only.** Probable oceans (Callisto, Dione, Mimas, the four large Uranian
 *   moons, Triton) and probable volcanism (Venus) are left out and noted where they apply, as in
 *   `planning/notes/look-16c.md`.
 * - **Only traits the generator makes.** Those of sprint 16c's branching events (step 12) that are
 *   well attested: magnetic fields (Mercury, Earth, Ganymede) and dead ones (Mars, the Moon), Earth's
 *   snowballs, Mars's and the Moon's two faces, Mars's wandering tilt and wet past, water from the
 *   oceans of Enceladus and Europa. Left out as unproven: a Mercury stripped of its mantle, a Venus
 *   overturned or once wet, with a field once, and Europa's plumes.
 * - **The generator's words, not the planetary scientist's:** `volcanic` is rock volcanism (the
 *   plumes of Enceladus and Triton's geysers are not); `icy` is ice renewed within `OLD_ICE_AGE`
 *   (1 Gyr), `cratered-ice` older; air under `AIR_TOP` (1 µbar) is none, so Io's SO₂ and the
 *   Galilean moons' oxygen and CO₂ exospheres don't count, while Triton's 14 µbar of nitrogen does.
 * - **Layering** of moons without gravity data (Tethys, Iapetus, Miranda, the Uranian four) is a
 *   best guess from density and models, marked "guess".
 *
 * Sources, briefly: masses and radii from JPL's planetary and satellite physical parameters (as
 * `generation/scenarios/data/physical.ts`); oceans from Kivelson et al. 2000 (Europa), Saur et al.
 * 2015 (Ganymede), Iess et al. 2012 (Titan), Thomas et al. 2016 (Enceladus); interiors from
 * Anderson et al. 2001 (Callisto, partly separated), Iess et al. 2007 (Rhea), 2012 (Titan) and 2014
 * (Enceladus), Beuthe et al. 2016 (Dione); coatings from the look note's step 8 and Cartwright et
 * al. 2018 (the Uranian moons' reddened leading sides); surface ages from Zahnle et al. 2003,
 * Neish & Lorenz 2012 (Titan) and Schenk & Zahnle 2007 (Triton). Moon counts at 5 km of radius or
 * more, the generator's smallest captured moon (`CAPTURED_RADIUS`), from JPL's satellite list
 * (the irregular moons' radii rest on assumed albedos, so the captured counts are approximate).
 */

import type { RawMaterialId } from '../../foundation/content/materials';
import type { LifeState } from '../../model/system/body';
import type { MoonRecord, PlanetRecord, SystemRecord } from './detailStats';
import type { MaterialGrade } from './stats';

export interface SolarPlanet extends Omit<PlanetRecord, 'steppedMoons'> {
  name: string;
  /** Life on its surface today, where there is any: Earth's, and its own (step 14c of sprint 16c). */
  life?: LifeState;
}

export interface SolarMoon extends MoonRecord {
  name: string;
  planet: string;
  /** kg. */
  mass: number;
}

const airless = { air: 'none', mainGas: 'none', ocean: 'none', volcanic: false } as const;
const giant = {
  surface: 'gaseous',
  traits: [],
  ongoing: [],
  air: 'envelope',
  mainGas: 'hydrogen',
  ocean: 'none',
  volcanic: false,
} as const;

export const SOLAR_PLANETS: readonly SolarPlanet[] = [
  // Polar ice isn't part of a profile. e 0.21 < `SEASONS_E`.
  {
    name: 'Mercury',
    kind: 'rocky',
    surface: 'cratered',
    traits: ['magnetic-field'],
    ongoing: [],
    ...airless,
    moons: { disk: 0, impact: 0, capture: 0 },
  },
  // 92 bar of CO2, dry: desert. Probably volcanic today (Herrick & Hensley 2023), not counted.
  {
    name: 'Venus',
    kind: 'rocky',
    surface: 'desert',
    traits: [],
    ongoing: [],
    air: 'thick',
    mainGas: 'carbon-dioxide',
    ocean: 'none',
    volcanic: false,
    moons: { disk: 0, impact: 0, capture: 0 },
  },
  {
    name: 'Earth',
    kind: 'rocky',
    surface: 'continental',
    life: 'sentient',
    traits: ['snowball-past', 'magnetic-field'],
    ongoing: [],
    air: 'thick',
    mainGas: 'nitrogen',
    ocean: 'surface',
    volcanic: true,
    moons: { disk: 0, impact: 1, capture: 0 },
  },
  // 6 mbar of CO2 is over `DESERT_AIR` (1 mbar). Phobos and Deimos as impact debris (Canup &
  // Salmon 2018; capture is the older view).
  {
    name: 'Mars',
    kind: 'rocky',
    surface: 'desert',
    traits: ['two-faced', 'chaotic-tilt', 'dead-field', 'once-wet'],
    ongoing: [],
    air: 'thin',
    mainGas: 'carbon-dioxide',
    ocean: 'none',
    volcanic: false,
    moons: { disk: 0, impact: 2, capture: 0 },
  },
  // Disk: Metis, Adrastea, Amalthea, Thebe and the four Galileans; captured: Himalia, Elara,
  // Pasiphae, Carme, Sinope, Lysithea, Ananke, Leda (97 moons known in all).
  { name: 'Jupiter', kind: 'gas-giant', ...giant, moons: { disk: 8, impact: 0, capture: 8 } },
  // Disk: Pan, Atlas, Prometheus, Pandora, Epimetheus, Janus, Mimas, Enceladus, Tethys, Telesto,
  // Calypso, Dione, Helene, Rhea, Titan, Hyperion, Iapetus; captured: Phoebe, Siarnaq, Paaliaq,
  // Albiorix, Kiviuq, Ijiraq, Tarvos, Ymir, Erriapus (274 known).
  { name: 'Saturn', kind: 'gas-giant', ...giant, moons: { disk: 17, impact: 0, capture: 9 } },
  // Disk: the thirteen inner moons from Cordelia to Mab, and the five large ones; captured:
  // Francisco, Caliban, Stephano, Trinculo, Sycorax, Margaret, Prospero, Setebos, Ferdinand.
  { name: 'Uranus', kind: 'ice-giant', ...giant, moons: { disk: 18, impact: 0, capture: 9 } },
  // Disk: Naiad, Thalassa, Despina, Galatea, Larissa, Hippocamp, Proteus; captured: Triton,
  // Nereid, Halimede, Sao, Laomedeia, Psamathe, Neso, S/2002 N5, S/2021 N1.
  { name: 'Neptune', kind: 'ice-giant', ...giant, moons: { disk: 7, impact: 0, capture: 9 } },
];

/** What a real surface is made from, in sprint 16d's terms (S16d-11 to S16d-15), where well measured. */
export interface SolarSurface {
  /** As `WorldFacts.water`. */
  water?: { depth: number; cover: number };
  /** Its largest basin: name, km across, whether lava fills it. */
  basin?: { name: string; diameter: number; flooded: boolean };
  /** As `Cratering.lavaCover`. */
  lavaCover?: number;
}

/**
 * The real worlds' surfaces, by name: only what is measured and little disputed, so no basins' ages,
 * no Martian sea (its extent is argued over, from none to a third of the planet), and nothing of
 * worlds not listed. Earth's seas: Charette & Smith 2010, Oceanography 23(2), 112 (1.332 × 10⁹ km³ over 71%
 * of it, 2.6 km spread over the whole globe). Mercury: Caloris (Murchie et al. 2008, Science 321, 73),
 * smooth plains over 27% (Denevi et al. 2013, J. Geophys. Res. Planets 118, 891). The Moon: South
 * Pole-Aitken (Garrick-Bethell & Zuber 2009, Icarus 204, 399), maria over 17% (Head & Wilson 1992).
 * Mars: Hellas (Smith et al. 1999, Science 284, 1495).
 */
export const SOLAR_SURFACES: Readonly<Record<string, SolarSurface>> = {
  Mercury: { basin: { name: 'Caloris', diameter: 1550, flooded: true }, lavaCover: 0.27 },
  Earth: { water: { depth: 2.6, cover: 0.71 } },
  Moon: { basin: { name: 'South Pole-Aitken', diameter: 2400, flooded: false }, lavaCover: 0.17 },
  Mars: { basin: { name: 'Hellas', diameter: 2300, flooded: false } },
};

/** The twenty moons of planets above 10¹⁹ kg, outward by planet. */
export const SOLAR_MOONS: readonly SolarMoon[] = [
  {
    name: 'Moon',
    planet: 'Earth',
    origin: 'impact',
    radius: 1737.4,
    mass: 7.346e22,
    surface: 'cratered',
    traits: ['two-faced', 'dead-field'],
    ongoing: [],
    ...airless,
  },
  // The innermost of the Laplace chain. Its SO2 (about 1 nbar) is under `AIR_TOP`.
  {
    name: 'Io',
    planet: 'Jupiter',
    origin: 'disk',
    radius: 1821.5,
    mass: 8.932e22,
    surface: 'volcanic',
    traits: ['resonant', 'tidally-heated'],
    ongoing: [],
    air: 'none',
    mainGas: 'none',
    ocean: 'none',
    volcanic: true,
  },
  // Surface about 60 Myr old; trailing side darkened and stained by Io's sulfur.
  {
    name: 'Europa',
    planet: 'Jupiter',
    origin: 'disk',
    radius: 1560.8,
    mass: 4.8e22,
    surface: 'icy',
    traits: [
      'resonant',
      'tidally-heated',
      'layered',
      'dark-trailing',
      'sulfur-stained',
      'cryovolcanic',
    ],
    ongoing: [],
    air: 'none',
    mainGas: 'none',
    ocean: 'under-ice',
    volcanic: false,
  },
  // Grooved terrain about 2 Gyr old: old ice. Tides today are small.
  {
    name: 'Ganymede',
    planet: 'Jupiter',
    origin: 'disk',
    radius: 2631.2,
    mass: 1.4819e23,
    surface: 'cratered-ice',
    traits: ['resonant', 'layered', 'dark-trailing', 'magnetic-field'],
    ongoing: [],
    air: 'none',
    mainGas: 'none',
    ocean: 'under-ice',
    volcanic: false,
  },
  // Partly separated by Galileo's gravity (Anderson et al. 2001), but counted unlayered, as the
  // look note's Callistos; a probable ocean (Khurana et al. 1998; Zimmer et al. 2000) not counted.
  {
    name: 'Callisto',
    planet: 'Jupiter',
    origin: 'disk',
    radius: 2410.3,
    mass: 1.0759e23,
    surface: 'cratered-ice',
    traits: ['unlayered', 'dark-leading'],
    ongoing: [],
    ...airless,
  },
  // 2 : 1 with Tethys. A probable ocean (Lainey et al. 2024) not counted. Its leading side's
  // dark lens is from electrons, and the E ring frosts it: no coating counted.
  {
    name: 'Mimas',
    planet: 'Saturn',
    origin: 'disk',
    radius: 198.2,
    mass: 3.75e19,
    surface: 'cratered-ice',
    traits: ['resonant', 'layered'],
    ongoing: [],
    ...airless,
  },
  // 2 : 1 with Dione; its south pole renewed today. The plumes aren't rock volcanism.
  {
    name: 'Enceladus',
    planet: 'Saturn',
    origin: 'disk',
    radius: 252.1,
    mass: 1.08e20,
    surface: 'icy',
    traits: ['resonant', 'tidally-heated', 'layered', 'cryovolcanic'],
    ongoing: ['plumes'],
    air: 'none',
    mainGas: 'none',
    ocean: 'under-ice',
    volcanic: false,
  },
  // Nearly pure ice: unlayered (guess).
  {
    name: 'Tethys',
    planet: 'Saturn',
    origin: 'disk',
    radius: 531.1,
    mass: 6.175e20,
    surface: 'cratered-ice',
    traits: ['resonant', 'unlayered', 'dark-trailing'],
    ongoing: [],
    ...airless,
  },
  // A probable ocean (Beuthe et al. 2016) not counted.
  {
    name: 'Dione',
    planet: 'Saturn',
    origin: 'disk',
    radius: 561.4,
    mass: 1.0955e21,
    surface: 'cratered-ice',
    traits: ['resonant', 'layered', 'dark-trailing'],
    ongoing: [],
    ...airless,
  },
  // Not fully separated (Iess et al. 2007).
  {
    name: 'Rhea',
    planet: 'Saturn',
    origin: 'disk',
    radius: 763.5,
    mass: 2.307e21,
    surface: 'cratered-ice',
    traits: ['partly-layered', 'dark-trailing'],
    ongoing: [],
    ...airless,
  },
  // 1.5 bar of nitrogen, a surface 0.2 to 1 Gyr old, partly separated (moment of inertia 0.34).
  // Its methane must be resupplied (destroyed in about 30 Myr), so outgassing counts as on. In a
  // 4 : 3 resonance with Hyperion, which is under 10¹⁹ kg, so not `resonant`.
  {
    name: 'Titan',
    planet: 'Saturn',
    origin: 'disk',
    radius: 2574.8,
    mass: 1.3452e23,
    surface: 'icy',
    traits: ['partly-layered', 'hazy'],
    ongoing: ['methane-outgassing'],
    air: 'thick',
    mainGas: 'nitrogen',
    ocean: 'under-ice',
    volcanic: false,
  },
  // Dark leading side from Phoebe's ring, a captured moon farther out: the generator's mechanism.
  // Its fossil bulge suggests it froze early: unlayered (guess).
  {
    name: 'Iapetus',
    planet: 'Saturn',
    origin: 'disk',
    radius: 734.3,
    mass: 1.8056e21,
    surface: 'cratered-ice',
    traits: ['unlayered', 'dark-leading'],
    ongoing: [],
    ...airless,
  },
  // The Uranian moons orbit in Uranus's equator, tilted 98°: extreme seasons, which the generator
  // can't give a moon (it takes a large moon's tilt as 0). Coronae and Ariel's plains may be under
  // 1 Gyr old (Zahnle et al. 2003, wide errors): counted old. Layering guessed from models.
  {
    name: 'Miranda',
    planet: 'Uranus',
    origin: 'disk',
    radius: 235.8,
    mass: 6.4e19,
    surface: 'cratered-ice',
    traits: ['unlayered', 'extreme-seasons'],
    ongoing: [],
    ...airless,
  },
  // Ariel to Oberon: probable oceans (Castillo-Rogez et al. 2023) not counted.
  {
    name: 'Ariel',
    planet: 'Uranus',
    origin: 'disk',
    radius: 578.9,
    mass: 1.25e21,
    surface: 'cratered-ice',
    traits: ['layered', 'extreme-seasons'],
    ongoing: [],
    ...airless,
  },
  {
    name: 'Umbriel',
    planet: 'Uranus',
    origin: 'disk',
    radius: 584.7,
    mass: 1.27e21,
    surface: 'cratered-ice',
    traits: ['layered', 'extreme-seasons'],
    ongoing: [],
    ...airless,
  },
  // Leading sides reddened by dust from the irregular moons (Cartwright et al. 2018).
  {
    name: 'Titania',
    planet: 'Uranus',
    origin: 'disk',
    radius: 788.9,
    mass: 3.4e21,
    surface: 'cratered-ice',
    traits: ['layered', 'dark-leading', 'extreme-seasons'],
    ongoing: [],
    ...airless,
  },
  {
    name: 'Oberon',
    planet: 'Uranus',
    origin: 'disk',
    radius: 761.4,
    mass: 3.08e21,
    surface: 'cratered-ice',
    traits: ['layered', 'dark-leading', 'extreme-seasons'],
    ongoing: [],
    ...airless,
  },
  // Re-accreted after Triton's capture, counted as a disk moon. Dark ice and rock, counted icy.
  {
    name: 'Proteus',
    planet: 'Neptune',
    origin: 'disk',
    radius: 210,
    mass: 4.4e19,
    surface: 'cratered-ice',
    traits: ['unlayered'],
    ongoing: [],
    ...airless,
  },
  // 14 µbar of nitrogen; a surface tens of Myr old; its subsolar latitude reaches 50°. A probable
  // ocean (Hussmann et al. 2006) not counted; its geysers aren't rock volcanism.
  {
    name: 'Triton',
    planet: 'Neptune',
    origin: 'capture',
    radius: 1352.6,
    mass: 2.139e22,
    surface: 'icy',
    traits: ['layered', 'extreme-seasons'],
    ongoing: [],
    air: 'thin',
    mainGas: 'nitrogen',
    ocean: 'none',
    volcanic: false,
  },
  {
    name: 'Nereid',
    planet: 'Neptune',
    origin: 'capture',
    radius: 170,
    mass: 3.1e19,
    surface: 'cratered-ice',
    traits: ['unlayered'],
    ongoing: [],
    ...airless,
  },
];

/**
 * Each material's best grade on the planets and moons, and with the asteroids, comets and dwarf
 * planets, judged by the deposit rules (`planning/notes/deposit-rules.md`, its table and "A test
 * against the solar system"), not measured: the sprint 16 analogue tests give shares of runs for a
 * few bodies, not deposits. Ungraded materials are 'bulk' at best.
 */
export const SOLAR_MATERIALS: Readonly<
  Record<RawMaterialId, { planetsAndMoons: MaterialGrade; all: MaterialGrade; why: string }>
> = {
  'water-ice': { planetsAndMoons: 'bulk', all: 'bulk', why: 'icy moons; lunar poles; Mars' },
  'carbon-dioxide': { planetsAndMoons: 'bulk', all: 'bulk', why: "Venus's and Mars's air" },
  methane: { planetsAndMoons: 'bulk', all: 'bulk', why: 'Titan' },
  // Rich ammonia needs a nearly frozen brine, not confirmed anywhere.
  ammonia: { planetsAndMoons: 'lean', all: 'lean', why: 'the ice of the outer moons' },
  nitrogen: { planetsAndMoons: 'bulk', all: 'bulk', why: "Earth's, Venus's and Titan's air" },
  'carbonaceous-rock': {
    planetsAndMoons: 'bulk',
    all: 'bulk',
    why: "Callisto's dirty ice; captured moons such as Phoebe",
  },
  'silicate-rock': { planetsAndMoons: 'bulk', all: 'bulk', why: 'the rocky planets and the Moon' },
  // Metallic asteroids such as Psyche are broken cores; the Moon's is inferred from the extra mass
  // under its largest basin (S16c-40).
  'iron-nickel': {
    planetsAndMoons: 'lean',
    all: 'rich',
    why: "an impactor's metal under the Moon's South Pole-Aitken basin; metallic asteroids",
  },
  'light-metal-ore': {
    planetsAndMoons: 'rich',
    all: 'rich',
    why: "the Moon's highlands and titanium-rich maria",
  },
  'sulfide-ore': { planetsAndMoons: 'rich', all: 'rich', why: "Earth's plates" },
  'rare-earth-ore': { planetsAndMoons: 'rich', all: 'rich', why: "Earth's carbonatites" },
  'uranium-ore': { planetsAndMoons: 'rich', all: 'rich', why: "Earth's oxidising water" },
  'platinum-ore': {
    planetsAndMoons: 'rich',
    all: 'rich',
    why: "Earth's layered intrusions; metallic asteroids",
  },
  phosphate: { planetsAndMoons: 'rich', all: 'rich', why: "Earth's shallow seas with life" },
  salts: { planetsAndMoons: 'bulk', all: 'bulk', why: "Earth; Mars's basins; Enceladus" },
};

/** The Solar System as one `SystemRecord`. */
export function solarSystemRecord(): SystemRecord {
  const grades = (which: 'planetsAndMoons' | 'all') =>
    Object.fromEntries(Object.entries(SOLAR_MATERIALS).map(([id, m]) => [id, m[which]])) as Record<
      RawMaterialId,
      MaterialGrade
    >;
  const planets: PlanetRecord[] = SOLAR_PLANETS.map(({ name, ...p }) => {
    const steppedMoons = { disk: 0, impact: 0, capture: 0 };
    for (const m of SOLAR_MOONS) if (m.planet === name) steppedMoons[m.origin]++;
    return { ...p, steppedMoons };
  });
  const moons: MoonRecord[] = SOLAR_MOONS.map((m) => ({
    origin: m.origin,
    radius: m.radius,
    surface: m.surface,
    traits: m.traits,
    ongoing: m.ongoing,
    air: m.air,
    mainGas: m.mainGas,
    ocean: m.ocean,
    volcanic: m.volcanic,
  }));
  const allMoons = planets.reduce((n, p) => n + p.moons.disk + p.moons.impact + p.moons.capture, 0);
  return {
    planets,
    moons,
    smallMoons: allMoons - moons.length,
    materials: { planetsAndMoons: grades('planetsAndMoons'), all: grades('all') },
  };
}
