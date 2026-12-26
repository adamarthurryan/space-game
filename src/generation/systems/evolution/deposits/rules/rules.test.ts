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
import { DEPOSIT_RULES } from './index';
import { COLD_POLES, LARGE_ICY_RADIUS, NITROGEN_FROST, THICK_AIR } from './ices';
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
  lifeUnderIce: false,
  impactsApplied: 0,
  polarIce: false,
  groundIce: false,
};

const WORLD: WorldFacts = {
  surface: 'cratered',
  temperature: 250,
  atmosphere: { pressure: 0, main: 'none', oxygen: false },
  ice: { polar: false, subsurface: false, global: false },
  ocean: 'none',
  volcanic: false,
  life: 'none',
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
const comet = (formedAt: number, more: Made = {}) =>
  made({ ingredients: ICY, icy: true, formedAt, radiusKm: 5, ...more });
const icyMoon = (more: Made = {}) =>
  made({
    role: 'moon',
    ingredients: ICY,
    icy: true,
    formedAt: 6,
    radiusKm: 1300,
    mass: 0.02,
    world: { surface: 'icy' },
    ...more,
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

const fires = (id: string, input: DepositInput) => {
  const r = ruleOf(id);
  return r.applies(input) && r.when(input);
};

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
    icyMoon({ values: { air: { nitrogen: THICK_AIR, methane: 0.01 }, airless: false } }),
    icyMoon({ values: { air: { nitrogen: THICK_AIR * 0.98 }, airless: false } }),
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
  ['metal-grains', made(), made({ past: { melt: 'partial' } })],
  ['highland-crust', moonlike(), moonlike({ mass: LIGHT_METAL_MAX_MASS * 1.01 })],
  [
    'titanium-lava',
    moonlike({ past: { melt: 'full', lavaPlains: true } }),
    moonlike({ past: { melt: 'full', lavaPlains: false } }),
  ],
];

/** Every row of the deposit rules' "Ices and gases" and "Rock and metal" tables (S16-11). */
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
  'nitrogen-ice',
  'silicate-rock',
  'carbonaceous-rock',
  'metal-core',
  'metal-grains',
  'highland-crust',
  'titanium-lava',
];
/** Rows the tables give as "always": they draw nothing for the odds (S16-19). */
const ALWAYS = [
  'bulk-water-ice',
  'polar-ice',
  'ground-ice',
  'co2-air',
  'co2-ice',
  'co2-ices',
  'lean-ammonia',
  'silicate-rock',
  'carbonaceous-rock',
  'metal-core',
  'metal-grains',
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

  it.each(CASES)('%s: fires when its condition holds, not when it just misses', (id, yes, no) => {
    expect(fires(id, yes)).toBe(true);
    expect(fires(id, no)).toBe(false);
    const placed = (input: DepositInput) =>
      Array.from({ length: 50 }, (_, k) =>
        placeDeposits({ ...input, id: `gen-b${k}` }, [ruleOf(id)], STAGE),
      ).flat();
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
        const out = placeDeposits({ ...yes, id: `gen-b${k}` }, [ruleOf(id)], STAGE);
        expect(out, id).toHaveLength(1);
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
      new Set(['metal-core']),
    );
    expect(kinds(made({ past: { melt: 'full' } }))).toEqual(new Set(['silicate-rock']));
    // A small moon reads as a small body.
    expect(kinds(made({ role: 'small-moon' }))).toEqual(new Set(['silicate-rock', 'metal-grains']));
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
