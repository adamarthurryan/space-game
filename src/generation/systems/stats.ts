/**
 * Comparing many systems (S14-38, S14-39): a range of seeds, one flat row per system, and the
 * statistics over the rows. The system browser, the command-line report (`npm run systems`) and
 * the thousand-seed tests share `rowOf`, so a number means the same in all three.
 */

import { todayStar } from './lateStar';
import { RAW_MATERIAL_IDS, rawMaterials } from '../../foundation/content/materials';
import type { RawMaterialId } from '../../foundation/content/materials';
import { convertFacts } from './convert';
import { isIcyBelt } from './evolution/belts';
import { runStages, summaryOf } from './generate';
import { KG_PER_EARTH_MASS } from './physical';
import { normaliseSeed, seedProblem } from './seed';
import {
  CRATERING_LEVELS,
  ONGOING_PROCESSES,
  SURFACE_TYPES,
  WORLD_TRAITS,
  type BackgroundKind,
  type BeltKind,
  type CrateringLevel,
  type Deposit,
  type DepositGrade,
  type OngoingProcess,
  type RingKind,
  type StarPhase,
  type SurfaceType,
  type WorldFacts,
  type WorldTrait,
  lifeReached,
} from '../../model/system/body';
import type {
  BeltFacts,
  MigrationKind,
  MoonOrigin,
  PlanetFacts,
  StarType,
  SystemSummary,
} from '../../model/system/record';

// ---- Ranges of seeds -------------------------------------------------------------------------

/** The seeds prefix+from, prefix+(from + 1)…: "Tavira" from 1 gives Tavira1, Tavira2… (S14-29). */
export interface SeedRange {
  prefix: string;
  from: number;
  count: number;
}

/** The most seeds the browser makes at once (S14-29). */
export const MAX_RANGE_COUNT = 1000;

/** Why a range is refused, in words, or null if it is valid. The report allows a larger count. */
export function seedRangeProblem(r: SeedRange, maxCount = MAX_RANGE_COUNT): string | null {
  if (!Number.isInteger(r.count) || r.count < 1 || r.count > maxCount) {
    return `The count must be a whole number from 1 to ${maxCount}`;
  }
  const last = r.from + r.count - 1;
  if (!Number.isInteger(r.from) || r.from < 0) {
    return 'The first number must be a whole number, 0 or more';
  }
  // Beyond this, adding 1 can give the same number again.
  if (!Number.isSafeInteger(last)) return 'The first number is too large';
  // The last seed is the longest, and only the prefix can hold anything else that is wrong.
  return seedProblem(r.prefix + r.from) ?? seedProblem(r.prefix + last);
}

/** A valid range's seeds, in order and in canonical form. */
export function seedsOf(r: SeedRange): string[] {
  return Array.from({ length: r.count }, (_, k) => normaliseSeed(r.prefix + (r.from + k)));
}

// ---- Rows ------------------------------------------------------------------------------------

/** One line of the browser and the report: flat, small, plain data. */
export interface SystemRow {
  seed: string;
  /** The star's name. */
  name: string;
  starType: StarType;
  /** Solar masses. */
  starMass: number;
  /** Relative to the Sun's. */
  luminosity: number;
  /** Years. */
  age: number;
  /** Relative to the Sun's (1 = solar). */
  metallicity: number;
  migration: MigrationKind;
  planets: number;
  gasGiants: number;
  iceGiants: number;
  /** Planets that count as temperate (S14-34). */
  temperate: number;
  moons: number;
  diskMoons: number;
  capturedMoons: number;
  impactMoons: number;
  asteroids: number;
  dwarfPlanets: number;
  comets: number;
  /** AU: the first and last planets' semi-major axes. 0 for no planets (rare M dwarfs form none). */
  innermost: number;
  outermost: number;
  /** AU. */
  waterLine: number;
  /** Planets and large moons with a surface ocean today (S15-39). */
  oceans: number;
  /** …and with small seas alone (step 16b of sprint 16c): open water too little for an ocean. */
  smallSeas: number;
  /** Planets that kept a hydrogen envelope (S15-14). */
  subNeptunes: number;
  /** Hycean worlds (S15-18). */
  hycean: number;
  /** Planets and large moons with surface life today (life under ice is hidden, S15-27). */
  living: number;
  /** Planets whose seas boiled in a runaway greenhouse at some time (S15-21). */
  runaway: number;
  /** The best grade of each material anywhere in the system (S16-25). */
  materials: Record<RawMaterialId, MaterialGrade>;
  /** Graded materials with a rich deposit somewhere. */
  rich: number;
  /** The most materials one body holds, and its name ('' when no body holds any). */
  mostOnOneBody: { count: number; body: string };
  /** Planets and large moons that ever had surface life, living or dead today (S16-1). */
  livedOnce: number;
  /**
   * Of `living`, those whose life makes oxygen, those of them with complex life or more (S16c-34),
   * and those with sentient life (step 14c).
   */
  oxygenLife: number;
  complexLife: number;
  sentientLife: number;
  /** Bodies with life under their ice today (hidden from the player, S15-27), complex or more, and
   *  sentient. */
  lifeUnderIce: number;
  complexUnderIce: number;
  sentientUnderIce: number;
  /**
   * The materials of each body with deposits, a bit per material in the order of
   * `RAW_MATERIAL_IDS` (bit k for the k-th), for what is found together (S16-26).
   */
  bodyMaterials: number[];
  /**
   * The wide companion star, or null (S16b-2): its orbit in AU, its mass over the main star's (when
   * they formed), and how far out orbits round the main star are stable, AU (S16b-6).
   */
  companion: {
    type: StarType;
    a: number;
    e: number;
    massRatio: number;
    stableLimit: number;
  } | null;
  starPhase: 'main-sequence' | StarPhase;
  /** Today's, solar radii. */
  starRadius: number;
  /** Planets a red giant swallowed; their moons and small bodies aren't counted (S16b-50). */
  swallowed: number;
  /** Bodies whose ice a star past its prime melted, even if the water has since boiled (S16b-15, S16c-47). */
  thawed: number;
  /** The companion stretched the outer planet's orbit (S16b-8). */
  kozai: boolean;
  /** Planets with rings, of any kind and bright ones (S16b-20). */
  rings: number;
  brightRings: number;
  /** Each belt's population (S16b-16): kg, bodies over 1 km in radius, and the largest's radius, km. */
  belts: { kind: BeltKind; mass: number; over1km: number; largestRadius: number }[];
  /** Bodies over 1 km outside the belts, by group (step 16e of sprint 16c); a system's Trojans together. */
  background: Record<BackgroundKind, number>;
  /** Iron-rich asteroids over 1 km in the belts and outside them, by their shares, named ones included. */
  metalAsteroids: number;
  /**
   * Plain moons (S16c-8 in planning/sprint-16c.md, the look's measure): stepped moons that are icy
   * or old ice, airless, with no ocean and no volcanoes.
   */
  plainMoons: number;
  /** Moons with a `world`: those above the major-body mass, which stage 6 steps (S15-2). */
  steppedMoons: number;
  /** Giants with a resonant chain of moons (S16c-6). */
  chains: number;
  /** Frozen moons with at least `TITAN_NITROGEN` bar of nitrogen (`isTitan`, S16c-43). */
  titans: number;
  /** Moons with an ocean under the ice and tidally heated today (`isEuropa`). */
  europas: number;
  /** Volcanic moons (`isIo`). */
  ios: number;
  /** Moons of old, cratered ice never separated into rock and ice (`isCallisto`). */
  callistos: number;
  /** Planets and stepped moons with each trait (S16c-19); traits nobody has are left out. */
  traits: Partial<Record<WorldTrait, number>>;
  /** Planets and stepped moons with each process going on today (S16c-7); likewise. */
  ongoing: Partial<Record<OngoingProcess, number>>;
  /** Planets and stepped moons by how cratered their surface is (S16c-37); likewise. */
  cratering: Partial<Record<CrateringLevel, number>>;
  /** Basins on them today, and how many of those lava flooded (S16c-38, S16c-39). */
  basins: number;
  floodedBasins: number;
  /** Years after the collapse: the late spike (S16c-36), or null. */
  spike: number | null;
  /** Planets an embryo struck (S16c-38). */
  giantImpacts: number;
  /** Planets and stepped moons by surface; the diagram's planets give the planets' share. */
  surfaces: Partial<Record<SurfaceType, number>>;
  /** What the browser's diagram draws (S14-35). */
  diagram: {
    /** Outward; a in AU, radius in Earth radii; the present-day surface colours it (S15-39). */
    planets: {
      a: number;
      radius: number;
      kind: PlanetFacts['kind'];
      surface: SurfaceType;
      moons: number;
      rings: RingKind | null;
    }[];
    /** AU, and the mass in kg that shades it; null for a belt with no population. */
    belts: {
      group: BeltFacts['group'];
      inner: number;
      outer: number;
      mass: number | null;
      icy: boolean;
    }[];
    /** AU, outward: the orbits of the planets a red giant swallowed. */
    swallowed: number[];
  };
}

/** Equilibrium temperatures that count as temperate, K: roughly from Mars to Venus (S14-34). */
export const TEMPERATE_RANGE: readonly [number, number] = [200, 300];

/** S14-34: a solid planet at a mild temperature. For browsing only, not a game rule. */
export const isTemperate = ({ kind, temperature }: Pick<PlanetFacts, 'kind' | 'temperature'>) =>
  (kind === 'rocky' || kind === 'icy') &&
  temperature >= TEMPERATE_RANGE[0] &&
  temperature <= TEMPERATE_RANGE[1];

/** A material's best grade in a system, or 'none' (S16-25). */
export type MaterialGrade = DepositGrade | 'none';

/** Best first. A material is graded (lean, rich) or bulk only, so one order serves for all. */
const GRADE_RANK: Record<MaterialGrade, number> = { none: 0, bulk: 1, lean: 2, rich: 3 };

/** Each material's place in `RAW_MATERIAL_IDS`, and its bit in `bodyMaterials`. */
const INDEX = Object.fromEntries(RAW_MATERIAL_IDS.map((id, k) => [id, k])) as Record<
  RawMaterialId,
  number
>;
const GRADES: readonly MaterialGrade[] = ['none', 'bulk', 'lean', 'rich'];

/** The bits set in a mask. */
const bitCount = (mask: number) => {
  let n = 0;
  for (let m = mask; m !== 0; m &= m - 1) n++;
  return n;
};

/** Nitrogen of at least this, bar, its own partial pressure, makes a moon a Titan (sprint 16c's statistics, step 8b). */
export const TITAN_NITROGEN = 0.1;

/** S16c-8: a stepped moon that is icy or old ice, airless, oceanless and quiet. */
export const isPlainMoon = (w: WorldFacts) =>
  (w.surface === 'icy' || w.surface === 'cratered-ice') &&
  w.atmosphere.main === 'none' &&
  w.ocean === 'none' &&
  !w.volcanic;

/**
 * A frozen moon under at least `TITAN_NITROGEN` bar of nitrogen, whatever else its air holds: a warm
 * one, dry or with seas, is another kind of world (S16c-43).
 */
export const isTitan = (w: WorldFacts) =>
  (w.surface === 'icy' || w.surface === 'cratered-ice') &&
  (w.atmosphere.gases.nitrogen ?? 0) >= TITAN_NITROGEN;

/** Sprint 16c's statistics: a moon with an ocean under the ice, tidally heated today. */
export const isEuropa = (w: WorldFacts) =>
  w.ocean === 'under-ice' && w.traits.includes('tidally-heated');

/** A volcanic moon. */
export const isIo = (w: WorldFacts) => w.volcanic;

/** A moon of old, cratered ice, never separated into rock and ice. */
export const isCallisto = (w: WorldFacts) =>
  w.surface === 'cratered-ice' && w.traits.includes('unlayered');

/** How many of `items` there are of each kind, leaving out kinds with none. */
function tally<K extends string>(items: Iterable<K>): Partial<Record<K, number>> {
  const counts: Partial<Record<K, number>> = {};
  for (const k of items) counts[k] = (counts[k] ?? 0) + 1;
  return counts;
}

/** What sprint 16c's row fields come to, from the planets' and stepped moons' worlds. */
function bodiesOf(
  summary: SystemSummary,
  worlds: readonly WorldFacts[],
): Pick<
  SystemRow,
  | 'plainMoons'
  | 'steppedMoons'
  | 'chains'
  | 'titans'
  | 'europas'
  | 'ios'
  | 'callistos'
  | 'traits'
  | 'ongoing'
  | 'cratering'
  | 'basins'
  | 'floodedBasins'
  | 'spike'
  | 'giantImpacts'
  | 'surfaces'
> {
  const moonWorlds = summary.moons.flatMap((m) => m.world ?? []);
  return {
    plainMoons: moonWorlds.filter(isPlainMoon).length,
    steppedMoons: moonWorlds.length,
    chains: summary.chains.length,
    titans: moonWorlds.filter(isTitan).length,
    europas: moonWorlds.filter(isEuropa).length,
    ios: moonWorlds.filter(isIo).length,
    callistos: moonWorlds.filter(isCallisto).length,
    traits: tally(worlds.flatMap((w) => w.traits)),
    ongoing: tally(worlds.flatMap((w) => w.ongoing)),
    cratering: tally(worlds.flatMap((w) => w.cratering?.level ?? [])),
    basins: worlds.reduce((n, w) => n + (w.cratering?.basins ?? 0), 0),
    floodedBasins: worlds.reduce((n, w) => n + (w.cratering?.flooded ?? 0), 0),
    spike: summary.bombardment.spike?.time ?? null,
    giantImpacts: summary.giantImpacts.length,
    surfaces: tally(worlds.map((w) => w.surface)),
  };
}

/** What the deposits of every body in a summary come to (S16-25, S16-26). */
function depositsOf(
  summary: SystemSummary,
): Pick<SystemRow, 'materials' | 'rich' | 'mostOnOneBody' | 'bodyMaterials'> {
  const rank = RAW_MATERIAL_IDS.map(() => 0);
  const mostOnOneBody = { count: 0, body: '' };
  const bodyMaterials: number[] = [];
  const read = ({ name, deposits }: { name: string; deposits: readonly Deposit[] }) => {
    if (deposits.length === 0) return;
    let mask = 0;
    for (const { material, grade } of deposits) {
      const k = INDEX[material];
      mask |= 1 << k;
      rank[k] = Math.max(rank[k]!, GRADE_RANK[grade]);
    }
    bodyMaterials.push(mask);
    const count = bitCount(mask);
    if (count > mostOnOneBody.count) Object.assign(mostOnOneBody, { count, body: name });
  };
  summary.planets.forEach(read);
  summary.moons.forEach(read);
  summary.smallBodies.forEach(read);
  return {
    materials: recordOf(RAW_MATERIAL_IDS, (id) => GRADES[rank[INDEX[id]]!]!),
    rich: rank.filter((r) => r === GRADE_RANK.rich).length,
    mostOnOneBody,
    bodyMaterials,
  };
}

function backgroundOf({ background }: SystemSummary): SystemRow['background'] {
  const over1km = { drifters: 0, trojans: 0, scattered: 0 };
  for (const { kind, counts } of background) over1km[kind] += counts.over1km;
  return over1km;
}

/** At least the named iron cores: a small group's share can come to less than one body. */
function metalOf({ belts, background, smallBodies }: SystemSummary): number {
  let expected = 0;
  for (const p of [...belts.flatMap((b) => b.population ?? []), ...background]) {
    expected += p.counts.over1km * p.composition.metal;
  }
  // The shares are sums of small numbers, so 1 may come out a hair less.
  return Math.max(Math.floor(expected + 1e-6), smallBodies.filter((b) => b.brokenCore).length);
}

export function rowOf(summary: SystemSummary): SystemRow {
  const { counts, planets, moons, belts, hidden, rings } = summary;
  // Today's (S16b-11): a red giant's, not its turnoff's.
  const star = todayStar(summary.star);
  const { companion } = star;
  const ringsOf = new Map(rings.map((r) => [r.planetId, r.kind]));
  const lost = summary.swallowed.filter((b) => b.role === 'planet').map((b) => b.a);
  const ofOrigin = (origin: MoonOrigin) => moons.filter((m) => m.origin === origin).length;
  const worlds = [...planets.map((p) => p.world), ...moons.flatMap((m) => m.world ?? [])];
  const countWorlds = (test: (w: WorldFacts) => boolean) => worlds.filter(test).length;
  return {
    seed: summary.seed,
    name: summary.name,
    starType: star.type,
    starMass: star.mass,
    luminosity: star.luminosity,
    age: star.age,
    metallicity: star.metallicity,
    migration: summary.migration,
    planets: counts.planets,
    gasGiants: counts.gasGiants,
    iceGiants: counts.iceGiants,
    temperate: planets.filter(isTemperate).length,
    moons: counts.moons,
    diskMoons: ofOrigin('disk'),
    capturedMoons: ofOrigin('capture'),
    impactMoons: ofOrigin('impact'),
    asteroids: counts.asteroids,
    dwarfPlanets: counts.dwarfPlanets,
    comets: counts.comets,
    innermost: planets[0]?.a ?? 0,
    outermost: planets.at(-1)?.a ?? 0,
    waterLine: summary.disk.iceLines.water,
    oceans: countWorlds((w) => w.ocean === 'surface'),
    smallSeas: countWorlds((w) => w.ocean === 'small-seas'),
    subNeptunes: planets.filter((p) => p.kind === 'sub-neptune').length,
    hycean: countWorlds((w) => w.surface === 'hycean'),
    living: countWorlds((w) => w.life !== 'none'),
    runaway: planets.filter((p) => p.runaway).length,
    ...depositsOf(summary),
    livedOnce: [...planets, ...moons].filter(
      ({ id, world }) => (world && world.life !== 'none') || hidden[id]?.lifeEnded !== undefined,
    ).length,
    oxygenLife: countWorlds((w) => lifeReached(w.life, 'oxygen-making')),
    complexLife: countWorlds((w) => lifeReached(w.life, 'complex')),
    sentientLife: countWorlds((w) => w.life === 'sentient'),
    lifeUnderIce: Object.values(hidden).filter((h) => h.lifeUnderIce !== 'none').length,
    complexUnderIce: Object.values(hidden).filter((h) => lifeReached(h.lifeUnderIce, 'complex'))
      .length,
    sentientUnderIce: Object.values(hidden).filter((h) => h.lifeUnderIce === 'sentient').length,
    companion: companion
      ? {
          type: companion.type,
          a: companion.a,
          e: companion.e,
          massRatio: companion.mass / summary.star.mass,
          stableLimit: companion.stableLimit,
        }
      : null,
    starPhase: star.late?.phase ?? 'main-sequence',
    starRadius: star.radius,
    swallowed: lost.length,
    thawed: summary.thawed.length,
    kozai: summary.kozai !== undefined,
    rings: rings.length,
    brightRings: rings.filter((r) => r.kind === 'bright').length,
    belts: belts.flatMap(({ population: p }) =>
      p
        ? [
            {
              kind: p.kind,
              mass: p.mass,
              over1km: p.counts.over1km,
              largestRadius: p.largestRadius,
            },
          ]
        : [],
    ),
    background: backgroundOf(summary),
    metalAsteroids: metalOf(summary),
    ...bodiesOf(summary, worlds),
    diagram: {
      planets: planets.map(({ id, a, radius, kind, world }) => ({
        a,
        radius,
        kind,
        surface: world.surface,
        moons: moons.filter((m) => m.planetId === id).length,
        rings: ringsOf.get(id) ?? null,
      })),
      belts: belts.map((b) => ({
        group: b.group,
        inner: b.inner,
        outer: b.outer,
        mass: b.population?.mass ?? null,
        icy: isIcyBelt(b),
      })),
      swallowed: lost.sort((p, q) => p - q),
    },
  };
}

/** A row per seed. Throws an error that names the seed if its system can't be made. */
export function systemRows(seeds: readonly string[]): SystemRow[] {
  return seeds.map((seed) => {
    try {
      // `generateSystem` without the `BodySystem`, whose positions a row doesn't hold, and without
      // copying the history or the summary's lists, which a row only reads.
      const ws = runStages(normaliseSeed(seed));
      return rowOf(summaryOf(ws, convertFacts(ws), false));
    } catch (e) {
      const reason = e instanceof Error ? e.message : String(e);
      throw new Error(`Seed "${seed}": ${reason}`, { cause: e });
    }
  });
}

/** Asteroids, dwarf planets and comets together (decision 630). */
export const smallBodiesIn = (r: SystemRow) => r.asteroids + r.dwarfPlanets + r.comets;

const hasBelt = (r: SystemRow, group: BeltFacts['group']) =>
  r.diagram.belts.some((b) => b.group === group);

// ---- Statistics ------------------------------------------------------------------------------

/** What a system can have, with the report's label for it. */
const BASE_FEATURES = {
  gasGiant: ['a gas giant', (r) => r.gasGiants > 0],
  iceGiant: ['an ice giant', (r) => r.iceGiants > 0],
  temperate: ['a temperate planet', (r) => r.temperate > 0],
  moon: ['a moon', (r) => r.moons > 0],
  diskMoon: ['a disk moon', (r) => r.diskMoons > 0],
  capturedMoon: ['a captured moon', (r) => r.capturedMoons > 0],
  impactMoon: ['an impact moon', (r) => r.impactMoons > 0],
  innerBelt: ['a belt between planets', (r) => hasBelt(r, 'inner-belt')],
  outerBelt: ['a belt beyond the planets', (r) => hasBelt(r, 'outer-belt')],
  bothBelts: ['both belts', (r) => r.diagram.belts.length === 2],
  noBelt: ['no belt', (r) => r.diagram.belts.length === 0],
  dwarfPlanet: ['a dwarf planet', (r) => r.dwarfPlanets > 0],
  surfaceOcean: ['a surface ocean', (r) => r.oceans > 0],
  smallSeas: ['small seas', (r) => r.smallSeas > 0],
  subNeptune: ['a sub-Neptune', (r) => r.subNeptunes > 0],
  hycean: ['a Hycean world', (r) => r.hycean > 0],
  life: ['surface life', (r) => r.living > 0],
  lifeEver: ['surface life ever', (r) => r.livedOnce > 0],
  oxygenLife: ['oxygen-making life', (r) => r.oxygenLife > 0],
  complexLife: ['complex life', (r) => r.complexLife > 0],
  sentientLife: ['sentient life', (r) => r.sentientLife > 0],
  lifeSetBack: ['a past mass extinction', (r) => (r.traits['life-reset'] ?? 0) > 0],
  lifeUnderIce: ['life under ice', (r) => r.lifeUnderIce > 0],
  complexUnderIce: ['complex life under ice', (r) => r.complexUnderIce > 0],
  sentientUnderIce: ['sentient life under ice', (r) => r.sentientUnderIce > 0],
  runaway: ['a runaway greenhouse', (r) => r.runaway > 0],
} as const satisfies Record<string, readonly [string, (r: SystemRow) => boolean]>;

type Feature = readonly [string, (r: SystemRow) => boolean];

/** The materials that come lean or rich. */
type GradedMaterial = {
  [K in RawMaterialId]: (typeof rawMaterials)[K]['graded'] extends true ? K : never;
}[RawMaterialId];

const GRADED = RAW_MATERIAL_IDS.filter((id) => rawMaterials[id].graded) as GradedMaterial[];

/** "any …" for each material, then "a rich …" for each graded one (S16-25). */
const MATERIAL_FEATURES = Object.fromEntries([
  ...RAW_MATERIAL_IDS.map((id): [string, Feature] => [
    `any-${id}`,
    [`any ${rawMaterials[id].name.toLowerCase()}`, (r) => r.materials[id] !== 'none'],
  ]),
  ...GRADED.map((id): [string, Feature] => [
    `rich-${id}`,
    [`a rich ${rawMaterials[id].name.toLowerCase()}`, (r) => r.materials[id] === 'rich'],
  ]),
]) as Record<`any-${RawMaterialId}` | `rich-${GradedMaterial}`, Feature>;

const FEATURES: Record<keyof typeof BASE_FEATURES | keyof typeof MATERIAL_FEATURES, Feature> = {
  ...BASE_FEATURES,
  ...MATERIAL_FEATURES,
};

/** The numbers worth comparing, with the report's label and digits after the point. */
const NUMBERS = {
  starMass: ['star mass, Suns', 2, (r) => r.starMass],
  luminosity: ['luminosity, Suns', 3, (r) => r.luminosity],
  age: ['age, billion years', 1, (r) => r.age / 1e9],
  metallicity: ['metals, Suns', 2, (r) => r.metallicity],
  planets: ['planets', 1, (r) => r.planets],
  gasGiants: ['gas giants', 1, (r) => r.gasGiants],
  iceGiants: ['ice giants', 1, (r) => r.iceGiants],
  temperate: ['temperate planets', 1, (r) => r.temperate],
  moons: ['moons', 1, (r) => r.moons],
  diskMoons: ['disk moons', 1, (r) => r.diskMoons],
  capturedMoons: ['captured moons', 1, (r) => r.capturedMoons],
  impactMoons: ['impact moons', 1, (r) => r.impactMoons],
  smallBodies: ['small bodies', 1, smallBodiesIn],
  asteroids: ['asteroids', 1, (r) => r.asteroids],
  dwarfPlanets: ['dwarf planets', 1, (r) => r.dwarfPlanets],
  comets: ['comets', 1, (r) => r.comets],
  innermost: ['innermost planet, AU', 3, (r) => r.innermost],
  outermost: ['outermost planet, AU', 1, (r) => r.outermost],
  waterLine: ['water line, AU', 2, (r) => r.waterLine],
  oceans: ['surface oceans', 2, (r) => r.oceans],
  smallSeas: ['worlds with small seas', 2, (r) => r.smallSeas],
  subNeptunes: ['sub-Neptunes', 1, (r) => r.subNeptunes],
  hycean: ['Hycean worlds', 3, (r) => r.hycean],
  living: ['living worlds', 2, (r) => r.living],
  runaway: ['runaway greenhouses', 1, (r) => r.runaway],
  rich: ['rich materials', 1, (r) => r.rich],
  mostOnOneBody: ['most on one body', 1, (r) => r.mostOnOneBody.count],
} as const satisfies Record<string, readonly [string, number, (r: SystemRow) => number]>;

const percent = (share: number) => `${(share * 100).toFixed(1)}%`;

type DiagramPlanet = SystemRow['diagram']['planets'][number];
const isGiant = ({ kind }: DiagramPlanet) => kind === 'gas-giant' || kind === 'ice-giant';
const isSolid = ({ kind }: DiagramPlanet) => kind === 'rocky' || kind === 'icy';
const isEvolved = (r: SystemRow) => r.starPhase !== 'main-sequence';
/** Only these can have left the main sequence (S16b-10). */
const canHaveEvolved = (r: SystemRow) => r.starType === 'G' || r.starType === 'F';

/** `matching` over `all`, or null for a share of nothing. */
const shareOf = <T>(all: readonly T[], matching: (x: T) => boolean): number | null =>
  all.length === 0 ? null : all.filter(matching).length / all.length;
const medianOf = (values: readonly number[]): number | null =>
  values.length === 0 ? null : spreadOf(values).median;

type Detail = readonly [
  label: string,
  text: (x: number) => string,
  value: (rows: readonly SystemRow[]) => number | null,
];
const fewDigits = (x: number) => x.toExponential(1);

/** The report's Stars block (S16b-28): shares, medians and means, each over what its label names. */
const STAR_DETAILS = {
  companion: ['a companion star', percent, (rows) => shareOf(rows, (r) => r.companion !== null)],
  companionDistance: [
    'its distance, median AU',
    (x) => x.toFixed(0),
    (rows) => medianOf(rows.flatMap((r) => r.companion?.a ?? [])),
  ],
  stableLimit: [
    'stable out to, median AU',
    (x) => x.toFixed(1),
    (rows) => medianOf(rows.flatMap((r) => r.companion?.stableLimit ?? [])),
  ],
  kozai: [
    'stretched orbit, of pairs',
    percent,
    (rows) =>
      shareOf(
        rows.filter((r) => r.companion !== null),
        (r) => r.kozai,
      ),
  ],
  subgiant: [
    'subgiants, of G and F',
    percent,
    (rows) => shareOf(rows.filter(canHaveEvolved), (r) => r.starPhase === 'subgiant'),
  ],
  redGiant: [
    'red giants, of G and F',
    percent,
    (rows) => shareOf(rows.filter(canHaveEvolved), (r) => r.starPhase === 'red-giant'),
  ],
  swallowed: [
    'planets lost per red giant',
    (x) => x.toFixed(2),
    (rows) => {
      const giants = rows.filter((r) => r.starPhase === 'red-giant');
      return giants.length === 0
        ? null
        : giants.reduce((sum, r) => sum + r.swallowed, 0) / giants.length;
    },
  ],
  // Every thaw so far is water under a hydrogen envelope; icy moons don't thaw (sprint 16c).
  thaw: [
    'a thaw, of evolved stars',
    percent,
    (rows) => shareOf(rows.filter(isEvolved), (r) => r.thawed > 0),
  ],
} as const satisfies Record<string, Detail>;

const planetsIn = (rows: readonly SystemRow[], test: (p: DiagramPlanet) => boolean) =>
  rows.flatMap((r) => r.diagram.planets.filter(test));
const beltsIn = (rows: readonly SystemRow[], kind: BeltKind) =>
  rows.flatMap((r) => r.belts.filter((b) => b.kind === kind));

/** The share of systems with a background group… */
const withBackground = (label: string, kind: BackgroundKind): Detail => [
  label,
  percent,
  (rows) => shareOf(rows, (r) => r.background[kind] > 0),
];
/** …and its median number over 1 km there. */
const backgroundCount = (kind: BackgroundKind): Detail => [
  '  bodies over 1 km, median',
  fewDigits,
  (rows) => medianOf(rows.map((r) => r.background[kind]).filter((n) => n > 0)),
];

/** The report's Rings and belts block (S16b-28), with the asteroids outside the belts. */
const RING_AND_BELT_DETAILS = {
  brightGiants: [
    'giants with bright rings',
    percent,
    (rows) => shareOf(planetsIn(rows, isGiant), (p) => p.rings === 'bright'),
  ],
  faintGiants: [
    'giants with faint rings',
    percent,
    (rows) => shareOf(planetsIn(rows, isGiant), (p) => p.rings === 'faint'),
  ],
  ringedSolid: [
    'rocky and icy with rings',
    percent,
    (rows) => shareOf(planetsIn(rows, isSolid), (p) => p.rings !== null),
  ],
  asteroidMass: [
    'asteroid belt, median M⊕',
    fewDigits,
    (rows) => medianOf(beltsIn(rows, 'asteroid').map((b) => b.mass / KG_PER_EARTH_MASS)),
  ],
  asteroidCount: [
    '  bodies over 1 km, median',
    fewDigits,
    (rows) => medianOf(beltsIn(rows, 'asteroid').map((b) => b.over1km)),
  ],
  kuiperMass: [
    'Kuiper belt, median M⊕',
    fewDigits,
    (rows) => medianOf(beltsIn(rows, 'kuiper').map((b) => b.mass / KG_PER_EARTH_MASS)),
  ],
  kuiperCount: [
    '  bodies over 1 km, median',
    fewDigits,
    (rows) => medianOf(beltsIn(rows, 'kuiper').map((b) => b.over1km)),
  ],
  // Outside the belts (step 16e of sprint 16c).
  drifters: withBackground('drifters across planets', 'drifters'),
  drifterCount: backgroundCount('drifters'),
  trojans: withBackground('Trojans of giants', 'trojans'),
  trojanCount: backgroundCount('trojans'),
  scattered: withBackground('scattered icy bodies', 'scattered'),
  scatteredCount: backgroundCount('scattered'),
  noMetal: [
    'no metal asteroid over 1 km',
    percent,
    (rows) => shareOf(rows, (r) => r.metalAsteroids === 0),
  ],
} as const satisfies Record<string, Detail>;

const stepped = (r: SystemRow) => r.planets + r.steppedMoons;
const sumOf = <T>(rows: readonly T[], value: (r: T) => number) =>
  rows.reduce((sum, r) => sum + value(r), 0);
/** `count` per hundred of `of` over the rows, or null for none of `of`. */
const perHundred = (
  rows: readonly SystemRow[],
  count: (r: SystemRow) => number,
  of: (r: SystemRow) => number,
) => {
  const all = sumOf(rows, of);
  return all === 0 ? null : (100 * sumOf(rows, count)) / all;
};
const giantsOf = (r: SystemRow) => r.gasGiants + r.iceGiants;
const planetsOf = (r: SystemRow, surface: SurfaceType) =>
  r.diagram.planets.filter((p) => p.surface === surface).length;
const hundredths = (x: number) => x.toFixed(1);

/**
 * The report's Bodies block (sprint 16c): planets' and stepped moons' surfaces, the plain moons'
 * share (S16c-8), chains, Titans, Europas, Ios and Callistos per hundred giants, and each trait
 * and process per hundred bodies. `reportText` leaves out the surface, trait and process lines that are 0 over all.
 */
const BODY_DETAILS = {
  plainMoons: [
    'plain moons, of stepped',
    percent,
    (rows) => {
      const moons = sumOf(rows, (r) => r.steppedMoons);
      return moons === 0 ? null : sumOf(rows, (r) => r.plainMoons) / moons;
    },
  ],
  chains: [
    'chains per 100 giants',
    hundredths,
    (rows) => perHundred(rows, (r) => r.chains, giantsOf),
  ],
  titans: [
    'Titans per 100 giants',
    hundredths,
    (rows) => perHundred(rows, (r) => r.titans, giantsOf),
  ],
  europas: [
    'Europas per 100 giants',
    hundredths,
    (rows) => perHundred(rows, (r) => r.europas, giantsOf),
  ],
  ios: ['Ios per 100 giants', hundredths, (rows) => perHundred(rows, (r) => r.ios, giantsOf)],
  callistos: [
    'Callistos per 100 giants',
    hundredths,
    (rows) => perHundred(rows, (r) => r.callistos, giantsOf),
  ],
  ...(Object.fromEntries(
    SURFACE_TYPES.flatMap((surface): [string, Detail][] => [
      [
        `planets-${surface}`,
        [
          `planets ${surface}`,
          percent,
          (rows) =>
            shareOfCounts(
              rows,
              (r) => planetsOf(r, surface),
              (r) => r.planets,
            ),
        ],
      ],
      [
        `moons-${surface}`,
        [
          `moons ${surface}`,
          percent,
          (rows) =>
            shareOfCounts(
              rows,
              (r) => (r.surfaces[surface] ?? 0) - planetsOf(r, surface),
              (r) => r.steppedMoons,
            ),
        ],
      ],
    ]),
  ) as Record<`${'planets' | 'moons'}-${SurfaceType}`, Detail>),
  ...(Object.fromEntries(
    WORLD_TRAITS.map((trait): [string, Detail] => [
      `trait-${trait}`,
      [
        `${trait} per 100`,
        hundredths,
        (rows) => perHundred(rows, (r) => r.traits[trait] ?? 0, stepped),
      ],
    ]),
  ) as Record<`trait-${WorldTrait}`, Detail>),
  ...(Object.fromEntries(
    ONGOING_PROCESSES.map((process): [string, Detail] => [
      `ongoing-${process}`,
      [
        `${process} per 100`,
        hundredths,
        (rows) => perHundred(rows, (r) => r.ongoing[process] ?? 0, stepped),
      ],
    ]),
  ) as Record<`ongoing-${OngoingProcess}`, Detail>),
  ...(Object.fromEntries(
    CRATERING_LEVELS.map((level): [string, Detail] => [
      `cratering-${level}`,
      [
        `${level} cratering`,
        percent,
        (rows) =>
          shareOfCounts(
            rows,
            (r) => r.cratering[level] ?? 0,
            (r) => sumOf(CRATERING_LEVELS, (l) => r.cratering[l] ?? 0),
          ),
      ],
    ]),
  ) as Record<`cratering-${CrateringLevel}`, Detail>),
  floodedBasins: [
    'basins flooded',
    percent,
    (rows) =>
      shareOfCounts(
        rows,
        (r) => r.floodedBasins,
        (r) => r.basins,
      ),
  ],
  spikes: ['systems with a late spike', percent, (rows) => shareOf(rows, (r) => r.spike !== null)],
  giantImpacts: [
    'planets struck by an embryo',
    percent,
    (rows) =>
      shareOfCounts(
        rows,
        (r) => r.giantImpacts,
        (r) => r.planets,
      ),
  ],
} as const satisfies Record<string, Detail>;

/** `count` over `of`, summed over the rows, or null for none of `of`. */
function shareOfCounts(
  rows: readonly SystemRow[],
  count: (r: SystemRow) => number,
  of: (r: SystemRow) => number,
): number | null {
  const all = sumOf(rows, of);
  return all === 0 ? null : sumOf(rows, count) / all;
}

/** The Bodies block's lines that are shown even when 0. */
const ALWAYS_SHOWN: ReadonlySet<string> = new Set([
  'plainMoons',
  'chains',
  'titans',
  'europas',
  'ios',
  'callistos',
]);

const DETAILS = { ...STAR_DETAILS, ...RING_AND_BELT_DETAILS, ...BODY_DETAILS } as const;
export type SystemDetailKey = keyof typeof DETAILS;

export type SystemFeature = keyof typeof FEATURES;
export type SystemNumber = keyof typeof NUMBERS;

const STAR_TYPES: readonly StarType[] = ['M', 'K', 'G', 'F'];
const MIGRATIONS: readonly MigrationKind[] = ['none', 'compact-chain', 'hot-giant', 'grand-tack'];

/** How a number is spread over the systems. Quantiles are nearest rank, so each is a real value. */
export interface Spread {
  min: number;
  p5: number;
  median: number;
  mean: number;
  p95: number;
  max: number;
}

/** Statistics over some systems. Shares are from 0 to 1. All 0 when there are no systems. */
export interface GroupStatistics {
  systems: number;
  starTypes: Record<StarType, number>;
  migration: Record<MigrationKind, number>;
  /** The share of systems with at least one. */
  having: Record<SystemFeature, number>;
  /** Companions, evolved stars, rings and belts (S16b-28); absent where there is nothing to measure. */
  details: Partial<Record<SystemDetailKey, number>>;
  /** Per system; `age` in billions of years, the others in the row's units. */
  numbers: Record<SystemNumber, Spread>;
}

/** Over all the systems, and by type of star. */
export interface SystemStatistics extends GroupStatistics {
  byStarType: Record<StarType, GroupStatistics>;
  /**
   * What is found together (S16-26): over every body with deposits, `together[a][b]` is the share
   * of the bodies holding a that also hold b (1 on the diagonal; 0 where no body holds a).
   */
  together: Record<RawMaterialId, Record<RawMaterialId, number>>;
}

function spreadOf(values: readonly number[]): Spread {
  if (values.length === 0) return { min: 0, p5: 0, median: 0, mean: 0, p95: 0, max: 0 };
  const sorted = [...values].sort((p, q) => p - q);
  const quantile = (q: number) => sorted[Math.max(Math.ceil(q * sorted.length) - 1, 0)]!;
  return {
    min: sorted[0]!,
    p5: quantile(0.05),
    median: quantile(0.5),
    mean: sorted.reduce((sum, x) => sum + x, 0) / sorted.length,
    p95: quantile(0.95),
    max: sorted.at(-1)!,
  };
}

const keysOf = <K extends string>(o: Record<K, unknown>) => Object.keys(o) as K[];

const recordOf = <K extends string, V>(keys: readonly K[], value: (key: K) => V) =>
  Object.fromEntries(keys.map((k) => [k, value(k)])) as Record<K, V>;

function groupStatistics(rows: readonly SystemRow[]): GroupStatistics {
  const share = (test: (r: SystemRow) => boolean) =>
    rows.length === 0 ? 0 : rows.filter(test).length / rows.length;
  return {
    systems: rows.length,
    starTypes: recordOf(STAR_TYPES, (type) => share((r) => r.starType === type)),
    migration: recordOf(MIGRATIONS, (kind) => share((r) => r.migration === kind)),
    having: recordOf(keysOf(FEATURES), (key) => share(FEATURES[key][1])),
    details: Object.fromEntries(
      keysOf(DETAILS).flatMap((key) => {
        const x = DETAILS[key][2](rows);
        return x === null ? [] : [[key, x]];
      }),
    ),
    numbers: recordOf(keysOf(NUMBERS), (key) => spreadOf(rows.map(NUMBERS[key][2]))),
  };
}

/** S16-26, from the rows' `bodyMaterials`. */
export function togetherOf(
  masks: Iterable<number>,
): Record<RawMaterialId, Record<RawMaterialId, number>> {
  const n = RAW_MATERIAL_IDS.length;
  // pairs[a * n + b]: bodies holding both a and b; the diagonal, those holding a.
  const pairs = new Array<number>(n * n).fill(0);
  for (const mask of masks) {
    for (let a = 0; a < n; a++) {
      if ((mask & (1 << a)) === 0) continue;
      for (let b = 0; b < n; b++) if ((mask & (1 << b)) !== 0) pairs[a * n + b]!++;
    }
  }
  return recordOf(RAW_MATERIAL_IDS, (a) => {
    const holding = pairs[INDEX[a] * n + INDEX[a]]!;
    return recordOf(RAW_MATERIAL_IDS, (b) =>
      holding === 0 ? 0 : pairs[INDEX[a] * n + INDEX[b]]! / holding,
    );
  });
}

export function aggregateRows(rows: readonly SystemRow[]): SystemStatistics {
  return {
    ...groupStatistics(rows),
    byStarType: recordOf(STAR_TYPES, (type) =>
      groupStatistics(rows.filter((r) => r.starType === type)),
    ),
    together: togetherOf(rows.flatMap((r) => r.bodyMaterials)),
  };
}

// ---- Text ------------------------------------------------------------------------------------

const LABEL_WIDTH = 26;
const CELL_WIDTH = 9;

const line = (label: string, cells: readonly string[]) =>
  label.padEnd(LABEL_WIDTH) + cells.map((c) => c.padStart(CELL_WIDTH)).join('');

/** Short names for the columns of what is found together (S16-26): at most 7 letters, to keep two spaces between them. */
const SHORT_NAMES: Record<RawMaterialId, string> = {
  'water-ice': 'water',
  'carbon-dioxide': 'CO2',
  methane: 'methane',
  ammonia: 'ammonia',
  nitrogen: 'N2',
  'carbonaceous-rock': 'carbon.',
  'silicate-rock': 'silic.',
  'iron-nickel': 'Fe-Ni',
  'light-metal-ore': 'light',
  'sulfide-ore': 'sulfide',
  'rare-earth-ore': 'REE',
  'uranium-ore': 'uranium',
  'platinum-ore': 'PGM',
  phosphate: 'phosph.',
  salts: 'salts',
};

/** The report's table of what is found together, unless all are asked for: the five concentrated
 *  materials with a grade, iron-nickel and light metals (S16-26). */
const TOGETHER_SHORT: readonly RawMaterialId[] = [
  'iron-nickel',
  'light-metal-ore',
  'sulfide-ore',
  'rare-earth-ore',
  'uranium-ore',
  'platinum-ore',
  'phosphate',
];

export interface ReportOptions {
  /** The table of what is found together for all 15 materials (`--together`). */
  allTogether?: boolean;
}

/** The statistics as plain text tables, for the command line (S14-38). */
export function reportText(s: SystemStatistics, options: ReportOptions = {}): string {
  if (s.systems === 0) return 'No systems.';
  const types = STAR_TYPES.filter((type) => s.byStarType[type].systems > 0);
  const groups: GroupStatistics[] = [s, ...types.map((type) => s.byStarType[type])];
  const byGroup = (label: string, cell: (g: GroupStatistics) => string) =>
    line(label, groups.map(cell));
  const heading = (label: string) => line(label, ['All', ...types]);
  const detailLines = (keys: readonly SystemDetailKey[]) =>
    keys.map((key) =>
      byGroup(DETAILS[key][0], ({ details }) => {
        const x = details[key];
        return x === undefined ? '-' : DETAILS[key][1](x);
      }),
    );
  return [
    heading('Star type'),
    byGroup('systems', (g) => String(g.systems)),
    byGroup('share', (g) => percent(g.systems / s.systems)),
    '',
    heading('Systems with'),
    ...keysOf(BASE_FEATURES).map((key) =>
      byGroup(BASE_FEATURES[key][0], (g) => percent(g.having[key])),
    ),
    '',
    heading('Stars'),
    ...detailLines(keysOf(STAR_DETAILS)),
    '',
    heading('Rings and belts'),
    ...detailLines(keysOf(RING_AND_BELT_DETAILS)),
    '',
    heading('Bodies'),
    ...detailLines(
      keysOf(BODY_DETAILS).filter((key) => ALWAYS_SHOWN.has(key) || (s.details[key] ?? 0) > 0),
    ),
    '',
    heading('Materials'),
    ...keysOf(MATERIAL_FEATURES).map((key) =>
      byGroup(MATERIAL_FEATURES[key][0], (g) => percent(g.having[key])),
    ),
    '',
    heading('Migration'),
    ...MIGRATIONS.map((kind) => byGroup(kind, (g) => percent(g.migration[kind]))),
    '',
    heading('Mean per system'),
    ...keysOf(NUMBERS).map((key) =>
      byGroup(NUMBERS[key][0], (g) => g.numbers[key].mean.toFixed(NUMBERS[key][1])),
    ),
    '',
    line('Spread', ['min', '5%', 'median', 'mean', '95%', 'max']),
    ...keysOf(NUMBERS).map((key) => {
      const { min, p5, median, mean, p95, max } = s.numbers[key];
      const cells = [min, p5, median, mean, p95, max].map((x) => x.toFixed(NUMBERS[key][1]));
      return line(NUMBERS[key][0], cells);
    }),
    '',
    ...togetherText(s.together, options.allTogether ? RAW_MATERIAL_IDS : TOGETHER_SHORT),
  ].join('\n');
}

function togetherText(
  together: SystemStatistics['together'],
  materials: readonly RawMaterialId[],
): string[] {
  return [
    'Bodies with (row) that also hold (column)',
    line(
      '',
      materials.map((b) => SHORT_NAMES[b]),
    ),
    ...materials.map((a) =>
      line(
        rawMaterials[a].name.toLowerCase(),
        materials.map((b) => percent(together[a][b])),
      ),
    ),
  ];
}

/**
 * The CSV's columns: a row's fields in order, then the diagram's belts as 1 or 0, the companion and
 * the belts' populations (empty where there is none, S16b-28), then each material's best grade,
 * headed by its ID (S16-25).
 */
const CSV_FIELDS = [
  'seed',
  'name',
  'starType',
  'starMass',
  'luminosity',
  'age',
  'metallicity',
  'migration',
  'planets',
  'gasGiants',
  'iceGiants',
  'temperate',
  'moons',
  'diskMoons',
  'capturedMoons',
  'impactMoons',
  'asteroids',
  'dwarfPlanets',
  'comets',
  'innermost',
  'outermost',
  'waterLine',
  'oceans',
  'smallSeas',
  'subNeptunes',
  'hycean',
  'living',
  'runaway',
  'livedOnce',
  'lifeUnderIce',
  'oxygenLife',
  'complexLife',
  'sentientLife',
  'complexUnderIce',
  'sentientUnderIce',
  'rich',
  'starPhase',
  'starRadius',
  'swallowed',
  'thawed',
  'rings',
  'brightRings',
  'steppedMoons',
  'plainMoons',
  'chains',
  'titans',
  'europas',
  'ios',
  'callistos',
] as const satisfies readonly (keyof SystemRow)[];

type Cell = string | number;

/** The columns worked out from a row, in order, with their headings. */
const CSV_WORKED_OUT: Readonly<Record<string, (r: SystemRow) => Cell>> = {
  kozai: (r) => Number(r.kozai),
  innerBelt: (r) => Number(hasBelt(r, 'inner-belt')),
  outerBelt: (r) => Number(hasBelt(r, 'outer-belt')),
  companionType: (r) => r.companion?.type ?? '',
  companionDistance: (r) => r.companion?.a ?? '',
  companionEccentricity: (r) => r.companion?.e ?? '',
  companionMassRatio: (r) => r.companion?.massRatio ?? '',
  stableLimit: (r) => r.companion?.stableLimit ?? '',
  ...beltColumns('asteroid'),
  ...beltColumns('kuiper'),
  driftersOver1km: (r) => r.background.drifters,
  trojansOver1km: (r) => r.background.trojans,
  scatteredOver1km: (r) => r.background.scattered,
  metalAsteroids: (r) => r.metalAsteroids,
  // Sprint 16c: bodies by surface, trait and process, headed by its ID after a prefix.
  ...Object.fromEntries(
    SURFACE_TYPES.map((k) => [`surface-${k}`, (r: SystemRow) => r.surfaces[k] ?? 0]),
  ),
  ...Object.fromEntries(
    WORLD_TRAITS.map((k) => [`trait-${k}`, (r: SystemRow) => r.traits[k] ?? 0]),
  ),
  ...Object.fromEntries(
    ONGOING_PROCESSES.map((k) => [`ongoing-${k}`, (r: SystemRow) => r.ongoing[k] ?? 0]),
  ),
  ...Object.fromEntries(
    CRATERING_LEVELS.map((k) => [`cratering-${k}`, (r: SystemRow) => r.cratering[k] ?? 0]),
  ),
  basins: (r) => r.basins,
  floodedBasins: (r) => r.floodedBasins,
  spike: (r) => r.spike ?? '',
  giantImpacts: (r) => r.giantImpacts,
};

function beltColumns(kind: BeltKind): Record<string, (r: SystemRow) => Cell> {
  const of = (r: SystemRow) => r.belts.find((b) => b.kind === kind);
  return {
    [`${kind}BeltMass`]: (r) => of(r)?.mass ?? '',
    [`${kind}BeltOver1km`]: (r) => of(r)?.over1km ?? '',
    [`${kind}BeltLargest`]: (r) => of(r)?.largestRadius ?? '',
  };
}

const csvCell = (x: Cell) => {
  const text = String(x);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

/** A header and a line per system, with the numbers unrounded and in the row's units (S14-38). */
export function csvText(rows: readonly SystemRow[]): string {
  const lines = rows.map((r) => [
    ...CSV_FIELDS.map((field) => r[field]),
    ...Object.values(CSV_WORKED_OUT).map((cell) => cell(r)),
    ...RAW_MATERIAL_IDS.map((id) => r.materials[id]),
  ]);
  return [[...CSV_FIELDS, ...Object.keys(CSV_WORKED_OUT), ...RAW_MATERIAL_IDS], ...lines]
    .map((cells) => cells.map(csvCell).join(','))
    .join('\n');
}
