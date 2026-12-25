/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { generateSystem } from '../../generation/systems/generate';
import type { HistoryEntry } from '../../generation/systems/types';
import { changesText, entryLine, hasLine, STAGE_EVENTS, timeText } from './historyText';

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
      const { history, system } = generateSystem({ seed: `seed-${n}`, epochJd: 2451545 });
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
    expect(changesText(boiled)).toBe(
      'runaway greenhouse yes · water vapour · carbon dioxide 92.3 bar',
    );
    expect(
      changesText({
        stage: 'evolution',
        time: 2e9,
        event: 'large-impact',
        data: { craterKm: 212.4, hotWater: 1 },
        changes: { impactsApplied: 1 },
      }),
    ).toBe('impacts 1 · crater 212 km · hot water');
    expect(changesText({ stage: 'cores', time: 0, event: 'formed', data: { a: 1, mass: 1 } })).toBe(
      '',
    );
  });
});
