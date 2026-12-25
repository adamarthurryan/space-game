import { describe, expect, it } from 'vitest';
import { addAlarm, addNode, assignShip, createFleet } from '../../../gameplay/game/actions';
import { createSandboxWorld } from '../../../generation/scenarios/scenario';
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
    expect(triggerText(w, { kind: 'plan-item', itemId: 'nope' })).toBe("The node's burn start");
    const a = w.alarms['alarm-1']!;
    expect(scopeText(w, a)).toBe('All ships');
    expect(alarmSummary(w, a)).toBe('Impact · 1 h before');
    createFleet(w, 'Haulers');
    const r = addAlarm(w, {
      scope: { kind: 'fleet', fleetId: 'fleet-1' },
      trigger: { kind: 'event-type', type: 'soi-change', targetId: 'moon', once: true },
      leadTime: 0,
    });
    const f = w.alarms[r.ok ? r.value : '']!;
    expect(scopeText(w, f)).toBe('Haulers (fleet)');
    expect(alarmSummary(w, f)).toBe('SOI change at Moon · once · at the event');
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
    });
    addAlarm(w, {
      scope: { kind: 'ship', shipId: 'ship-1' },
      trigger: node,
      leadTime: 0,
    });
    addAlarm(w, {
      scope: { kind: 'ship', shipId: 'ship-2' },
      trigger: node,
      leadTime: 0,
    });
    expect(shipAlarms(w, 'ship-1').map((x) => [x.alarm.id, x.fleet])).toEqual([
      ['alarm-2', true],
      ['alarm-3', false],
    ]);
    expect(nextFireText(w, 'alarm-2', 0)).toBe('in 1 h 50 min');
    expect(nextFireText(w, 'alarm-4', 0)).toBe('no occurrence');
  });
});

describe('node alarm wording (S12-24)', () => {
  it('names the node by its number in the plan: "Node 2\'s burn start"', () => {
    const w = createSandboxWorld();
    addNode(w, 'ship-1', { t: 3600 });
    const r = addNode(w, 'ship-1', { t: 7200 });
    const nodeId = r.ok ? r.value : '';
    const trigger = { kind: 'plan-item', itemId: nodeId } as const;
    expect(triggerText(w, trigger, 'ship-1')).toBe("Node 2's burn start");
    expect(triggerText(w, trigger)).toBe("Node 2's burn start");
    const a = addAlarm(w, { scope: { kind: 'ship', shipId: 'ship-1' }, trigger, leadTime: 300 });
    expect(alarmSummary(w, w.alarms[a.ok ? a.value : '']!)).toBe(
      "Node 2's burn start · 5 min before",
    );
  });
});
