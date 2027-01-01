import { describe, expect, it } from 'vitest';
import { RAW_MATERIAL_IDS, rawMaterials } from '../../foundation/content/materials';
import type { RawMaterialId } from '../../foundation/content/materials';
import {
  MAJOR_MASS_THRESHOLD_KG,
  MAX_CRATER_RADII,
  ONGOING_PROCESSES,
  SURFACE_TYPES,
  WORLD_TRAITS,
  type Deposit,
  type DepositGrade,
  type WorldFacts,
} from '../../model/system/body';
import {
  airClassOf,
  CONCENTRATED,
  detailStatistics,
  detailText,
  profileOf,
  profilesOf,
  quintilesOf,
  systemRecordOf,
  systemRecords,
  type WorldRecord,
} from './detailStats';
import { COVER_FULL_DEPTH } from './evolution/processes';
import {
  SOLAR_MATERIALS,
  SOLAR_MOONS,
  SOLAR_PLANETS,
  SOLAR_SURFACES,
  solarSystemRecord,
} from './solarReference';
import type { MoonFacts, PlanetFacts, SmallBodyFacts } from '../../model/system/record';

const noMass = { iron: 0, rock: 0, water: 0, ices: 0, gas: 0 };
const dep = (material: RawMaterialId, grade: DepositGrade): Deposit => ({
  material,
  grade,
  concentration: 0.05,
  tonnes: 1e9,
  rarity: 0.5,
  setting: 'crust',
  rule: 'test',
});
const world = (facts: Partial<WorldFacts> = {}): WorldFacts => ({
  surface: 'cratered',
  seed: 1,
  temperature: 300,
  atmosphere: { pressure: 0, main: 'none', gases: {}, oxygen: false },
  ice: { polar: false, subsurface: false, global: false },
  ocean: 'none',
  volcanic: false,
  life: 'none',
  field: null,
  onceMolten: null,
  surfaceAge: 0,
  traits: [],
  ongoing: [],
  ...facts,
});
const planet = (n: number, facts: Partial<PlanetFacts> = {}): PlanetFacts => ({
  id: `p${n}`,
  name: `P ${n}`,
  kind: 'rocky',
  mass: { ...noMass, rock: 1 },
  radius: 1,
  a: n,
  temperature: 300,
  locked: false,
  envelope: 0,
  world: world(),
  runaway: false,
  deposits: [],
  ...facts,
});
const moon = (
  n: number,
  planetId: string,
  origin: MoonFacts['origin'],
  facts: Partial<MoonFacts> = {},
): MoonFacts => ({
  id: `${planetId}-m${n}`,
  name: `M ${n}`,
  planetId,
  origin,
  mass: { ...noMass, rock: 0.01 },
  radius: 500,
  a: 10 * n,
  deposits: [],
  ...facts,
});
const smallBody = (deposits: Deposit[]): SmallBodyFacts => ({
  id: 'a1',
  name: 'A-1',
  group: 'inner-belt',
  class: 'asteroid',
  mass: { ...noMass, iron: 1e-6 },
  radius: 50,
  a: 2.5,
  e: 0.1,
  melt: 'full',
  brokenCore: true,
  deposits,
});

const icyMoon = (facts: Partial<WorldFacts> = {}) =>
  world({ surface: 'cratered-ice', traits: ['unlayered'], ...facts });

const giant = planet(2, {
  kind: 'gas-giant',
  world: world({
    surface: 'gaseous',
    atmosphere: { main: 'hydrogen', gases: {}, oxygen: false },
  }),
});
const handMade = {
  planets: [
    planet(1, { deposits: [dep('silicate-rock', 'bulk'), dep('sulfide-ore', 'lean')] }),
    giant,
  ],
  moons: [
    moon(1, 'p2', 'disk', { world: icyMoon(), radius: 300 }),
    moon(2, 'p2', 'disk', { world: icyMoon({ traits: ['unlayered', 'dark-trailing'] }) }),
    moon(3, 'p2', 'disk', {
      world: icyMoon({ traits: ['dark-trailing', 'unlayered'] }),
      radius: 2500,
    }),
    moon(4, 'p2', 'capture', { radius: 20, deposits: [dep('carbonaceous-rock', 'bulk')] }),
    moon(5, 'p1', 'impact', {
      world: world({
        atmosphere: { pressure: 0.05, main: 'nitrogen', gases: { nitrogen: 0.05 }, oxygen: false },
      }),
      radius: 1500,
    }),
  ],
  smallBodies: [smallBody([dep('iron-nickel', 'rich'), dep('platinum-ore', 'rich')])],
};

describe('quintiles', () => {
  it('are nearest-rank values, with the mean', () => {
    expect(quintilesOf([5, 1, 4, 2, 3])).toEqual({
      min: 1,
      p20: 1,
      p40: 2,
      p60: 3,
      p80: 4,
      max: 5,
      mean: 3,
    });
    const q = quintilesOf(Array.from({ length: 10 }, (_, k) => k + 1));
    expect([q.p20, q.p40, q.p60, q.p80]).toEqual([2, 4, 6, 8]);
    expect(quintilesOf([]).max).toBe(0);
  });
});

describe('a system record', () => {
  const record = systemRecordOf(handMade);

  it('counts moons by origin per planet, and stepped moons apart', () => {
    expect(record.planets[1]!.moons).toEqual({ disk: 3, impact: 0, capture: 1 });
    expect(record.planets[1]!.steppedMoons).toEqual({ disk: 3, impact: 0, capture: 0 });
    expect(record.planets[0]!.moons).toEqual({ disk: 0, impact: 1, capture: 0 });
    expect(record.moons).toHaveLength(4);
    expect(record.smallMoons).toBe(1);
  });

  it('reads materials without and with the small bodies', () => {
    const { planetsAndMoons, all } = record.materials;
    expect(planetsAndMoons['sulfide-ore']).toBe('lean');
    expect(planetsAndMoons['carbonaceous-rock']).toBe('bulk');
    expect(planetsAndMoons['iron-nickel']).toBe('none');
    expect(all['iron-nickel']).toBe('rich');
    expect(all['platinum-ore']).toBe('rich');
    const s = detailStatistics([record]);
    const row = (label: string) => s.perSystem.rows.find((r) => r.label === label)!;
    expect(row('materials, planets+moons').q.max).toBe(3);
    expect(row('materials, all bodies').q.max).toBe(5);
    const rich = s.perSystem.rows.filter((r) => r.label === '  rich');
    expect(rich.map((r) => r.q.max)).toEqual([0, 2]);
    const iron = s.materials.rows.find((r) => r.label === 'iron-nickel')!;
    expect(iron.shares).toEqual([0, 0, 1, 1]);
    // Ungraded materials have no rich share.
    expect(s.materials.rows.find((r) => r.label === 'salts')!.shares[1]).toBeNull();
  });

  it('shares materials over the planets and stepped moons themselves', () => {
    const s = detailStatistics([record]);
    const sulfide = s.bodyMaterials.rows.find((r) => r.label === 'sulfide ore')!;
    expect(s.bodyMaterials.counts).toEqual([2, 2, 2, 4, 4, 4]);
    expect(sulfide.shares).toEqual([0.5, 0.5, 0, 0, 0, 0]);
    // The metal asteroid isn't a planet or a moon.
    expect(s.richTogether.rows[0]!.shares).toEqual([1, 1]);
    const five = CONCENTRATED.map((m) => dep(m, 'rich'));
    const rich = detailStatistics([
      systemRecordOf({ ...handMade, planets: [planet(1, { deposits: five }), giant] }),
    ]);
    expect(rich.richTogether.rows[5]).toEqual({ label: '5 of 5', shares: [0.5, 0] });
  });

  it('classes air', () => {
    expect(airClassOf(giant.world)).toBe('envelope');
    expect(airClassOf(world())).toBe('none');
    expect(record.moons[3]!.air).toBe('thin');
    expect(
      airClassOf(
        world({ atmosphere: { pressure: 0.1, main: 'nitrogen', gases: {}, oxygen: false } }),
      ),
    ).toBe('thick');
  });
});

describe('profiles', () => {
  const base: WorldRecord = {
    surface: 'cratered-ice',
    traits: [],
    ongoing: [],
    air: 'none',
    mainGas: 'none',
    ocean: 'none',
    volcanic: false,
  };

  it('name the surface, air, ocean, volcanism and traits in canonical order', () => {
    expect(profileOf(base)).toBe('cratered-ice, airless');
    expect(
      profileOf({
        ...base,
        surface: 'icy',
        air: 'thick',
        mainGas: 'nitrogen',
        ocean: 'under-ice',
        traits: ['hazy', 'partly-layered'],
      }),
    ).toBe('icy, thick nitrogen, ocean under ice, partly-layered, hazy');
    expect(profileOf({ ...base, surface: 'volcanic', volcanic: true })).toBe(
      'volcanic, airless, volcanic',
    );
  });

  it('group equal profiles, whatever the traits order, most common first', () => {
    const s = detailStatistics([systemRecordOf(handMade)]);
    expect(s.moonProfiles).toEqual([
      { key: 'cratered-ice, airless, unlayered, dark-trailing', count: 2, share: 0.5 },
      { key: 'cratered, thin nitrogen', count: 1, share: 0.25 },
      { key: 'cratered-ice, airless, unlayered', count: 1, share: 0.25 },
    ]);
    // The giant has no surface, so isn't a planet profile.
    expect(s.planetProfiles).toEqual([{ key: 'cratered, airless', count: 1, share: 1 }]);
    expect(profilesOf([])).toEqual([]);
  });
});

describe('the tables', () => {
  const s = detailStatistics([systemRecordOf(handMade)]);
  const share = (label: string, column: string) => {
    const t = s.moonShares;
    return t.rows.find((r) => r.label === label)!.shares[t.columns.indexOf(column)];
  };

  it('split stepped moons by origin and size', () => {
    expect(s.moonShares.counts).toEqual([4, 3, 1, 0, 1, 1, 1, 1]);
    expect(share('trait dark-trailing', 'all')).toBe(0.5);
    expect(share('trait dark-trailing', 'r>2000')).toBe(1);
    expect(share('air thin', 'impact')).toBe(1);
    expect(share('air none', 'capture')).toBeNull();
  });

  it('count planets with moons of each origin, by kind', () => {
    const t = s.planetMoons;
    const at = (label: string, column: string) =>
      t.rows.find((r) => r.label === label)!.shares[t.columns.indexOf(column)];
    expect(at('disk moon', 'gas-giant')).toBe(1);
    expect(at('capture moon', 'all')).toBe(0.5);
    expect(at('stepped capture moon', 'gas-giant')).toBe(0);
    expect(at('any moon', 'icy')).toBeNull();
  });

  it('print beside the Solar System', () => {
    const text = detailText(s, detailStatistics([solarSystemRecord()]));
    expect(text).toContain('Moon profiles (stepped)');
    expect(text).toContain('Stepped moons, Solar System');
    expect(detailText(detailStatistics([]), s)).toBe('No systems.');
  });

  it('come from generated systems', () => {
    const records = systemRecords(['seed-1', 'seed-2']);
    expect(records).toHaveLength(2);
    expect(detailStatistics(records).planets).toBeGreaterThan(0);
  });
});

describe('the Solar System reference', () => {
  const worlds: WorldRecord[] = [...SOLAR_PLANETS, ...SOLAR_MOONS];

  it('uses known values, in canonical order', () => {
    for (const w of worlds) {
      expect(SURFACE_TYPES).toContain(w.surface);
      expect(w.traits).toEqual(WORLD_TRAITS.filter((t) => w.traits.includes(t)));
      expect(w.ongoing).toEqual(ONGOING_PROCESSES.filter((p) => w.ongoing.includes(p)));
      expect(w.air === 'none').toBe(w.mainGas === 'none');
      expect(w.air === 'envelope').toBe(w.surface === 'gaseous');
      if (w.volcanic) expect(['volcanic', 'continental']).toContain(w.surface);
      expect(w.traits.filter((t) => t.endsWith('layered')).length).toBeLessThanOrEqual(1);
      expect(w.traits.includes('hazy')).toBe(w.ongoing.includes('methane-outgassing'));
    }
  });

  it('holds eight planets and the twenty moons above the major-body mass', () => {
    expect(SOLAR_PLANETS).toHaveLength(8);
    expect(SOLAR_MOONS).toHaveLength(20);
    for (const m of SOLAR_MOONS) {
      expect(m.mass).toBeGreaterThan(MAJOR_MASS_THRESHOLD_KG);
      expect(SOLAR_PLANETS.map((p) => p.name)).toContain(m.planet);
      // Icy bodies, and only they, have a layering trait.
      const icy = m.surface === 'icy' || m.surface === 'cratered-ice';
      expect(m.traits.some((t) => t.endsWith('layered'))).toBe(icy);
    }
  });

  it('holds surfaces the generator’s own rules allow (S16d-7, S16d-11)', () => {
    const radii: Record<string, number> = { Mercury: 2439.7, Moon: 1737.4, Mars: 3389.5 };
    const names = [...SOLAR_PLANETS, ...SOLAR_MOONS].map((b) => b.name);
    for (const [name, { basin, water, lavaCover }] of Object.entries(SOLAR_SURFACES)) {
      expect(names).toContain(name);
      if (basin) expect(basin.diameter).toBeLessThan(MAX_CRATER_RADII * radii[name]!);
      if (lavaCover !== undefined) expect(lavaCover).toBeLessThan(1);
      // Its cover rule gives Earth's seas within 3% of the ground.
      if (water) expect(Math.abs(water.depth / COVER_FULL_DEPTH - water.cover)).toBeLessThan(0.03);
    }
  });

  it("counts each planet's stepped moons among its moons", () => {
    const record = solarSystemRecord();
    for (const p of record.planets) {
      for (const o of ['disk', 'impact', 'capture'] as const) {
        expect(p.steppedMoons[o]).toBeLessThanOrEqual(p.moons[o]);
      }
    }
    expect(record.smallMoons).toBe(68);
  });

  it('grades every material sensibly', () => {
    const rank = { none: 0, bulk: 1, lean: 2, rich: 3 };
    for (const id of RAW_MATERIAL_IDS) {
      const { planetsAndMoons, all } = SOLAR_MATERIALS[id];
      expect(rank[all]).toBeGreaterThanOrEqual(rank[planetsAndMoons]);
      if (!rawMaterials[id].graded) {
        expect(['none', 'bulk']).toContain(planetsAndMoons);
        expect(['none', 'bulk']).toContain(all);
      }
    }
  });
});
