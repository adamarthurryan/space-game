import { describe, expect, it } from 'vitest';
import { DEPOSIT_BANDS } from '../../../../../foundation/content/materials';
import { createRng, fork } from '../../../../../foundation/math/rng';
import type { WorldFacts } from '../../../../../model/system/body';
import { SOLAR_ELEMENTS } from '../../../cloud';
import { purposeRng } from '../../../seed';
import type { IceLines, Ingredient } from '../../../types';
import { OCEAN_HEAT } from '../../processes';
import type { BodyStateValues } from '../../state';
import { chemistryOf } from '../chemistry';
import { emptyPast, type PastFacts } from '../past';
import { placeDeposits } from '../place';
import type { DepositInput, DepositRule } from '../rule';
import { hiddenNumber } from '../size';
import {
  BRINE_PHOSPHATE_BAND,
  IMPACT_ORE_CRATER_KM,
  LAYERED_MASS,
  REE_VOLCANIC_YEARS,
  URANIUM_WATER_YEARS,
  BIOMASS_P_BAND,
  NO_LAND_FACTOR,
} from './history';
import { DEPOSIT_RULES } from './index';
import {
  AIRLESS_ICE_LIMIT,
  COLD_POLES,
  LARGE_ICY_RADIUS,
  METHANE_AIR,
  NITROGEN_AIR,
  NITROGEN_FROST,
  UNDER_AIR_ICE_LIMIT,
} from './ices';
import { LIGHT_METAL_MAX_MASS, NEAR_WATER_LINE } from './rock';

const STAGE = createRng('rules');
const LINES: IceLines = { water: 2.7, ammonia: 5, carbonDioxide: 9, methane: 25 };
const NO_SCATTER = { phosphorus: 0, sulfur: 0, carbonToOxygen: 0, uranium: 0 };

const ruleOf = (id: string): DepositRule => {
  const r = DEPOSIT_RULES.find((x) => x.id === id);
  if (!r) throw new Error(`no rule ${id}`);
  return r;
};

interface Made {
  role?: DepositInput['role'];
  ingredients?: Record<Ingredient, number>;
  icy?: boolean;
  formedAt?: number;
  radiusKm?: number;
  mass?: number;
  temperature?: number;
  past?: Partial<PastFacts>;
  world?: Partial<WorldFacts>;
  values?: Partial<BodyStateValues>;
}

const VALUES: BodyStateValues = {
  melt: 'none',
  heat: 1,
  volcanic: false,
  tectonics: 'stagnant',
  water: 0,
  waterState: 'none',
  wetYears: 0,
  subsurfaceOcean: false,
  oxidising: false,
  air: {},
  airless: true,
  envelope: 0,
  surfaceTemperature: 250,
  runaway: false,
  life: 'none',
  lifeUnderIce: 'none',
  lifeResets: 0,
  impactsApplied: 0,
  polarIce: false,
  groundIce: false,
  lost: {},
  renewedAt: 0,
  craters: 0,
  clearedAt: 0,
  shownCraters: 0,
  bareCraters: 0,
  field: false,
  snowballSince: 0,
  snowballUntil: 0,
  snowballs: 0,
  overturnUntil: 0,
  overturns: 0,
  floodBasalt: false,
  plumes: false,
};

const WORLD: WorldFacts = {
  surface: 'cratered',
  temperature: 250,
  atmosphere: { pressure: 0, main: 'none', gases: {}, oxygen: false },
  ice: { polar: false, subsurface: false, global: false },
  ocean: 'none',
  volcanic: false,
  life: 'none',
  surfaceAge: 0,
  traits: [],
  ongoing: [],
};

/** A hand-made body: a stony asteroid unless told otherwise; stepped when `world` is given. */
function made(m: Made = {}, id = 'gen-b1'): DepositInput {
  const ingredients = m.ingredients ?? { iron: 0.3, rock: 0.7, water: 0, ices: 0, gas: 0 };
  const mass = m.mass ?? Object.values(ingredients).reduce((a, b) => a + b, 0);
  const radiusKm = m.radiusKm ?? 100;
  const formedAt = m.formedAt ?? 2;
  const stepped = m.world !== undefined;
  return {
    id,
    role: m.role ?? (stepped ? 'planet' : 'small-body'),
    fixed: {
      mass,
      ingredients,
      massKg: mass * 5.97e24,
      radiusKm,
      areaKm2: 4 * Math.PI * radiusKm ** 2,
      gravity: 1,
      icy: m.icy ?? false,
      formedAt,
      formedTime: 3e6,
      iceLines: LINES,
      temperature: m.temperature ?? 200,
      age: 4.6e9,
    },
    ...(stepped ? { world: { ...WORLD, ...m.world }, values: { ...VALUES, ...m.values } } : {}),
    chemistry: chemistryOf(SOLAR_ELEMENTS, LINES, formedAt, NO_SCATTER),
    past: { ...emptyPast(), ...m.past },
  };
}

const ICY = { iron: 0.1, rock: 0.3, water: 0.45, ices: 0.15, gas: 0 };
/** A comet far out (40 K), cold enough for every ice. */
const comet = (formedAt: number, more: Made = {}) =>
  made({ ingredients: ICY, icy: true, formedAt, radiusKm: 5, temperature: 40, ...more });
const icyMoon = (more: Made = {}) =>
  made({
    role: 'moon',
    ingredients: ICY,
    icy: true,
    formedAt: 6,
    radiusKm: 1300,
    mass: 0.02,
    temperature: 80,
    world: { surface: 'icy' },
    ...more,
    // Stage 6 left ice at its surface (S16c-14), unless told otherwise.
    values: { water: 1, waterState: 'ice', ...more.values },
  });
const rockyPlanet = (more: Made = {}) =>
  made({ ingredients: { iron: 0.3, rock: 0.7, water: 0, ices: 0, gas: 0 }, world: {}, ...more });
const co2World = (more: Made = {}) =>
  rockyPlanet({
    past: { volcanicYears: 1e9 },
    values: { air: { 'carbon-dioxide': 0.006 }, airless: false },
    temperature: 210,
    ...more,
  });
const moonlike = (more: Made = {}) =>
  rockyPlanet({ mass: 0.012, radiusKm: 1737, past: { melt: 'full' }, ...more });

/** The rules `id` reads, and theirs, in table order, made certain (odds 1). */
const certainReads = (id: string): DepositRule[] => {
  const need = new Set<string>();
  const add = (x: string) => {
    for (const r of ruleOf(x).reads ?? []) {
      if (need.has(r)) continue;
      need.add(r);
      add(r);
    }
  };
  add(id);
  return DEPOSIT_RULES.filter((r) => need.has(r.id)).map((r) => ({ ...r, odds: 1 }));
};
/**
 * A rule tried alone, after the rules it reads made certain, so a rule that depends on another's
 * deposit is tested on its own condition. Only its own deposits are returned.
 */
const alone = (id: string, input: DepositInput) =>
  placeDeposits(input, [...certainReads(id), ruleOf(id)], STAGE).filter((d) => d.rule === id);
const fires = (id: string, input: DepositInput) => {
  const r = ruleOf(id);
  const reads = r.reads ?? [];
  const placed = placeDeposits(input, certainReads(id), STAGE).filter((d) =>
    reads.includes(d.rule),
  );
  return r.applies(input) && r.when(input, placed);
};
const withPast = (past: Partial<PastFacts>, more: Made = {}) => rockyPlanet({ past, ...more });
const icyOcean = (past: Partial<PastFacts>) => icyMoon({ past });

/** Each rule: a body that meets its condition, and one that just misses it. */
const CASES: readonly [string, DepositInput, DepositInput][] = [
  ['bulk-water-ice', comet(30), comet(30, { icy: false })],
  [
    'polar-ice',
    rockyPlanet({ world: { ice: { polar: true, subsurface: false, global: false } } }),
    rockyPlanet(),
  ],
  [
    'ground-ice',
    rockyPlanet({ world: { ice: { polar: false, subsurface: true, global: false } } }),
    rockyPlanet(),
  ],
  ['co2-air', co2World(), co2World({ past: { volcanicYears: 0 } })],
  ['co2-ice', co2World(), co2World({ temperature: COLD_POLES + 1 })],
  ['co2-ices', comet(LINES.carbonDioxide), comet(LINES.water + 0.1)],
  ['methane', comet(LINES.methane), comet(LINES.methane - 0.1)],
  ['lean-ammonia', comet(LINES.ammonia), comet(LINES.ammonia - 0.1)],
  [
    'brine-ammonia',
    icyMoon({ past: { oceanUnderIce: true }, values: { heat: 2.9 * OCEAN_HEAT } }),
    icyMoon({ past: { oceanUnderIce: true }, values: { heat: 3 * OCEAN_HEAT } }),
  ],
  [
    'nitrogen-air',
    icyMoon({ values: { air: { nitrogen: NITROGEN_AIR, methane: 0.01 }, airless: false } }),
    icyMoon({ values: { air: { nitrogen: NITROGEN_AIR * 0.99, methane: 1 }, airless: false } }),
  ],
  [
    'methane-air',
    icyMoon({ values: { air: { nitrogen: 1.4, methane: METHANE_AIR }, airless: false } }),
    icyMoon({ values: { air: { nitrogen: 1.4, methane: METHANE_AIR * 0.99 }, airless: false } }),
  ],
  [
    'nitrogen-ice',
    comet(30, { radiusKm: LARGE_ICY_RADIUS, temperature: NITROGEN_FROST }),
    comet(30, { radiusKm: LARGE_ICY_RADIUS - 1, temperature: NITROGEN_FROST }),
  ],
  [
    'silicate-rock',
    rockyPlanet({ world: { surface: 'desert' } }),
    rockyPlanet({ world: { surface: 'ocean' } }),
  ],
  [
    'carbonaceous-rock',
    made({ formedAt: NEAR_WATER_LINE * LINES.water }),
    made({ formedAt: NEAR_WATER_LINE * LINES.water - 0.01 }),
  ],
  [
    'metal-core',
    made({ past: { melt: 'full', brokenCore: true } }),
    made({ past: { melt: 'full' } }),
  ],
  [
    'stripped-core',
    made({ world: {}, past: { melt: 'full', strippedMantle: true } }),
    made({ world: {}, past: { melt: 'full' } }),
  ],
  ['metal-grains', made(), made({ past: { melt: 'partial' } })],
  ['highland-crust', moonlike(), moonlike({ mass: LIGHT_METAL_MAX_MASS * 1.01 })],
  [
    'titanium-lava',
    moonlike({ past: { melt: 'full', lavaPlains: true } }),
    moonlike({ past: { melt: 'full', lavaPlains: false } }),
  ],
  ['nickel-sulfides', withPast({ hotLavas: true }), withPast({ hotLavas: false })],
  [
    'hydrothermal-sulfides',
    withPast({ volcanicYears: 1e9, wetYears: 1e9 }),
    withPast({ volcanicYears: 1e9, wetYears: 0 }),
  ],
  [
    'plate-sulfides',
    withPast({ everPlates: true, wetYears: 1e9 }),
    withPast({ everPlates: false, wetYears: 1e9 }),
  ],
  [
    'impact-sulfides',
    withPast({ impacts: [{ craterKm: IMPACT_ORE_CRATER_KM, time: 1e9, hotWater: false }] }),
    withPast({ impacts: [{ craterKm: IMPACT_ORE_CRATER_KM - 1, time: 1e9, hotWater: true }] }),
  ],
  [
    'core-platinum',
    made({ past: { melt: 'full', brokenCore: true } }),
    made({ past: { melt: 'full' } }),
  ],
  [
    'layered-platinum',
    withPast({ everPlates: true, volcanicYears: 1e9 }, { mass: LAYERED_MASS }),
    withPast({ everPlates: true, volcanicYears: 1e9 }, { mass: LAYERED_MASS * 0.99 }),
  ],

  [
    'lean-rare-earths',
    withPast({ melt: 'full', magmaOceanSlow: true }),
    withPast({ melt: 'full', magmaOceanSlow: false }),
  ],
  [
    'rich-rare-earths',
    co2World({ past: { volcanicYears: REE_VOLCANIC_YEARS } }),
    co2World({ past: { volcanicYears: REE_VOLCANIC_YEARS * 0.99 } }),
  ],
  [
    'lean-uranium',
    withPast({ melt: 'full', magmaOceanSlow: true }),
    withPast({ melt: 'full', magmaOceanSlow: false }),
  ],
  [
    'rich-uranium',
    withPast({ everPlates: true, oxidisingYears: URANIUM_WATER_YEARS }),
    withPast({ everPlates: true, oxidisingYears: URANIUM_WATER_YEARS * 0.99 }),
  ],
  ['volcanic-phosphate', withPast({ volcanicYears: 1e6 }), withPast({ volcanicYears: 0 })],
  [
    'carbonatite-phosphate',
    co2World({ past: { volcanicYears: REE_VOLCANIC_YEARS } }),
    co2World({ past: { volcanicYears: REE_VOLCANIC_YEARS * 0.99 } }),
  ],
  [
    'brine-phosphate',
    icyOcean({ oceanUnderIce: true, oceanOnRock: true }),
    icyOcean({ oceanUnderIce: true, oceanOnRock: false }),
  ],
  [
    'life-phosphate',
    withPast({ life: 'simple', shallowSeas: true }, { world: { surface: 'continental' } }),
    withPast({ life: 'simple', shallowSeas: false }, { world: { surface: 'continental' } }),
  ],
  [
    // The life today, on a world of no land (S16c-31).
    'biomass-phosphate',
    rockyPlanet({ world: { surface: 'ocean', ocean: 'surface', life: 'simple' } }),
    rockyPlanet({ world: { surface: 'continental', ocean: 'surface', life: 'simple' } }),
  ],
  [
    'dry-basin-salts',
    withPast({ wetYears: 1e9, dried: 'lost' }, { world: { surface: 'desert' } }),
    withPast({ wetYears: 1e9, dried: 'no' }, { world: { surface: 'desert' } }),
  ],
  ['brine-salts', icyOcean({ oceanUnderIce: true }), icyOcean({ oceanUnderIce: false })],
];

/** Every row of the deposit rules' three tables (S16-11), the last "Concentrated by a body's
 *  history". */
const TABLE_ROWS = [
  'bulk-water-ice',
  'polar-ice',
  'ground-ice',
  'co2-air',
  'co2-ice',
  'methane',
  'lean-ammonia',
  'brine-ammonia',
  'nitrogen-air',
  'methane-air',
  'nitrogen-ice',
  'silicate-rock',
  'carbonaceous-rock',
  'metal-core',
  'stripped-core',
  'metal-grains',
  'highland-crust',
  'titanium-lava',
  'nickel-sulfides',
  'hydrothermal-sulfides',
  'plate-sulfides',
  'impact-sulfides',
  'core-platinum',
  'layered-platinum',
  'lean-rare-earths',
  'rich-rare-earths',
  'lean-uranium',
  'rich-uranium',
  'volcanic-phosphate',
  'carbonatite-phosphate',
  'brine-phosphate',
  'life-phosphate',
  'biomass-phosphate',
  'dry-basin-salts',
  'brine-salts',
];
/** Rows the tables give as "always": they draw nothing for the odds (S16-19). */
const ALWAYS = [
  'biomass-phosphate',
  'bulk-water-ice',
  'polar-ice',
  'ground-ice',
  'co2-air',
  'co2-ice',
  'co2-ices',
  'lean-ammonia',
  'nitrogen-air',
  'methane-air',
  'silicate-rock',
  'carbonaceous-rock',
  'metal-core',
  'stripped-core',
  'metal-grains',
  'core-platinum',
  'lean-uranium',
];

describe('the deposit tables', () => {
  it('have a rule for every row, with unique kebab-case ids', () => {
    const ids = DEPOSIT_RULES.map((r) => r.id);
    for (const row of TABLE_ROWS) expect(ids, row).toContain(row);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    // Every rule has a case below.
    expect(CASES.map(([id]) => id).sort()).toEqual([...ids].sort());
  });

  it('place nitrogen by its own pressure in the air, always, on rocky and icy bodies (S16b-60, S16b-64)', () => {
    const world = (nitrogen: number, more: Made = {}) =>
      rockyPlanet({
        past: { volcanicYears: 1e9 },
        values: { air: { 'carbon-dioxide': 17, nitrogen }, airless: false },
        ...more,
      });
    const venus = world(3.2, { temperature: 1500, world: { surface: 'molten' } });
    for (const input of [world(NITROGEN_AIR), world(2.5), venus]) {
      const [n, ...rest] = alone('nitrogen-air', input);
      expect(rest).toEqual([]);
      const share = input.values!.air.nitrogen! / (17 + input.values!.air.nitrogen!);
      // Its true share of the air, not cut to the band, and its own part of the column.
      expect(n!.concentration).toBeCloseTo(share, 12);
      expect(n!.tonnes / alone('co2-air', input)[0]!.tonnes).toBeCloseTo(
        input.values!.air.nitrogen! / 17,
        9,
      );
    }
    // Not a trace in thick air.
    expect(fires('nitrogen-air', world(NITROGEN_AIR * 0.99))).toBe(false);
    // Titan's, and wherever the air came from; it rests on volcanoes only if there were any.
    const titan = icyMoon({ values: { air: { nitrogen: 1.4, methane: 0.08 }, airless: false } });
    const quiet = world(2.5, { past: { volcanicYears: 0 } });
    expect(fires('nitrogen-air', titan)).toBe(true);
    expect(fires('nitrogen-air', quiet)).toBe(true);
    const { rests } = ruleOf('nitrogen-air');
    if (typeof rests !== 'function') throw new Error('nitrogen-air rests on the input');
    expect(rests(venus)).toEqual(['volcanicYears']);
    expect(rests(quiet)).toEqual([]);
    // Nor on a body that doesn't keep its air.
    expect(fires('nitrogen-air', world(2.5, { values: { airless: true } }))).toBe(false);
    expect(fires('co2-air', quiet)).toBe(false);
  });

  it('place methane by its own pressure in the air, always, like nitrogen (S16c-16)', () => {
    const titan = (methane: number, more: Partial<BodyStateValues> = {}) =>
      icyMoon({ values: { air: { nitrogen: 1.4, methane }, airless: false, ...more } });
    const [m, ...rest] = alone('methane-air', titan(0.07));
    expect(rest).toEqual([]);
    expect(m!.material).toBe('methane');
    expect(m!.setting).toBe('atmosphere');
    expect(m!.concentration).toBeCloseTo(0.07 / 1.47, 12);
    // Its own part of the column: the nitrogen's tonnes times their pressures' ratio.
    expect(m!.tonnes / alone('nitrogen-air', titan(0.07))[0]!.tonnes).toBeCloseTo(0.07 / 1.4, 9);
    expect(fires('methane-air', titan(METHANE_AIR * 0.99))).toBe(false);
    expect(fires('methane-air', titan(0.07, { airless: true }))).toBe(false);
  });

  it('place no surface or body ice on a body warmer today than the ice stays at', () => {
    // [rule, its case's body, the ice whose limit it reads]: one degree over it, it misses.
    const ICE_OF: readonly [string, keyof typeof AIRLESS_ICE_LIMIT][] = [
      ['bulk-water-ice', 'water'],
      ['co2-ices', 'carbonDioxide'],
      ['methane', 'methane'],
      ['lean-ammonia', 'ammonia'],
      ['brine-ammonia', 'ammonia'],
      ['nitrogen-ice', 'nitrogen'],
    ];
    for (const [id, ice] of ICE_OF) {
      const yes = CASES.find(([c]) => c === id)![1];
      const at = (t: number) => ({ ...yes, fixed: { ...yes.fixed, temperature: t } });
      expect(fires(id, at(AIRLESS_ICE_LIMIT[ice])), id).toBe(true);
      expect(fires(id, at(AIRLESS_ICE_LIMIT[ice] + 1)), id).toBe(false);
    }
    // A thick atmosphere holds the vapour back: Titan's methane at 94 K, not on an airless body.
    const titan = (air: boolean) =>
      icyMoon({
        temperature: 94,
        formedAt: LINES.methane,
        values: air ? { air: { nitrogen: 1.45, methane: 0.08 }, airless: false } : {},
      });
    expect(fires('methane', titan(true))).toBe(true);
    expect(fires('methane', titan(false))).toBe(false);
    expect(UNDER_AIR_ICE_LIMIT.methane).toBeGreaterThan(94);
    // A stepped body's water ice is what stage 6 left frozen at its surface (S16c-14), whatever
    // its temperature: a large moon whose vapour can't escape keeps it warm; one that lost it, or
    // whose ice melted, has none.
    const moon = (t: number, values: Partial<BodyStateValues>) =>
      icyMoon({ temperature: t, values });
    expect(fires('bulk-water-ice', moon(200, { water: 1, waterState: 'ice' }))).toBe(true);
    expect(fires('bulk-water-ice', moon(120, { water: 0, waterState: 'none' }))).toBe(false);
    expect(fires('bulk-water-ice', moon(300, { water: 1, waterState: 'liquid' }))).toBe(false);
    // Its other ices keep their limits, and go once stage 6 has taken all its `ices` (S16c-5).
    const co2 = icyMoon({ formedAt: LINES.carbonDioxide + 1, temperature: 60 });
    expect(fires('co2-ices', co2)).toBe(true);
    const gone = { ...co2, fixed: { ...co2.fixed, ingredients: { ...ICY, ices: 0 } } };
    expect(fires('co2-ices', { ...gone, values: { ...co2.values!, lost: { ices: 0.15 } } })).toBe(
      false,
    );
  });

  it.each(CASES)('%s: fires when its condition holds, not when it just misses', (id, yes, no) => {
    expect(fires(id, yes)).toBe(true);
    expect(fires(id, no)).toBe(false);
    const placed = (input: DepositInput) =>
      Array.from({ length: 50 }, (_, k) => alone(id, { ...input, id: `gen-b${k}` })).flat();
    expect(placed(no)).toEqual([]);
    const yesPlaced = placed(yes);
    expect(yesPlaced.length).toBeGreaterThan(0);
    const r = ruleOf(id);
    for (const d of yesPlaced) {
      expect(d.rule).toBe(id);
      expect(d.material).toBe(r.material);
      expect(d.concentration).toBeGreaterThan(0);
      expect(d.concentration).toBeLessThanOrEqual(1);
      expect(Number.isFinite(d.tonnes) && d.tonnes > 0, `${id} tonnes ${d.tonnes}`).toBe(true);
      expect(DEPOSIT_BANDS[d.material][d.grade], id).toBeDefined();
    }
  });

  it('give layered platinum to an evolved crust, not to any slowly frozen magma ocean (step 7)', () => {
    const ocean = { melt: 'full', magmaOceanSlow: true, volcanicYears: 1e9 } as const;
    expect(fires('layered-platinum', withPast(ocean, { mass: 1 }))).toBe(false);
    expect(fires('layered-platinum', withPast({ ...ocean, everPlates: true }, { mass: 1 }))).toBe(
      true,
    );
    expect(fires('layered-platinum', withPast({ everPlates: true }, { mass: 1 }))).toBe(false);
  });

  it('make hydrothermal sulfides lean only (step 7)', () => {
    const input = withPast({ volcanicYears: 1e9, wetYears: 1e9 });
    const placed = Array.from({ length: 200 }, (_, k) =>
      alone('hydrothermal-sulfides', { ...input, id: `gen-b${k}` }),
    ).flat();
    expect(placed.length).toBeGreaterThan(20);
    expect(placed.every((d) => d.grade === 'lean')).toBe(true);
  });

  it('draw nothing for the odds where the table says "always"', () => {
    for (const id of ALWAYS) expect(ruleOf(id).odds, id).toBe(1);
    for (const r of DEPOSIT_RULES) {
      if (!ALWAYS.includes(r.id)) expect(r.odds, r.id).not.toBe(1);
    }
    // Lean ammonia's hidden number is the first draw of its stream: nothing went to the odds.
    const input = comet(LINES.ammonia);
    const [d] = placeDeposits(input, [ruleOf('lean-ammonia')], STAGE);
    const stream = fork(purposeRng(STAGE, input.id, 'deposit'), 'lean-ammonia');
    expect(d!.concentration).toBe(hiddenNumber(DEPOSIT_BANDS.ammonia.lean!, 1, stream));
    // Every "always" rule places on every body that meets it.
    for (const [id, yes] of CASES) {
      if (!ALWAYS.includes(id)) continue;
      for (let k = 0; k < 20; k++) {
        expect(alone(id, { ...yes, id: `gen-b${k}` }), id).toHaveLength(1);
      }
    }
  });

  it('scale methane’s odds and carbonaceous rock’s carbon by C/O (S16-6)', () => {
    const at = (co: number, input: DepositInput): DepositInput => ({
      ...input,
      chemistry: {
        ...input.chemistry,
        elements: { ...input.chemistry.elements, carbonToOxygen: co },
      },
    });
    const methane = ruleOf('methane');
    const odds = (co: number) => (methane.odds as (i: DepositInput) => number)(at(co, comet(30)));
    expect(odds(1)).toBeCloseTo(0.7, 12);
    expect(odds(1.2)).toBeGreaterThan(odds(1));
    expect(odds(3)).toBeLessThanOrEqual(0.95);
    const carbon = ruleOf('carbonaceous-rock');
    const asteroid = made({ formedAt: 2.5 });
    expect(carbon.scale!(at(1.4, asteroid), 'bulk')).toBeGreaterThan(
      carbon.scale!(at(0.8, asteroid), 'bulk'),
    );
  });

  it('give small bodies their deposits: comets their ices, asteroids rock and metal', () => {
    const kinds = (input: DepositInput) =>
      new Set(placeDeposits(input, DEPOSIT_RULES, STAGE).map((d) => d.rule));
    const far = kinds(comet(30));
    for (const id of ['bulk-water-ice', 'co2-ices', 'lean-ammonia', 'carbonaceous-rock']) {
      expect(far, id).toContain(id);
    }
    expect(kinds(made())).toEqual(new Set(['silicate-rock', 'metal-grains']));
    expect(kinds(made({ formedAt: 2.5 }))).toEqual(new Set(['carbonaceous-rock']));
    expect(kinds(made({ past: { melt: 'full', brokenCore: true } }))).toEqual(
      new Set(['metal-core', 'core-platinum']),
    );
    expect(kinds(made({ past: { melt: 'full' } }))).toEqual(new Set(['silicate-rock']));
    // A small moon reads as a small body.
    expect(kinds(made({ role: 'small-moon' }))).toEqual(new Set(['silicate-rock', 'metal-grains']));
  });

  it('read an unlayered icy body’s dirty ice as rock within reach (S16c-13)', () => {
    const kinds = (input: DepositInput) =>
      new Set(placeDeposits(input, DEPOSIT_RULES, STAGE).map((d) => d.rule));
    const mixed = icyMoon({ values: { layering: 'mixed' } });
    expect(kinds(mixed)).toContain('carbonaceous-rock');
    expect(kinds(mixed)).not.toContain('silicate-rock');
    const [carbon] = placeDeposits(mixed, [ruleOf('carbonaceous-rock')], STAGE);
    expect([carbon!.grade, carbon!.setting]).toEqual(['bulk', 'crust']);
    // Formed inside the water line: silicate rock instead.
    const inner = icyMoon({ formedAt: 2, values: { layering: 'mixed' } });
    expect(kinds(inner)).toContain('silicate-rock');
    expect(kinds(inner)).not.toContain('carbonaceous-rock');
    // A separated one's rock is under its ice; and dirty ice under an ocean is out of reach.
    for (const layering of ['partial', 'layered'] as const) {
      const k = kinds(icyMoon({ values: { layering } }));
      expect(k.has('carbonaceous-rock') || k.has('silicate-rock'), layering).toBe(false);
    }
    const sea = icyMoon({ values: { layering: 'mixed' }, world: { surface: 'ocean' } });
    expect(kinds(sea).has('carbonaceous-rock')).toBe(false);
  });

  it('keep each rule’s draws when another rule is removed (S16-17)', () => {
    const input = comet(30, { radiusKm: 1200, temperature: 40 });
    const all = placeDeposits(input, DEPOSIT_RULES, STAGE);
    const without = placeDeposits(
      input,
      DEPOSIT_RULES.filter((r) => r.id !== 'methane'),
      STAGE,
    );
    expect(without).toEqual(all.filter((d) => d.rule !== 'methane'));
  });
});

describe('the concentrated deposits (S16-11, step 5)', () => {
  const ratio = (
    input: DepositInput,
    element: keyof DepositInput['chemistry']['elements'],
    value: number,
  ): DepositInput => ({
    ...input,
    chemistry: {
      ...input.chemistry,
      elements: { ...input.chemistry.elements, [element]: value },
    },
  });
  const oddsOf = (id: string, input: DepositInput) =>
    (ruleOf(id).odds as (i: DepositInput) => number)(input);
  const many = (id: string, input: DepositInput, n = 400) =>
    Array.from({ length: n }, (_, k) => alone(id, { ...input, id: `gen-b${k}` })).flat();

  it('see only the deposits of the rules they read, placed before them on the body', () => {
    const slow = withPast({ melt: 'full', magmaOceanSlow: true });
    // With every rule, lean uranium follows rare earths, never comes without them.
    for (let k = 0; k < 200; k++) {
      const rules = placeDeposits({ ...slow, id: `gen-b${k}` }, DEPOSIT_RULES, STAGE).map(
        (d) => d.rule,
      );
      expect(rules.includes('lean-uranium'), `gen-b${k}`).toBe(rules.includes('lean-rare-earths'));
    }
    // The table puts every rule after those it reads; a table that doesn't is refused.
    const uranium = ruleOf('lean-uranium');
    expect(() => placeDeposits(slow, [uranium, ruleOf('lean-rare-earths')], STAGE)).toThrow(
      /reads lean-rare-earths/,
    );
    // A rule it doesn't read is not shown to it, even if placed before it.
    const seen: string[][] = [];
    const spy: DepositRule = {
      ...uranium,
      id: 'spy',
      when: (_i, placed) => {
        seen.push(placed.map((d) => d.rule));
        return false;
      },
    };
    placeDeposits(
      slow,
      [ruleOf('silicate-rock'), { ...ruleOf('lean-rare-earths'), odds: 1 }, spy],
      STAGE,
    );
    expect(seen).toEqual([['lean-rare-earths']]);
  });

  it('keep a dependent rule’s draws when an unrelated rule is removed (S16-17)', () => {
    const input = co2World({
      past: { volcanicYears: REE_VOLCANIC_YEARS, everPlates: true, wetYears: 3e9 },
    });
    for (let k = 0; k < 100; k++) {
      const body = { ...input, id: `gen-b${k}` };
      const all = placeDeposits(body, DEPOSIT_RULES, STAGE);
      const without = placeDeposits(
        body,
        DEPOSIT_RULES.filter((r) => r.id !== 'plate-sulfides'),
        STAGE,
      );
      expect(without).toEqual(all.filter((d) => d.rule !== 'plate-sulfides'));
    }
  });

  it('give rich uranium by lean uranium too, then oxidising water', () => {
    const slow = { melt: 'full', magmaOceanSlow: true } as const;
    const yes = withPast({ ...slow, oxidisingYears: URANIUM_WATER_YEARS });
    expect(fires('rich-uranium', yes)).toBe(true);
    expect(fires('rich-uranium', withPast({ oxidisingYears: URANIUM_WATER_YEARS }))).toBe(false);
    // In the beds of vanished seas once the water has gone.
    const dried = withPast({ ...slow, oxidisingYears: URANIUM_WATER_YEARS, dried: 'lost' });
    expect(new Set(many('rich-uranium', dried).map((d) => d.setting))).toEqual(new Set(['basin']));
    expect(new Set(many('rich-uranium', yes).map((d) => d.setting))).toEqual(new Set(['crust']));
  });

  it('keep phosphorus in brine inside its own band', () => {
    const placed = many('brine-phosphate', icyOcean({ oceanUnderIce: true, oceanOnRock: true }));
    expect(placed.length).toBeGreaterThan(200);
    for (const d of placed) {
      expect(d.concentration).toBeGreaterThanOrEqual(BRINE_PHOSPHATE_BAND[0]);
      expect(d.concentration).toBeLessThanOrEqual(BRINE_PHOSPHATE_BAND[1]);
      expect(d.concentration).toBeLessThan(DEPOSIT_BANDS.phosphate.lean![0]);
    }
  });

  it('scale sulfide, uranium and phosphate by the body’s ratios, odds at most 0.95 (S16-6)', () => {
    const lavas = withPast({ hotLavas: true });
    expect(oddsOf('nickel-sulfides', lavas)).toBeCloseTo(0.4, 12);
    expect(oddsOf('nickel-sulfides', ratio(lavas, 'sulfur', 2))).toBeCloseTo(0.8, 12);
    expect(oddsOf('hydrothermal-sulfides', ratio(lavas, 'sulfur', 9))).toBe(0.95);
    const wet = withPast({ everPlates: true, oxidisingYears: URANIUM_WATER_YEARS });
    expect(oddsOf('rich-uranium', ratio(wet, 'uranium', 2))).toBeCloseTo(0.6, 12);
    expect(oddsOf('rich-uranium', ratio(wet, 'uranium', 5))).toBe(0.95);
    const volcanic = withPast({ volcanicYears: 1e9 });
    expect(oddsOf('volcanic-phosphate', ratio(volcanic, 'phosphorus', 3))).toBe(0.95);
    expect(ruleOf('lean-uranium').scale!(ratio(wet, 'uranium', 2), 'lean')).toBe(2);
    for (const id of ['volcanic-phosphate', 'carbonatite-phosphate', 'brine-phosphate']) {
      expect(ruleOf(id).scale!(ratio(volcanic, 'phosphorus', 1.7), 'lean'), id).toBe(1.7);
    }
    expect(ruleOf('life-phosphate').scale!(ratio(volcanic, 'phosphorus', 0.5), 'rich')).toBe(0.5);
    // Rows the table gives without a ratio keep their odds.
    expect(ruleOf('plate-sulfides').odds).toBe(0.8);
    expect(ruleOf('impact-sulfides').odds).toBe(0.15);
  });

  it('try impact sulfides once per large crater, each on its own stream', () => {
    const crater = (craterKm: number, time: number) => ({ craterKm, time, hotWater: false });
    const three = withPast({ impacts: [crater(150, 1e9), crater(50, 2e9), crater(300, 3e9)] });
    expect(ruleOf('impact-sulfides').each!(three).map((i) => i.craterKm)).toEqual([150, 300]);
    // Tonnes as the crater's width, to tell the deposits apart (the size is drawn last).
    const marked: DepositRule = {
      ...ruleOf('impact-sulfides'),
      tonnes: (_i, _rng, instance) => instance!.craterKm!,
    };
    const run = (input: DepositInput) => placeDeposits(input, [marked], STAGE);
    let most = 0;
    for (let k = 0; k < 400; k++) most = Math.max(most, run({ ...three, id: `gen-b${k}` }).length);
    expect(most).toBe(2);
    // The first crater's deposit is the same whether or not the others are there.
    const one = withPast({ impacts: [crater(150, 1e9)] });
    for (let k = 0; k < 200; k++) {
      const a = run({ ...one, id: `gen-b${k}` });
      const b = run({ ...three, id: `gen-b${k}` }).filter((d) => d.tonnes === 150);
      expect(b).toEqual(a);
    }
  });

  it('read life at its most: a dead world keeps its phosphate (S16-2)', () => {
    const dead = withPast(
      { life: 'oxygen-making', shallowSeas: true, wetYears: 3e9, dried: 'lost' },
      { world: { surface: 'desert', life: 'none' } },
    );
    expect(fires('life-phosphate', dead)).toBe(true);
    expect(fires('dry-basin-salts', dead)).toBe(true);
    // A sea that leaves land dries in some basins even while the world is wet.
    const wet = withPast({ wetYears: 3e9 }, { world: { surface: 'continental' } });
    expect(fires('dry-basin-salts', wet)).toBe(true);
    expect(
      fires('dry-basin-salts', withPast({ wetYears: 3e9 }, { world: { surface: 'desert' } })),
    ).toBe(false);
  });

  it('take phosphate from living seas without land, lean and poorer than plankton (S16c-31)', () => {
    const [d] = alone(
      'biomass-phosphate',
      rockyPlanet({ world: { surface: 'ocean', ocean: 'surface', life: 'complex' } }),
    );
    expect(d).toMatchObject({ material: 'phosphate', grade: 'lean', setting: 'ocean' });
    expect(d!.concentration).toBeLessThanOrEqual(BIOMASS_P_BAND[1] * NO_LAND_FACTOR);
    expect(d!.concentration).toBeGreaterThan(0);
    const dead = rockyPlanet({ world: { surface: 'ocean', ocean: 'surface' } });
    expect(fires('biomass-phosphate', dead)).toBe(false);
  });

  it('give salts to a small body once warm and wet inside, not a dry one', () => {
    const wetInside = comet(LINES.water + 0.5, { past: { melt: 'partial' } });
    expect(fires('brine-salts', wetInside)).toBe(true);
    expect(fires('brine-salts', comet(LINES.water + 0.5))).toBe(false);
    expect(fires('brine-salts', made({ past: { melt: 'partial' } }))).toBe(false);
    for (const d of many('brine-salts', wetInside, 50)) expect(d.setting).toBe('body');
  });
});
