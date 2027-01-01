import { describe, expect, it } from 'vitest';
import {
  ONGOING_PROCESSES,
  SURFACE_TYPES,
  WORLD_TRAITS,
  type WorldFacts,
} from '../../../model/system/body';
import type { LifeUnderIce } from '../../../model/system/record';
import { testWorlds } from '../../../model/system/testSystem';
import { formatPressure, formatTemperature } from '../format';
import {
  characterKind,
  characterLine,
  heatText,
  ONGOING_NAME,
  SURFACE_NAME,
  SURFACE_SHORT,
  surfaceAgeText,
  TRAIT_NAME,
  basinText,
  crateringRows,
  crateringText,
  temperatureRows,
  worldLine,
  worldRows,
  fieldText,
  iceText,
  onceMoltenText,
  saltText,
  oceanText,
} from './worldText';

const earth: WorldFacts = {
  surface: 'continental',
  temperature: 288.2,
  atmosphere: {
    pressure: 1.013,
    main: 'nitrogen',
    gases: { nitrogen: 1, water: 0.013 },
    oxygen: true,
  },
  ice: { polar: true, subsurface: false, global: false },
  ocean: 'surface',
  salt: 0.0363,
  seed: 1,
  water: { depth: 2.7, cover: 0.71 },
  volcanic: true,
  life: 'oxygen-making',
  field: { strength: 2.72e-5, tilt: 0.209, longitude: 1 },
  onceMolten: { until: 1.04e7 },
  surfaceAge: 0,
  traits: [],
  ongoing: [],
};

describe('worldText (S15-37, S15-39)', () => {
  it("puts a world's facts into rows of words", () => {
    expect(worldRows(earth)).toEqual([
      ['Surface', 'Oceans and continents'],
      ['Surface age', 'Renewed today'],
      ['Air', 'Nitrogen, 1.01 bar, with steam (1.3%) and oxygen'],
      ['Ice', 'Polar caps'],
      ['Ocean', 'On the surface, over 71% of it'],
      ['Ocean’s salt', '36 g to the kg of water (36 in the Earth’s sea)'],
      ['Magnetic field', '27 µT, its poles 12° off the spin axis'],
      ['Volcanism', 'Active'],
      ['Molten all over', 'Until 10 million years after its star began to form'],
      ['Life', 'Oxygen-making'],
    ]);
  });

  it('gives Physical its temperatures, only those known (S16c-47)', () => {
    expect(temperatureRows(earth, 254.4)).toEqual([
      ['Surface temperature', '288 K'],
      ['Equilibrium temperature', '254 K (at albedo 0.3)'],
    ]);
    const gas = { main: 'hydrogen' as const, gases: {}, oxygen: false };
    const giant: WorldFacts = { ...earth, temperature: 165, atmosphere: gas };
    expect(temperatureRows(giant, 110)[0]).toEqual(['Temperature at 1 bar', '165 K']);
    expect(temperatureRows(undefined, 254)).toHaveLength(1);
    expect(temperatureRows(undefined)).toEqual([]);
  });

  it('says how warm the interior is, and why (S16b-68)', () => {
    expect(heatText({ total: 0.607, tidal: 0 })).toBe('0.61 × Earth’s, radioactive');
    expect(heatText({ total: 0.2, tidal: 0.05 })).toBe('0.20 × Earth’s, partly tidal');
    expect(heatText({ total: 20, tidal: 19.9 })).toBe('20.00 × Earth’s, mostly tidal');
    expect(heatText({ total: 2e-6, tidal: 0 })).toBe('Under 0.01 × Earth’s');
    const rows = worldRows(earth, { total: 1, tidal: 0 });
    expect(rows[6]).toEqual(['Interior heat', '1.00 × Earth’s, radioactive']);
  });

  it('names small seas, too little water for an ocean (step 16b of sprint 16c)', () => {
    const small: WorldFacts = { ...earth, surface: 'arid', ocean: 'small-seas', traits: [] };
    expect(worldRows(small)).toContainEqual(['Ocean', 'Small seas, over 71% of the surface']);
    expect(worldRows(small)).toContainEqual(['Surface', 'Arid land with small seas']);
    expect(worldLine(small)).toMatch(/^arid · small seas · /);
    expect(characterLine({ ...small, volcanic: false }, 'medium', 'planet')).toBe(
      'An arid planet under 1.01 bar of nitrogen and oxygen, with small seas',
    );
  });

  it('words a giant, an airless body, and the browser line', () => {
    const giant: WorldFacts = {
      ...earth,
      surface: 'gaseous',
      temperature: 165,
      atmosphere: { main: 'hydrogen', gases: {}, oxygen: false },
      ice: { polar: false, subsurface: false, global: false },
      ocean: 'none',
      volcanic: false,
      life: 'none',
    };
    expect(worldRows(giant).slice(0, 3)).toEqual([
      ['Surface', 'None (gas)'],
      ['Air', 'Hydrogen (no surface)'],
      ['Ice', 'None'],
    ]);
    const moon: WorldFacts = {
      ...giant,
      surface: 'icy',
      temperature: 102,
      atmosphere: { pressure: 0, main: 'none', gases: {}, oxygen: false },
      ice: { polar: false, subsurface: true, global: true },
    };
    expect(worldRows(moon)[2]).toEqual(['Air', 'None']);
    expect(worldRows(moon)[3]).toEqual(['Ice', 'Global, under the soil']);
    expect(worldLine(moon)).toBe('icy · airless · 102 K');
    expect(Object.fromEntries(worldRows(moon))['Life']).toBe('None');
    // An ocean under the ice: life there, none, or not known (S16b-67).
    const life = (underIce: LifeUnderIce | null) =>
      Object.fromEntries(worldRows({ ...moon, ocean: 'under-ice' }, null, underIce))['Life'];
    expect([life('simple'), life('complex'), life('sentient'), life('none'), life(null)]).toEqual([
      'Under the ice',
      'Complex, under the ice',
      'Sentient, under the ice',
      'None',
      'Unknown',
    ]);
    expect(worldLine(earth)).toBe(
      'continental · nitrogen and oxygen 1.01 bar · 288 K · oxygen-making life',
    );
  });

  it('words a field, an ocean’s salt and whether it was once molten (sprint 16e)', () => {
    const field = (strength: number) =>
      fieldText({ ...earth, field: { strength, tilt: 1, longitude: 0 } });
    expect(field(4.7e-4)).toBe('0.47 mT, its poles 57° off the spin axis');
    expect(field(3.5e-7)).toBe('350 nT, its poles 57° off the spin axis');
    expect(fieldText({ ...earth, field: null })).toBe('None');
    expect(saltText(0.00139)).toBe('1.4 g to the kg of water (36 in the Earth’s sea)');
    const molten = (until: number | null, surface: WorldFacts['surface'] = 'desert') =>
      onceMoltenText({ ...earth, surface, onceMolten: until === null ? null : { until } });
    expect(molten(null)).toBe('Never');
    expect(molten(2.3e9)).toBe('Until 2.3 billion years after its star began to form');
    expect(molten(4.6e9, 'molten')).toBe('Today');
    // Salt only of an ocean, and nothing of the ground under hydrogen.
    const { salt: _salt, ...dry } = earth;
    void _salt;
    expect(worldRows({ ...dry, ocean: 'none' }).some(([l]) => l === 'Ocean’s salt')).toBe(false);
    const giant = worldRows({ ...earth, surface: 'gaseous', onceMolten: null });
    expect(giant.some(([l]) => l === 'Molten all over')).toBe(false);
  });

  it("words the air's mix (step 8b): the whole pressure, the others by share", () => {
    const venus: WorldFacts = {
      ...earth,
      surface: 'desert',
      atmosphere: {
        pressure: 92.3,
        main: 'carbon-dioxide',
        gases: { 'carbon-dioxide': 89.07, nitrogen: 3.23 },
        oxygen: false,
      },
      life: 'none',
    };
    const air = (w: WorldFacts) => worldRows(w)[2]![1];
    expect(air(venus)).toBe('Carbon dioxide, 92.3 bar, with nitrogen (3.5%)');
    expect(air(testWorlds().titan)).toBe('Nitrogen, 1.50 bar, with methane (5%)');
    expect(air({ ...earth, atmosphere: { ...earth.atmosphere, gases: { nitrogen: 1.013 } } })).toBe(
      'Nitrogen, 1.01 bar, with oxygen',
    );
    // A short line names only gases of a tenth or more.
    expect(worldLine(venus)).toBe('desert · carbon dioxide 92.3 bar · 288 K');
    const mixed: WorldFacts = {
      ...venus,
      atmosphere: {
        pressure: 2,
        main: 'carbon-dioxide',
        gases: { 'carbon-dioxide': 1.2, nitrogen: 0.7, water: 0.1 },
        oxygen: false,
      },
    };
    expect(air(mixed)).toBe('Carbon dioxide, 2.00 bar, with nitrogen (35%) and steam (5%)');
    expect(worldLine(mixed)).toBe('desert · carbon dioxide and nitrogen 2.00 bar · 288 K');
    expect(characterLine(mixed, 'medium', 'planet')).toBe(
      'A desert planet under 2.00 bar of carbon dioxide and nitrogen',
    );
  });

  it('names every surface, trait and process (sprint 16c)', () => {
    for (const s of SURFACE_TYPES) {
      expect(SURFACE_NAME[s], s).toBeTruthy();
      expect(SURFACE_SHORT[s], s).toBeTruthy();
    }
    expect(SURFACE_NAME['cratered-ice']).toBe('Old, cratered ice');
    expect(SURFACE_SHORT['cratered-ice']).toBe('old ice');
    expect(Object.keys(TRAIT_NAME).sort()).toEqual([...WORLD_TRAITS].sort());
    expect(Object.keys(ONGOING_NAME).sort()).toEqual([...ONGOING_PROCESSES].sort());
    for (const name of [...Object.values(TRAIT_NAME), ...Object.values(ONGOING_NAME)]) {
      expect(name).toMatch(/^[a-z][a-z -]*$/);
      expect(name.length).toBeLessThanOrEqual(28);
    }
    expect(new Set(Object.values(TRAIT_NAME)).size).toBe(WORLD_TRAITS.length);
  });

  it('says how old a surface is (S16c-18)', () => {
    expect(surfaceAgeText(0)).toBe('renewed today');
    expect(surfaceAgeText(4e5)).toBe('under a million years');
    expect(surfaceAgeText(3.2e6)).toBe('about 3.2 million years');
    expect(surfaceAgeText(6e7)).toBe('about 60 million years');
    expect(surfaceAgeText(4.36e8)).toBe('about 440 million years');
    expect(surfaceAgeText(9.996e8)).toBe('about 1 billion years');
    expect(surfaceAgeText(3e9)).toBe('about 3 billion years');
    expect(surfaceAgeText(4.44e9)).toBe('about 4.4 billion years');
  });

  it('shows the surface age, traits and what is going on now, hiding empty ones', () => {
    const worlds = testWorlds();
    const rows = (w: WorldFacts) => Object.fromEntries(worldRows(w));
    const callisto = rows(worlds.callisto);
    expect(callisto['Surface']).toBe('Old, cratered ice');
    expect(callisto['Surface age']).toBe('About 4.4 billion years');
    expect(callisto['Traits']).toBe('Never separated, dark leading side');
    expect('Going on now' in callisto).toBe(false);
    const titan = rows(worlds.titan);
    expect(titan['Traits']).toBe('Partly separated, hazy');
    expect(titan['Going on now']).toBe('Methane rising from below');
    expect(rows(worlds.vaporising)['Going on now']).toBe(
      'Ice turning to vapour, water escaping, heavy bombardment',
    );
    expect(rows(worlds.io)['Surface age']).toBe('Renewed today');
    // Neither traits nor processes: no rows for them; the last row is Life.
    const plain = worldRows({ ...worlds.callisto, traits: [] });
    expect(plain.at(-1)![0]).toBe('Life');
    // A giant has no surface to date.
    expect(rows({ ...earth, surface: 'gaseous' })['Surface age']).toBeUndefined();
    expect(worldLine(worlds.callisto)).toBe('old ice · airless · 134 K');
  });

  it('words a surface’s craters (S16c-37 to S16c-39)', () => {
    const worlds = testWorlds();
    expect(crateringRows(worlds.callisto)).toEqual([
      ['Cratering', 'Saturated with craters; 41 basins, the largest 1900 km across'],
      ['Largest basin', '1900 km, 4.3 Gyr old'],
      ['Second basin', '1100 km, 4.1 Gyr old'],
      ['Third basin', '850 km, 3.8 Gyr old'],
    ]);
    expect(crateringRows(worlds.titan)).toEqual([['Cratering', 'Lightly cratered']]);
    expect(crateringRows(worlds.vaporising)[0]![1]).toBe(
      'Heavily cratered; 5 basins, 2 flooded with lava, the largest 640 km across',
    );
    const one = {
      level: 'moderate' as const,
      density: 0.01,
      basins: 1,
      largestBasin: 412,
      dated: [],
      lavaCover: 0,
    };
    expect(crateringText({ ...one, flooded: 1 })).toBe(
      'Moderately cratered; one basin, 410 km across, flooded with lava',
    );
    // A real body, or a giant: no row.
    expect(crateringRows(earth)).toEqual([]);
    expect(crateringRows(undefined)).toEqual([]);
  });

  it('dates the largest basins (sprint 16d)', () => {
    const c = testWorlds().vaporising.cratering!;
    const dated = [
      { diameter: 2480, age: 4.12e9, flooded: true },
      { diameter: 912, age: 6.04e8, flooded: false },
    ];
    expect(dated.map(basinText)).toEqual(['2500 km, 4.1 Gyr old, flooded', '910 km, 600 Myr old']);
    expect(basinText({ diameter: 300, age: 9.99e8, flooded: false })).toBe('300 km, 1 Gyr old');
    const rows = (n: number) =>
      crateringRows({ ...earth, cratering: { ...c, dated: dated.slice(0, n) } });
    expect(rows(2)[2]![0]).toBe('Second basin');
    expect(rows(1)[1]![0]).toBe('Largest basin');
    expect(rows(0)).toHaveLength(1);
  });

  it('says where the ice is: caps, polar craters, a night side or a belt (sprint 16d)', () => {
    const ice = { polar: true, subsurface: false, global: false };
    const { water: _water, ...dry } = earth;
    void _water;
    const airless: WorldFacts = {
      ...dry,
      ocean: 'none',
      atmosphere: { main: 'none', gases: {}, oxygen: false, pressure: 0 },
    };
    expect(iceText({ ...airless, ice })).toBe('In craters near the poles');
    expect(iceText({ ...earth, ice: { ...ice, capEdge: 62.4 } })).toBe(
      'Polar caps down to 62° of latitude',
    );
    const bare = { ...airless, ice: { ...ice, polar: false }, water: { depth: 0.1, cover: 0.031 } };
    expect(iceText(bare, { kind: 'belt', edge: 0.03 })).toBe(
      'A belt along the equator, over 3.1% of the surface',
    );
    expect(iceText(bare, { kind: 'night-side', radius: 0.3 })).toBe(
      'A cap on the night side, over 3.1% of the surface',
    );
    expect(iceText({ ...bare, water: undefined as never })).toBe('None');
    expect(oceanText({ ...earth, water: { depth: 9, cover: 1 } })).toBe('Over the whole surface');
  });

  it('formats temperatures and pressures', () => {
    expect(formatTemperature(287.6)).toBe('288 K');
    expect(formatPressure(92.34)).toBe('92.3 bar');
    expect(formatPressure(0.1)).toBe('0.100 bar');
    expect(formatPressure(0.00636)).toBe('6.36 mbar');
    expect(formatPressure(1.2e-6)).toBe('0.0012 mbar');
    expect(formatPressure(1.2e-8)).toBe('< 0.001 mbar');
    expect(formatPressure(2345.6)).toBe('2346 bar');
    expect(formatPressure(0)).toBe('0 bar');
  });

  it('puts a world in one sentence (S16c-22)', () => {
    const w = testWorlds();
    const giant: WorldFacts = {
      ...earth,
      surface: 'gaseous',
      atmosphere: { main: 'hydrogen', gases: {}, oxygen: false },
      ocean: 'none',
      volcanic: false,
    };
    const lines: [WorldFacts, Parameters<typeof characterLine>[1], 'planet' | 'moon', string][] = [
      [
        w.callisto,
        'small',
        'moon',
        'A small moon of old, dark ice, never separated into rock and ice',
      ],
      [
        w.callisto,
        'large',
        'moon',
        'A large moon of old, dark ice, never separated into rock and ice',
      ],
      [
        w.europa,
        'medium',
        'moon',
        'A tidally heated moon in a resonant chain, with an ocean under young ice',
      ],
      [w.io, 'medium', 'moon', 'A volcanic, tidally heated moon in a resonant chain'],
      [
        w.titan,
        'large',
        'moon',
        'A large, hazy moon of young ice under 1.50 bar of nitrogen, methane rising from below now',
      ],
      [
        w.vaporising,
        'small',
        'moon',
        'A small moon of cratered rock, its ice turning to vapour and its water escaping now',
      ],
      [
        earth,
        'medium',
        'planet',
        'A volcanic planet under 1.01 bar of nitrogen and oxygen, with oceans and continents',
      ],
      [giant, 'gas-giant', 'planet', 'A gas giant'],
      [
        { ...giant, ongoing: ['envelope-escaping'] },
        'sub-neptune',
        'planet',
        'A sub-Neptune, its hydrogen escaping now',
      ],
      [
        { ...giant, surface: 'hycean', ocean: 'under-hydrogen' },
        'sub-neptune',
        'planet',
        'A sub-Neptune with an ocean under hydrogen',
      ],
      [
        {
          ...earth,
          surface: 'desert',
          atmosphere: {
            pressure: 92.3,
            main: 'carbon-dioxide',
            gases: { 'carbon-dioxide': 89, nitrogen: 3.3 },
            oxygen: false,
          },
          ocean: 'none',
          volcanic: false,
        },
        'medium',
        'planet',
        'A desert planet under 92.3 bar of carbon dioxide',
      ],
      [
        {
          ...earth,
          surface: 'molten',
          atmosphere: { pressure: 0, main: 'none', gases: {}, oxygen: false },
          traits: ['extreme-seasons'],
        },
        'small',
        'planet',
        'A small, molten planet, with extreme seasons',
      ],
      [
        {
          ...w.callisto,
          surface: 'icy',
          traits: ['heated-once', 'dark-trailing'],
          atmosphere: { pressure: 5e-4, main: 'water', gases: { water: 5e-4 }, oxygen: false },
        },
        'medium',
        'moon',
        'A once tidally heated moon of young ice, dark on its trailing side, with a trace of steam',
      ],
      [
        { ...w.europa, surface: 'ocean', ocean: 'surface', traits: ['thawed', 'layered'] },
        'large',
        'moon',
        'A large, thawed moon with a global ocean, separated into rock and ice',
      ],
      [
        { ...w.europa, traits: ['dark-leading'] },
        'medium',
        'moon',
        'A moon with an ocean under young ice, dark on its leading side',
      ],
    ];
    // One coating at most; no layering under a giant's or sub-Neptune's air.
    lines.push(
      [
        {
          ...w.callisto,
          surface: 'cratered',
          traits: ['dark-leading', 'dark-trailing', 'layered'],
        },
        'medium',
        'moon',
        'A moon of cratered rock, dark on its leading side, separated into rock and ice',
      ],
      [{ ...giant, traits: ['layered'] }, 'sub-neptune', 'planet', 'A sub-Neptune'],
    );
    for (const [world, kind, role, line] of lines)
      expect(characterLine(world, kind, role)).toBe(line);
    // Sprint 16c's branching events (step 12).
    const rocky: WorldFacts = { ...w.callisto, surface: 'cratered', traits: [], ongoing: [] };
    const events = (traits: WorldFacts['traits'], ongoing: WorldFacts['ongoing'] = []) =>
      characterLine({ ...rocky, traits, ongoing }, 'medium', 'planet');
    expect(events(['stripped-mantle', 'chaotic-tilt', 'dead-field'])).toMatch(
      /^A planet of cratered rock, its mantle stripped away, /,
    );
    expect(events(['once-wet', 'dead-field'])).toBe(
      'A planet of cratered rock, once wet, its magnetic field dead',
    );
    // One going on says enough of those before it.
    expect(events(['snowball-past'], ['snowball'])).toBe(
      'A planet of cratered rock, frozen over now',
    );
    // Its life, from complex on (S16c-34, step 14c).
    const home = (life: WorldFacts['life']) =>
      characterLine({ ...rocky, life, traits: ['life-reset'] }, 'medium', 'planet');
    const after = 'with a mass extinction in its past';
    expect(home('oxygen-making')).toBe(`A planet of cratered rock, ${after}`);
    expect(home('complex')).toBe(`A planet of cratered rock, home to complex life, ${after}`);
    expect(home('sentient')).toBe(`A planet of cratered rock, home to sentient life, ${after}`);
    // An article before a vowel.
    expect(characterLine(giant, 'ice-giant', 'planet')).toBe('An ice giant');
  });

  it('sizes a body for the sentence', () => {
    const w = testWorlds();
    expect(characterKind(2410, w.callisto, 'moon')).toBe('large');
    expect(characterKind(1561, w.europa, 'moon')).toBe('medium');
    expect(characterKind(252, w.europa, 'moon')).toBe('small');
    expect(characterKind(2440, earth, 'planet')).toBe('small');
    expect(characterKind(6371, earth, 'planet')).toBe('medium');
    const giant: WorldFacts = { ...earth, surface: 'gaseous' };
    expect(characterKind(69_911, giant, 'planet')).toBe('gas-giant');
    expect(characterKind(24_622, giant, 'planet')).toBe('ice-giant');
    expect(characterKind(15_000, giant, 'planet')).toBe('sub-neptune');
    // The generator's own kind wins where it is known.
    expect(characterKind(24_622, giant, 'planet', 'gas-giant')).toBe('gas-giant');
    expect(characterKind(6371, { ...earth, surface: 'hycean' }, 'planet')).toBe('sub-neptune');
  });
});
