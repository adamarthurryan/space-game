import { describe, expect, it } from 'vitest';
import { designs } from '../../foundation/content/designs';
import { backbones } from '../../foundation/content/modules/backbones';
import { engines } from '../../foundation/content/modules/engines';
import { tanks } from '../../foundation/content/modules/tanks';
import { validateContent } from '../../foundation/content/registry';
import { validateBodySystem } from '../../model/system/body';
import { stackMembers } from '../../model/sim/stack';
import { ASTEROIDS } from './data/asteroids';
import { createScenario, STRESS_PARAMS } from './scenario';
import {
  createStressWorld,
  STRESS_FLEETS,
  STRESS_MIX,
  STRESS_PAIR_SPACING,
  STRESS_PAIRS,
  STRESS_STACKS,
  stressMix,
} from './stressScenario';
import { shipPointAt } from '../../model/sim/world';

describe('the stress scene (S10-17, test 12)', () => {
  const w = createStressWorld();
  const ships = Object.values(w.ships);

  it('is the same world for the same seed, and another for another seed', () => {
    expect(createStressWorld()).toEqual(w);
    expect(createScenario(STRESS_PARAMS)).toEqual(w);
    const other = createStressWorld(2);
    expect(other.ships['ship-1']!.orbit).not.toEqual(w.ships['ship-1']!.orbit);
  });

  it('has 100 ships in the stated mix, the free ones all with trajectories', () => {
    expect(ships).toHaveLength(100);
    expect(stressMix(100)).toEqual(STRESS_MIX);
    const byFleet = (name: string) => {
      const fleet = Object.values(w.fleets).find((f) => f.name === name)!;
      return ships.filter((s) => s.fleetId === fleet.id);
    };
    for (const [group, name] of Object.entries(STRESS_FLEETS)) {
      expect(byFleet(name), name).toHaveLength(STRESS_MIX[group as keyof typeof STRESS_MIX]);
    }
    const parents = (name: string) => new Set(byFleet(name).map((s) => s.orbit.parentId));
    expect(parents(STRESS_FLEETS.earth)).toEqual(new Set(['earth']));
    expect(parents(STRESS_FLEETS.lunar)).toEqual(new Set(['earth', 'moon']));
    expect(parents(STRESS_FLEETS.helio)).toEqual(new Set(['sun']));
    expect(parents(STRESS_FLEETS.jupiter)).toEqual(new Set(['jupiter']));
    expect(parents(STRESS_FLEETS.escape)).toEqual(new Set(['earth', 'mars', 'venus']));
    for (const s of ships) {
      if (s.status !== 'coasting') continue;
      expect(w.derived.trajectories[s.id]!.segments.length, s.name).toBeGreaterThan(0);
    }
    // About half of the free-flying ships have 1–3 nodes.
    const planned = ships.filter((s) => s.plan.length > 0);
    expect(planned.length).toBeGreaterThan(30);
    expect(planned.length).toBeLessThan(70);
    expect(planned.every((s) => s.plan.length <= 3 && s.status === 'coasting')).toBe(true);
  });

  it('has 6 fleets, the co-orbital pairs, 3 docked stacks and an anchored root', () => {
    expect(Object.keys(w.fleets)).toHaveLength(6);
    const docked = ships.filter((s) => s.status === 'docked');
    expect(docked).toHaveLength(STRESS_STACKS);
    for (const m of docked) expect(stackMembers(w, m.dockedTo!).length).toBe(2);
    const anchored = ships.filter((s) => s.status === 'anchored');
    expect(anchored).toHaveLength(1);
    expect(ASTEROIDS.some((a) => a.id === anchored[0]!.anchoredTo)).toBe(true);
    // Each pair's follower targets its leader, within 50 km of it.
    const followers = ships.filter((s) => s.target?.kind === 'ship');
    expect(followers).toHaveLength(STRESS_PAIRS);
    for (const f of followers) {
      const a = shipPointAt(w, f.id, 0)!.state.r;
      const b = shipPointAt(w, f.target!.id, 0)!.state.r;
      const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      expect(d).toBeGreaterThan(0);
      expect(d).toBeLessThanOrEqual(STRESS_PAIR_SPACING * 1.01);
    }
    // Prospectors fly beside minor bodies, targeting them.
    const prospectors = ships.filter((s) => s.target?.kind === 'body');
    expect(prospectors.length).toBe(STRESS_MIX.asteroid - 1);
    expect(Object.keys(w.derived.approaches).length).toBeGreaterThanOrEqual(prospectors.length);
  });

  it('has the alarms, and passes the content and body-system checks', () => {
    const alarms = Object.values(w.alarms);
    expect(alarms.some((a) => a.isDefault)).toBe(true);
    expect(
      alarms.some(
        (a) =>
          a.scope.kind === 'global' &&
          a.trigger.kind === 'event-type' &&
          a.trigger.type === 'soi-change',
      ),
    ).toBe(true);
    expect(
      alarms.some(
        (a) =>
          a.scope.kind === 'fleet' &&
          a.trigger.kind === 'event-type' &&
          a.trigger.type === 'rendezvous',
      ),
    ).toBe(true);
    expect(alarms.filter((a) => a.trigger.kind === 'plan-item').length).toBeGreaterThan(0);
    expect(validateContent([...backbones, ...engines, ...tanks], [...designs])).toEqual([]);
    expect(validateBodySystem(w.system)).toEqual([]);
  });

  it('scales the mix for another ship count', () => {
    const small = createStressWorld(1, { ships: 20 });
    expect(Object.keys(small.ships)).toHaveLength(20);
    expect(stressMix(20)).toEqual({
      earth: 8,
      lunar: 3,
      helio: 3,
      jupiter: 2,
      asteroid: 2,
      escape: 2,
    });
  });
});
