import { describe, expect, it } from 'vitest';
import {
  ONGOING_PROCESSES,
  SURFACE_TYPES,
  WORLD_TRAITS,
  type WorldFacts,
} from '../../../model/system/body';
import { testWorlds } from '../../../model/system/testSystem';
import { formatPressure, formatTemperature } from '../format';
import {
  heatText,
  ONGOING_NAME,
  SURFACE_NAME,
  SURFACE_SHORT,
  surfaceAgeText,
  TRAIT_NAME,
  worldLine,
  worldRows,
} from './worldText';

const earth: WorldFacts = {
  surface: 'continental',
  temperature: 288.2,
  atmosphere: { pressure: 1.013, main: 'nitrogen', oxygen: true },
  ice: { polar: true, subsurface: false, global: false },
  ocean: 'surface',
  volcanic: true,
  life: 'oxygen-making',
  surfaceAge: 0,
  traits: [],
  ongoing: [],
};

describe('worldText (S15-37, S15-39)', () => {
  it("puts a world's facts into rows of words", () => {
    expect(worldRows(earth)).toEqual([
      ['Surface', 'Oceans and continents'],
      ['Surface age', 'Renewed today'],
      ['Air', 'Nitrogen with oxygen, 1.01 bar'],
      ['Temperature', '288 K'],
      ['Ice', 'Polar caps'],
      ['Ocean', 'On the surface'],
      ['Volcanism', 'Active'],
      ['Life', 'Oxygen-making'],
    ]);
  });

  it('says how warm the interior is, and why (S16b-68)', () => {
    expect(heatText({ total: 0.607, tidal: 0 })).toBe('0.61 × Earth’s, radioactive');
    expect(heatText({ total: 0.2, tidal: 0.05 })).toBe('0.20 × Earth’s, partly tidal');
    expect(heatText({ total: 20, tidal: 19.9 })).toBe('20.00 × Earth’s, mostly tidal');
    expect(heatText({ total: 2e-6, tidal: 0 })).toBe('Under 0.01 × Earth’s');
    const rows = worldRows(earth, { total: 1, tidal: 0 });
    expect(rows[6]).toEqual(['Interior heat', '1.00 × Earth’s, radioactive']);
  });

  it('words a giant, an airless body, and the browser line', () => {
    const giant: WorldFacts = {
      ...earth,
      surface: 'gaseous',
      temperature: 165,
      atmosphere: { main: 'hydrogen', oxygen: false },
      ice: { polar: false, subsurface: false, global: false },
      ocean: 'none',
      volcanic: false,
      life: 'none',
    };
    expect(worldRows(giant).slice(0, 4)).toEqual([
      ['Surface', 'None (gas)'],
      ['Air', 'Hydrogen (no surface)'],
      ['Temperature', '165 K at 1 bar'],
      ['Ice', 'None'],
    ]);
    const moon: WorldFacts = {
      ...giant,
      surface: 'icy',
      temperature: 102,
      atmosphere: { pressure: 0, main: 'none', oxygen: false },
      ice: { polar: false, subsurface: true, global: true },
    };
    expect(worldRows(moon)[2]).toEqual(['Air', 'None']);
    expect(worldRows(moon)[4]).toEqual(['Ice', 'Global, under the soil']);
    expect(worldLine(moon)).toBe('icy · airless · 102 K');
    expect(worldRows(moon)[7]).toEqual(['Life', 'None']);
    // An ocean under the ice: life there, none, or not known (S16b-67).
    const life = (underIce: boolean | null) =>
      worldRows({ ...moon, ocean: 'under-ice' }, null, underIce)[7]![1];
    expect([life(true), life(false), life(null)]).toEqual(['Under the ice', 'None', 'Unknown']);
    expect(worldLine(earth)).toBe(
      'continental · nitrogen and oxygen 1.01 bar · 288 K · oxygen-making life',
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
    expect(rows(worlds.vaporising)['Going on now']).toBe('Ice turning to vapour, water escaping');
    expect(rows(worlds.io)['Surface age']).toBe('Renewed today');
    // Neither traits nor processes: no rows for them; the last row is Life.
    const plain = worldRows({ ...worlds.callisto, traits: [] });
    expect(plain.at(-1)![0]).toBe('Life');
    // A giant has no surface to date.
    expect(rows({ ...earth, surface: 'gaseous' })['Surface age']).toBeUndefined();
    expect(worldLine(worlds.callisto)).toBe('old ice · airless · 134 K');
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
});
