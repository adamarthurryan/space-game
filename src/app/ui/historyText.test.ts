/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { generateSystem } from '../../generation/systems/generate';
import type { HistoryEntry } from '../../model/system/record';
import {
  changesText,
  entryLine,
  hasLine,
  historyEntries,
  STAGE_EVENTS,
  timeText,
} from './historyText';

/** The generator's stages 1 to 5, as source text (not its tests, nor stage 6's folder). */
const systems = join(dirname(fileURLToPath(import.meta.url)), '../../generation/systems');
const sources = readdirSync(systems)
  .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && !f.endsWith('.perf.ts'))
  .map((f) => readFileSync(join(systems, f), 'utf8'));

/**
 * Every event id the stages log, by the shapes the source writes them in: `event: 'formed'`,
 * `event: x ? 'a' : 'b'`, `entry(time, 'stirred', …)`, `entry(time, x ? 'a' : 'b', …)`,
 * `event = 'migrated'` and `move(…, 'scattered')`.
 */
function loggedEvents(): Set<string> {
  const found = new Set<string>();
  const add = (m: RegExpMatchArray) => {
    for (const g of m.slice(1)) if (g) found.add(g);
  };
  const id = `'([a-z][a-z-]*)'`;
  const patterns = [
    new RegExp(`event: (?:[^\\n]*?\\? )?${id}(?: : ${id})?`, 'g'),
    new RegExp(`entry\\([\\w.]+, (?:[^'\\n,]*\\? )?${id}(?: : ${id})?`, 'g'),
    new RegExp(`event = ${id}`, 'g'),
    new RegExp(`move\\([^)]*, ${id}\\)`, 'g'),
  ];
  for (const text of sources) for (const p of patterns) for (const m of text.matchAll(p)) add(m);
  return found;
}

const known = new Set<string>(Object.values(STAGE_EVENTS).flat());

describe('historyText (S15-37)', () => {
  it('puts times in Gyr, Myr, kyr and yr', () => {
    expect(timeText(1.234e9)).toBe('1.2 Gyr');
    expect(timeText(4.5e8)).toBe('450 Myr');
    expect(timeText(3.42e6)).toBe('3.4 Myr');
    expect(timeText(12_300)).toBe('12 kyr');
    expect(timeText(850)).toBe('850 yr');
    expect(timeText(0)).toBe('0 yr');
    expect(timeText(999.97e6)).toBe('1.0 Gyr');
  });

  it("knows every event stages 1 to 5 log, read from the generator's source", () => {
    const logged = loggedEvents();
    // The search finds the events (so a change of shape in the source fails here, not silently).
    for (const e of [
      'collapsed',
      'gas-dispersed',
      'kept-envelope',
      'became-ice-giant',
      'stirred',
      'scattered',
      'implanted',
    ]) {
      expect(logged).toContain(e);
    }
    expect([...logged].filter((e) => !known.has(e))).toEqual([]);
  });

  it('gives each listed event a line of its own', () => {
    for (const [stage, events] of Object.entries(STAGE_EVENTS)) {
      for (const event of events) {
        const entry = { stage, time: 0, event, data: {} } as HistoryEntry;
        expect(hasLine(entry), `${stage}/${event}`).toBe(true);
      }
    }
  });

  it('puts every entry of 120 systems into words, stage 6 by its rules', () => {
    const unknown = new Set<string>();
    let entries = 0;
    for (let n = 1; n <= 120; n++) {
      const {
        system,
        record: { history },
      } = generateSystem({ seed: `seed-${n}`, epochJd: 2451545 });
      const nameOf = (id: string) => system.bodies[id]?.name;
      for (const list of Object.values(history)) {
        for (const entry of list) {
          entries++;
          if (!hasLine(entry, nameOf)) unknown.add(`${entry.stage}/${entry.event}`);
          expect(entryLine(entry, nameOf)).not.toMatch(/NaN|undefined/);
          expect(changesText(entry)).not.toMatch(/NaN|undefined/);
        }
      }
    }
    expect(entries).toBeGreaterThan(10_000);
    expect([...unknown]).toEqual([]);
  });

  it('names other bodies, and words the values a stage 6 entry changed', () => {
    const names = (id: string) => ({ 'gen-p3': 'Tavira III' })[id];
    expect(
      entryLine({ stage: 'migration', time: 1e6, event: 'ejected', data: { by: 'gen-p3' } }, names),
    ).toBe('Tavira III threw it out of the system');
    expect(
      entryLine(
        { stage: 'migration', time: 1e6, event: 'collided', data: { by: 'gen-p9' } },
        names,
      ),
    ).toBe('It collided with another planet and was absorbed');
    const boiled: HistoryEntry = {
      stage: 'evolution',
      time: 1.2e9,
      event: 'runaway-greenhouse',
      changes: { runaway: true, waterState: 'vapour', air: { 'carbon-dioxide': 92.3 } },
    };
    expect(entryLine(boiled, names)).toBe('The oceans boiled in a runaway greenhouse');
    expect(changesText(boiled)).toBe('carbon dioxide 92.3 bar');
    expect(
      changesText({
        stage: 'evolution',
        time: 2e9,
        event: 'large-impact',
        data: { craterKm: 212.4, hotWater: 1 },
        changes: { impactsApplied: 1 },
      }),
    ).toBe('hot water');
    // The line already says what changed; zero water is "none", and no key twice.
    expect(
      changesText({
        stage: 'evolution',
        time: 3e9,
        event: 'water-lost',
        changes: { water: 0, waterState: 'none', air: { 'carbon-dioxide': 8.89 } },
      }),
    ).toBe('carbon dioxide 8.89 bar');
    // What a body lost to space (S16c-5), in all.
    expect(
      changesText({
        stage: 'evolution',
        time: 1.1e10,
        event: 'ice-gone',
        changes: { water: 0, waterState: 'none', lost: { water: 2.7e-4, ices: 1e-5 } },
      }),
    ).toMatch(/^lost to space .+ in all$/);
    expect(
      changesText({
        stage: 'evolution',
        time: 4.6e9,
        event: 'present-day',
        changes: { water: 0, waterState: 'none' },
      }),
    ).toBe('water none');
    expect(
      changesText({
        stage: 'evolution',
        time: 4.6e9,
        event: 'present-day',
        changes: { water: 1.2, waterState: 'liquid' },
      }),
    ).toBe('water 1.2 oceans, liquid');
    expect(
      changesText({
        stage: 'evolution',
        time: 1e9,
        event: 'water-froze',
        changes: { waterState: 'ice' },
      }),
    ).toBe('');
    // Sprint 16c's episodes and fields: the line says it, but for how long one lasted.
    const evolved = (event: string, changes: HistoryEntry['changes'], data?: { years: number }) =>
      changesText({
        stage: 'evolution',
        time: 1e9,
        event,
        changes: changes!,
        ...(data && { data }),
      });
    expect(
      evolved(
        'snowball-ended',
        { waterState: 'liquid', snowballSince: 0, snowballUntil: 0 },
        { years: 3.5e7 },
      ),
    ).toBe('after 35 Myr');
    // Life's (S16c-34): the line tells what did it.
    const life = (event: string, data: HistoryEntry['data']) =>
      entryLine({ stage: 'evolution', time: 1e9, event, data: data!, changes: {} }, (id) => id);
    expect(life('life-reset', { cause: 'snowball', life: 'oxygen-making' })).toBe(
      'The seas freezing over set off a mass extinction, delaying complex life',
    );
    expect(life('life-reset', { cause: 'impact', life: 'simple' })).toBe(
      'A great impact set off a mass extinction, delaying life that makes oxygen',
    );
    expect(life('life-reset', { cause: 'temperature', life: 'complex' })).toBe(
      'A swift change of climate set off a mass extinction, delaying sentient life',
    );
    expect(life('life-reset', { cause: 'temperature', life: 'sentient' })).toBe(
      'A swift change of climate set off a mass extinction',
    );
    expect(life('life-ended', { cause: 'boiled' })).toBe(
      'Life on the surface died out as its seas boiled',
    );
    expect(evolved('complex-life', { life: 'complex' })).toBe('');
    expect(evolved('sentient-life', { life: 'sentient' })).toBe('');
    expect(life('sentient-life', {})).toBe('Sentient life arose');
    expect(evolved('overturn-ended', { overturnUntil: 0 })).toBe('');
    expect(evolved('field-died', { field: false, fieldEnded: 1e9 })).toBe('');
    expect(evolved('present-day', { plumes: true })).toBe('plumes yes');
    expect(changesText({ stage: 'cores', time: 0, event: 'formed', data: { a: 1, mass: 1 } })).toBe(
      '',
    );
  });

  it('tells of the star’s swelling with its numbers (S16b-62)', () => {
    const line = (event: string, data: Record<string, number>) => {
      const entry: HistoryEntry = { stage: 'evolution', time: 1e10, event, data };
      expect(changesText(entry), event).toBe('');
      return entryLine(entry, () => undefined);
    };
    expect(line('left-main-sequence', { luminosity: 1.047, radius: 1.006 })).toBe(
      'It ran out of hydrogen in its core and left the main sequence, swelling into a subgiant, at 1.05 L☉ and 1.01 R☉',
    );
    expect(line('giant-branch', { luminosity: 2.6166, radius: 2.244 })).toBe(
      'It began to climb the giant branch as a red giant, at 2.62 L☉ and 2.24 R☉',
    );
    const swollen = { radiusFrom: 1.06, radiusTo: 97.1, luminosityFrom: 1.62, luminosityTo: 1044 };
    expect(line('star-swollen', swollen)).toBe(
      'It has swollen from 1.06 to 97.1 R☉, brightened from 1.62 to 1044 L☉',
    );
    expect(line('star-swollen', { ...swollen, massLost: 0.0846 })).toMatch(
      /, and lost 8\.5% of its mass$/,
    );
    const light = { lightFrom: 0.2286, lightTo: 0.668 };
    expect(line('star-swelling', { ...light, temperatureFrom: 289, temperatureTo: 381 })).toBe(
      "The swelling star's light on it grew from 0.229 to 0.668 times Earth's, and it warmed from 289 K to 381 K",
    );
    expect(
      line('star-swelling', {
        ...light,
        temperatureFrom: 300,
        temperatureTo: 290,
        aFrom: 5.7,
        aTo: 6.23,
      }),
    ).toBe(
      "The swelling star's light on it grew from 0.229 to 0.668 times Earth's, yet it cooled from 300 K to 290 K; as the star lost mass, its orbit widened from 5.70 AU to 6.23 AU",
    );
  });

  it('tells of the bombardment: the spike, a crust that keeps craters, giant impacts (S16c-40)', () => {
    const names = (id: string) => ({ 'gen-p2': 'Tavira II', 'gen-p2-m1': 'Tavira IIa' })[id];
    const line = (event: string, data: Record<string, number | string>) => {
      const entry: HistoryEntry = { stage: 'bombardment', time: 4e8, event, data };
      expect(changesText(entry), event).toBe('');
      return entryLine(entry, names);
    };
    expect(line('instability', { basins: 12.3 })).toBe(
      "The giants' orbits went unstable and sent in a late rain of comets, enough for 12 basins on a Moon like Earth's",
    );
    expect(line('instability', { basins: 0.2 })).toMatch(/, too few to notice$/);
    expect(line('basins-kept', { basins: 48 })).toBe(
      'Its crust could hold craters from here on: 48 basins of 300 km or more formed since',
    );
    expect(line('giant-impact', { share: 0.112 })).toBe('A body with 11% of its mass struck it');
    expect(line('giant-impact', { share: 0.112, moon: 'gen-p2-m1' })).toBe(
      'A body with 11% of its mass struck it and threw off Tavira IIa',
    );
    // What it left (S16c-29).
    expect(line('giant-impact', { share: 0.3, outcome: 'stripped-mantle', stripped: 0.6 })).toBe(
      'A body with 30% of its mass struck it, stripping away much of its mantle',
    );
    expect(line('giant-impact', { share: 0.04, outcome: 'two-faced' })).toMatch(
      /struck it, leaving one side with a thinner crust$/,
    );
    expect(line('giant-impact', { planet: 'gen-p2', a: 0.001, mass: 0.01 })).toBe(
      'A giant impact threw it off Tavira II',
    );
  });

  it('tells a torn moon’s rings from debris (S16b-21)', () => {
    const formed = (origin: string): HistoryEntry => ({
      stage: 'evolution',
      time: 1e9,
      event: 'rings-formed',
      data: { origin, composition: 'ice' },
    });
    const nobody = () => undefined;
    expect(entryLine(formed('torn-moon'), nobody)).toMatch(/moon .* torn apart/);
    expect(entryLine(formed('debris'), nobody)).toMatch(/^Debris/);
    expect(changesText(formed('debris'))).toBe('of ice');
  });

  it('shows a large impact once, as applied, with its crater (stage 5 drew it)', () => {
    const drawn: HistoryEntry = {
      stage: 'bombardment',
      time: 2e8,
      event: 'large-impact',
      data: { craterKm: 707.2 },
    };
    const applied: HistoryEntry = {
      stage: 'evolution',
      time: 2e8,
      event: 'large-impact',
      data: { craterKm: 707.2 },
      changes: { impactsApplied: 1 },
    };
    const other: HistoryEntry = { ...drawn, time: 3e8, data: { craterKm: 120 } };
    const formed: HistoryEntry = {
      stage: 'cores',
      time: 1e6,
      event: 'formed',
      data: { a: 1, mass: 1 },
    };
    const shown = historyEntries([formed, drawn, other, applied]);
    // Stage 5's unmatched impact stays (a body stage 6 doesn't step, or one not yet applied).
    expect(shown).toEqual([formed, applied, other]);
    expect(entryLine(applied, () => undefined)).toBe('A large impact left a crater 707 km across');
    expect(changesText(applied)).toBe('');
    // In real systems no applied impact is left with its drawn twin.
    for (let n = 1; n <= 20; n++) {
      const { history } = generateSystem({ seed: `seed-${n}`, epochJd: 2451545 }).record;
      for (const list of Object.values(history)) {
        const lines = historyEntries(list)
          .filter((e) => e.event === 'large-impact')
          .map((e) => `${e.time}/${String(e.data?.['craterKm'])}`);
        expect(new Set(lines).size).toBe(lines.length);
      }
    }
  });

  it('does not call the star young where it strips a hydrogen envelope late', () => {
    const lost: HistoryEntry = {
      time: 2.9e9,
      stage: 'evolution',
      event: 'envelope-lost',
    };
    expect(entryLine(lost, () => undefined)).toBe('The star stripped away the hydrogen envelope');
  });
});
