import { describe, expect, it } from 'vitest';
import {
  airText,
  bodyTable,
  briefReport,
  lifeText,
  massText,
  notableText,
  oceanText,
  resourcesText,
} from '../scripts/systems/brief.mjs';

const world = {
  surface: 'desert',
  surfaceAge: 0,
  temperature: 296.4,
  atmosphere: {
    main: 'nitrogen',
    pressure: 1,
    gases: { nitrogen: 0.95, 'carbon-dioxide': 0.05 },
    oxygen: true,
  },
  ocean: 'none',
  volcanic: false,
  life: 'complex',
  traits: ['layered', 'snowball-past', 'dead-field'],
  ongoing: [] as string[],
};
const NAMES = { 'snowball-past': 'once frozen over', cryovolcanic: 'ice volcanoes' };
const bar = (p: number) => `${p} bar`;

describe('the brief report of npm run describe', () => {
  it('gives masses in Earths for planets and Moons for moons', () => {
    expect(massText(5.9722e24, 'planet')).toBe('1 M⊕');
    expect(massText(7.346e22 * 1.84, 'moon')).toBe('1.8 M☾');
  });

  it('names gases of a tenth or more of the air, and oxygen', () => {
    expect(airText(world, bar)).toBe('N₂ + O₂, 1 bar');
    expect(airText({ atmosphere: { main: 'none' } }, bar)).toBe('none');
  });

  it('says small seas for life with no named ocean', () => {
    expect(oceanText(world)).toBe('small seas');
    expect(oceanText({ ...world, life: 'none' })).toBe('none');
  });

  it('marks life under ice, and says when life ended', () => {
    const none = { ...world, life: 'none' };
    expect(lifeText(world, undefined, 5e9)).toBe('complex');
    expect(lifeText(none, { lifeUnderIce: 'simple' }, 5e9)).toBe('simple (under ice)');
    expect(lifeText(none, { lifeUnderIce: 'none', lifeEnded: 3e9 }, 5e9)).toBe('ended 2 Gyr ago');
    expect(lifeText(none, { lifeUnderIce: 'none', lifeEnded: 5e9 }, 5e9)).toBe('just ended');
  });

  it('leaves dull traits out of Notable, and says a thing once', () => {
    const planet = { role: 'planet', radius: 6000, locked: true, smallMoons: 1 };
    expect(notableText(world, planet, NAMES)).toBe('once frozen over; locked; 1 small moon');
    expect(notableText({ ...world, ongoing: ['snowball'] }, { role: 'planet' }, NAMES)).toBe(
      'frozen over now',
    );
    const plumes = { ...world, traits: ['cryovolcanic'], ongoing: ['plumes'], volcanic: true };
    expect(notableText(plumes, { role: 'moon' }, NAMES)).toBe('water plumes now');
  });

  it('puts moons under their planet in one table', () => {
    const row = { kind: 'rocky', kg: 5.9722e24, world, facts: {} };
    const lines = bodyTable(
      [
        { ...row, name: 'V', role: 'planet' },
        { ...row, name: 'V a', role: 'moon' },
      ],
      5e9,
      NAMES,
      bar,
    ).split('\n');
    expect(lines).toHaveLength(4);
    expect(lines[2]).toBe(
      '| **V** | rocky | 1 M⊕ | desert | N₂ + O₂, 1 bar | 296 K | small seas | complex | once frozen over |',
    );
    expect(lines[3]).toMatch(/^\| ↳ V a \| rocky \| 81 M☾/);
  });

  it('uses the written notes, and plain text without them', () => {
    const materials = { a: { name: 'Sulfide ore' }, b: { name: 'Salts' } };
    const deposits = [{ material: 'a', grade: 'rich' }];
    const resources = resourcesText([{ name: 'IV', deposits }], materials);
    expect(resources).toBe('Rich: sulfide ore on IV. Missing: salts.');
    const base = {
      heading: '#',
      title: 'Raka',
      systemName: 'Raka',
      summary: 'Plain.',
      resources,
      table: 'T',
    };
    expect(briefReport(base)).toBe(`# Raka\n\nPlain.\n\n**Resources.** ${resources}\n\nT`);
    const note = { note: 'Because.', summary: 'Mine.', resources: 'Good.', worlds: { IV: 'Wet.' } };
    expect(briefReport({ ...base, note })).toBe(
      '# Raka\n\n**Why this one:** Because.\n\nMine.\n\n**Resources.** Good.\n\nT\n\n**Raka IV.** Wet.',
    );
  });
});
