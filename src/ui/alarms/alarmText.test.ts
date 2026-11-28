import { describe, expect, it } from 'vitest';
import { addAlarm, addNode, assignShip, createFleet } from '../../game/actions';
import { createSandboxWorld } from '../../gen/scenario';
import { parseDuration } from '../parse';
import {
  alarmSummary,
  formatLead,
  nextFireText,
  scopeText,
  shipAlarms,
  triggerText,
} from './alarmText';

describe('alarm texts (S6-21, S6-22)', () => {
  it('formats lead times exactly, reading back as typed', () => {
    for (const s of [0, 45, 600, 5400, 90_061]) expect(parseDuration(formatLead(s))).toBe(s);
    expect(formatLead(5400)).toBe('1 h 30 min');
  });

  it('describes triggers, scopes and summaries', () => {
    const w = createSandboxWorld();
    expect(triggerText(w, { kind: 'event-type', type: 'soi-enter', targetId: 'moon' })).toBe(
      'SOI entry into Moon',
    );
    expect(triggerText(w, { kind: 'event-type', type: 'soi-exit', targetId: 'earth' })).toBe(
      'SOI exit from Earth',
    );
    expect(triggerText(w, { kind: 'time', t: 0 })).toBe('At 2030-01-01 00:00:00');
    const a = w.alarms['alarm-1']!;
    expect(scopeText(w, a)).toBe('All ships');
    expect(alarmSummary(w, a)).toBe('Impact · 1 h before · pause');
    createFleet(w, 'Haulers');
    const r = addAlarm(w, {
      scope: { kind: 'fleet', fleetId: 'fleet-1' },
      trigger: { kind: 'event-type', type: 'soi-change', targetId: 'moon', once: true },
      leadTime: 0,
      action: 'drop-warp',
    });
    const f = w.alarms[r.ok ? r.value : '']!;
    expect(scopeText(w, f)).toBe('Haulers (fleet)');
    expect(alarmSummary(w, f)).toBe('SOI change at Moon · once · at the event · drop to ×1');
  });

  it("lists a ship's own alarms, then its fleet's, and when they fire next", () => {
    const w = createSandboxWorld();
    createFleet(w, 'A');
    assignShip(w, 'ship-1', 'fleet-1');
    addNode(w, 'ship-1', { t: 7200 });
    const node = { kind: 'event-type' as const, type: 'node' as const };
    addAlarm(w, {
      scope: { kind: 'fleet', fleetId: 'fleet-1' },
      trigger: node,
      leadTime: 600,
      action: 'pause',
    });
    addAlarm(w, {
      scope: { kind: 'ship', shipId: 'ship-1' },
      trigger: node,
      leadTime: 0,
      action: 'pause',
    });
    addAlarm(w, {
      scope: { kind: 'ship', shipId: 'ship-2' },
      trigger: node,
      leadTime: 0,
      action: 'pause',
    });
    expect(shipAlarms(w, 'ship-1').map((x) => [x.alarm.id, x.fleet])).toEqual([
      ['alarm-2', true],
      ['alarm-3', false],
    ]);
    expect(nextFireText(w, 'alarm-2', 0)).toBe('in 1 h 50 min');
    expect(nextFireText(w, 'alarm-4', 0)).toBe('no occurrence');
  });
});
