/**
 * The save version's guard (S10-7 in planning/archive/sprint-10.md, test 5): the kitchen-sink save's
 * shape is the one recorded in save.schema.json for SAVE_VERSION, and the world is plain data.
 */

import { describe, expect, it } from 'vitest';
import { SANDBOX_PARAMS } from '../../generation/scenarios/scenario';
import { SAVE_VERSION, saveShape, toSave } from './save';
import schema from './save.schema.json';
import { KITCHEN_SINK_VIEW, kitchenSinkWorld } from './saveKit';

const CHANGED = "The saved world's shape changed: bump SAVE_VERSION and update save.schema.json";

describe('the save schema (test 5)', () => {
  it('the kitchen sink matches save.schema.json, for SAVE_VERSION', () => {
    const w = kitchenSinkWorld();
    const file = toSave(w, { seed: 0, params: SANDBOX_PARAMS }, KITCHEN_SINK_VIEW);
    expect(schema.version, CHANGED).toBe(SAVE_VERSION);
    expect(saveShape(file), CHANGED).toEqual(schema.shape);
  });

  it('the kitchen sink has every kind of saved state', () => {
    const w = kitchenSinkWorld();
    const ships = Object.values(w.ships);
    expect(ships.some((s) => s.status === 'docked')).toBe(true);
    expect(ships.some((s) => s.status === 'anchored')).toBe(true);
    expect(ships.some((s) => s.status === 'destroyed')).toBe(true);
    expect(ships.some((s) => s.dockArmed && s.target?.kind === 'ship')).toBe(true);
    expect(ships.some((s) => s.target?.kind === 'body')).toBe(true);
    expect(ships.some((s) => s.plan.some((n) => !n.enabled))).toBe(true);
    // Mid-burn, re-based in the planet's frame by an SOI change in the burn (S11-28).
    const burning = ships.find((s) => s.burn !== null)!;
    expect(burning.orbit.parentId).toBe('earth');
    expect(burning.orbit.t).toBeGreaterThan(burning.burn!.tStart);
    expect(burning.orbit.t).toBeLessThan(burning.burn!.tEnd);
    expect(burning.plan.length).toBe(2);
    const triggers = new Set(Object.values(w.alarms).map((a) => a.trigger.kind));
    expect([...triggers].sort()).toEqual(['event-type', 'plan-item', 'time']);
    const scopes = new Set(Object.values(w.alarms).map((a) => a.scope.kind));
    expect([...scopes].sort()).toEqual(['fleet', 'global', 'ship']);
    expect(w.notifications.some((n) => n.dismissed)).toBe(true);
    expect(w.notifications.some((n) => !n.dismissed)).toBe(true);
    expect(w.clock.warpTo).not.toBeNull();
  });

  it('the shape walk rejects data that is not plain', () => {
    class Thing {
      x = 1;
    }
    const bad: [string, unknown][] = [
      ['a Map', new Map([[1, 2]])],
      ['a class instance', new Thing()],
      ['a function', () => 1],
      ['a typed array', new Float64Array(3)],
      ['NaN', NaN],
      ['undefined', undefined],
    ];
    for (const [what, v] of bad) {
      expect(() => saveShape({ ok: 1, nested: [{ v }] }), what).toThrow(/Not plain data/);
    }
    expect(() =>
      saveShape({ n: [1, Infinity, -Infinity, -0], s: 'x', b: true, z: null }),
    ).not.toThrow();
  });

  it('collapses records keyed by ID and merges array elements', () => {
    expect(
      saveShape({ ships: { a: { x: 1 }, b: { x: 2, y: 's' } }, list: [1, 'a', null, { k: true }] }),
    ).toEqual({
      object: {
        list: { array: { anyOf: ['null | number | string', { object: { k: 'boolean' } }] } },
        ships: { record: { object: { x: 'number', 'y?': 'string' } } },
      },
    });
    expect(saveShape({ list: [] })).toEqual({ object: { list: { array: 'never' } } });
  });
});
