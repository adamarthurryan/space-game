import { describe, expect, it } from 'vitest';
import { createSandboxWorld } from '../../../generation/scenarios/scenario';
import type { UpcomingEvent } from '../../../model/sim/upcoming';
import { burnLabel, eventTooltip } from './eventText';

const { system } = createSandboxWorld();
const ev = (kind: UpcomingEvent['kind'], extra: Partial<UpcomingEvent> = {}): UpcomingEvent => ({
  shipId: 'ship-1',
  kind,
  t: 86_400 + 3600 * 4,
  segmentIndex: 0,
  parentId: 'earth',
  enabled: true,
  ...extra,
});

describe('eventTooltip (S5-8)', () => {
  it('names the event, with date, countdown and Δv for nodes', () => {
    expect(eventTooltip(system, ev('burn-start', { dvApplied: 3.131, nodeNumber: 2 }), 0)).toBe(
      'Burn start · node 2 · 2030-01-02 04:00:00 · in 1 d 04 h · Δv 3.13 km/s',
    );
    expect(eventTooltip(system, ev('burn-start', { enabled: false, nodeNumber: 1 }), 0)).toBe(
      'Burn start · node 1 (disabled) · 2030-01-02 04:00:00 · in 1 d 04 h',
    );
    expect(eventTooltip(system, ev('soi-enter', { bodyId: 'moon' }), 0)).toMatch(
      /^Moon SOI entry · /,
    );
    expect(eventTooltip(system, ev('soi-exit', { bodyId: 'sun' }), 0)).toMatch(
      /^Earth SOI exit · /,
    );
    expect(eventTooltip(system, ev('impact', { bodyId: 'moon' }), 0)).toMatch(/^Moon impact · /);
  });

  it("labels a burn's ends with its duration at the start (S11-24)", () => {
    const burn = { nodeNumber: 2, burnStart: 1000, burnEnd: 1250, dvApplied: 3.131 };
    expect(eventTooltip(system, ev('burn-start', burn), 0)).toBe(
      'Burn start · node 2 · 4 min 10 s · 2030-01-02 04:00:00 · in 1 d 04 h · Δv 3.13 km/s',
    );
    expect(eventTooltip(system, ev('burn-end', burn), 0)).toMatch(/^Burn end · node 2 · 2030-/);
    expect(burnLabel('start', 1, 29.5)).toBe('Burn start · node 1 · 29 s');
    expect(burnLabel('start', 1, 0)).toBe('Burn start · node 1');
  });
});
