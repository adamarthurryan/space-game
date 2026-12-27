import { describe, expect, it } from 'vitest';
import type { WorldFacts } from '../../../model/system/body';
import { formatPressure, formatTemperature } from '../format';
import { heatText, worldLine, worldRows } from './worldText';

const earth: WorldFacts = {
  surface: 'continental',
  temperature: 288.2,
  atmosphere: { pressure: 1.013, main: 'nitrogen', oxygen: true },
  ice: { polar: true, subsurface: false, global: false },
  ocean: 'surface',
  volcanic: true,
  life: 'oxygen-making',
};

describe('worldText (S15-37, S15-39)', () => {
  it("puts a world's facts into rows of words", () => {
    expect(worldRows(earth)).toEqual([
      ['Surface', 'Oceans and continents'],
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
    expect(rows[5]).toEqual(['Interior heat', '1.00 × Earth’s, radioactive']);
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
    expect(worldRows(moon)[1]).toEqual(['Air', 'None']);
    expect(worldRows(moon)[3]).toEqual(['Ice', 'Global, under the soil']);
    expect(worldLine(moon)).toBe('icy · airless · 102 K');
    expect(worldRows(moon)[6]).toEqual(['Life', 'None']);
    // An ocean under the ice: life there, none, or not known (S16b-67).
    const life = (underIce: boolean | null) =>
      worldRows({ ...moon, ocean: 'under-ice' }, null, underIce)[6]![1];
    expect([life(true), life(false), life(null)]).toEqual(['Under the ice', 'None', 'Unknown']);
    expect(worldLine(earth)).toBe(
      'continental · nitrogen and oxygen 1.01 bar · 288 K · oxygen-making life',
    );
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
