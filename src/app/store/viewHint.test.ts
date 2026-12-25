import { describe, expect, it } from 'vitest';
import {
  createSandboxWorld,
  createScenario,
  generatedParams,
} from '../../generation/scenarios/scenario';
import { defaultBody, resolveViewHint, startShip } from './viewHint';

describe('the start view (S10-9, S13-28 in planning/sprint-13.md)', () => {
  it('the sandbox starts at Earth with no active ship', () => {
    const w = createSandboxWorld();
    expect(startShip(w)).toBeNull();
    expect(defaultBody(w)).toBe('earth');
    const v = resolveViewHint(w, null, 'system');
    expect(v.activeShipId).toBeNull();
    expect(v.focus).toEqual({ kind: 'body', id: 'earth' });
  });

  it("a generated system starts at the stand-in's planet, with the stand-in active", () => {
    const w = createScenario(generatedParams('42'));
    const planet = w.ships['ship-1']!.orbit.parentId;
    expect(planet).not.toBe(w.system.rootId);
    expect(startShip(w)).toBe('ship-1');
    expect(defaultBody(w)).toBe(planet);
    const v = resolveViewHint(w, null, 'fleets');
    expect(v).toMatchObject({
      activeShipId: 'ship-1',
      focus: { kind: 'body', id: planet },
      frame: { kind: 'body', id: planet },
      leftTab: 'fleets',
    });
  });

  it('falls back to the star with no ship alive', () => {
    const w = createScenario(generatedParams('42'));
    w.ships['ship-1']!.status = 'destroyed';
    expect(startShip(w)).toBeNull();
    expect(defaultBody(w)).toBe(w.system.rootId);
    expect(resolveViewHint(w, null, 'system').activeShipId).toBeNull();
  });
});
