import { describe, expect, it } from 'vitest';
import { vec3 } from '../../foundation/math/vec3';
import { addTestShip, alarmWorld, escape, leo, runUntilDropped } from './alarmTestKit';
import { bodyStateIn } from '../system/body';
import type { OrbitState } from './ship';
import { MU_STAR, PLANET_RADIUS } from '../system/testSystem';
import {
  clearTargetsOf,
  phaseAngle,
  setTarget,
  targetPhase,
  targetRefusal,
  targetRelative,
  targetStateIn,
} from './target';
import { shipPointAt } from './world';

describe('targets (S7-1, S7-2)', () => {
  it('stores body and ship refs and refuses bad ones', () => {
    const w = alarmWorld([{ orbit: leo }, { orbit: escape }]);
    expect(w.ships['ship-1']!.target).toBeNull();
    setTarget(w, 'ship-1', { kind: 'body', id: 'moon' });
    expect(w.ships['ship-1']!.target).toEqual({ kind: 'body', id: 'moon' });
    expect(targetRefusal(w, 'ship-1', { kind: 'ship', id: 'ship-1' })).toMatch(/itself/);
    expect(targetRefusal(w, 'ship-1', { kind: 'ship', id: 'nope' })).toMatch(/Unknown/);
    expect(targetRefusal(w, 'ship-1', { kind: 'body', id: 'nope' })).toMatch(/Unknown/);
    expect(targetRefusal(w, 'ship-1', { kind: 'ship', id: 'ship-2' })).toBeNull();
    w.ships['ship-2']!.status = 'destroyed';
    expect(targetRefusal(w, 'ship-1', { kind: 'ship', id: 'ship-2' })).toMatch(/destroyed/);
  });

  it('clears targets naming a ship', () => {
    const w = alarmWorld([{ orbit: leo }, { orbit: leo }]);
    setTarget(w, 'ship-1', { kind: 'ship', id: 'ship-2' });
    clearTargetsOf(w, 'ship-2');
    expect(w.ships['ship-1']!.target).toBeNull();
  });

  it('is cleared when the target ship impacts', () => {
    const fall: OrbitState = { parentId: 'planet', t: 0, r: vec3(7000, 0, 0), v: vec3(0, 1, 0) };
    const w = alarmWorld([{ orbit: leo }, { orbit: fall }]);
    setTarget(w, 'ship-1', { kind: 'ship', id: 'ship-2' });
    w.clock.dropOn = { node: false, 'soi-change': false, impact: true };
    runUntilDropped(w, 2000);
    expect(w.ships['ship-2']!.status).toBe('destroyed');
    expect(w.ships['ship-1']!.target).toBeNull();
  });

  it('survives a JSON round trip', () => {
    const w = alarmWorld([{ orbit: leo }]);
    setTarget(w, 'ship-1', { kind: 'body', id: 'moon' });
    const ship = JSON.parse(JSON.stringify(w.ships['ship-1']));
    expect(ship).toEqual(w.ships['ship-1']);
  });
});

describe('targetRelative (S7-5)', () => {
  it('a body target is its state minus the ship’s, in the common frame', () => {
    const w = alarmWorld([{ orbit: leo }]);
    setTarget(w, 'ship-1', { kind: 'body', id: 'moon' });
    const t = 1000;
    const rel = targetRelative(w, 'ship-1', t)!;
    expect(rel.frameId).toBe('planet');
    const moon = bodyStateIn(w.system, 'moon', 'planet', t);
    const ship = shipPointAt(w, 'ship-1', t)!.state;
    expect(rel.relPos.x).toBeCloseTo(moon.r.x - ship.r.x, 6);
    expect(rel.relVel.y).toBeCloseTo(moon.v.y - ship.v.y, 9);
    expect(rel.altitude).toBeCloseTo(rel.distance - 1737.4, 9);
    expect(targetStateIn(w, { kind: 'body', id: 'moon' }, 'planet', t)!.r.x).toBeCloseTo(
      moon.r.x,
      6,
    );
  });

  it('ships in different SOIs are compared in the common ancestor’s frame', () => {
    const w = alarmWorld([{ orbit: leo }]);
    const helio: OrbitState = {
      parentId: 'star',
      t: 0,
      r: vec3(2.2e8, 0, 0),
      v: vec3(0, Math.sqrt(MU_STAR / 2.2e8), 0),
    };
    addTestShip(w, helio);
    setTarget(w, 'ship-1', { kind: 'ship', id: 'ship-2' });
    const rel = targetRelative(w, 'ship-1', 0)!;
    expect(rel.frameId).toBe('star');
    const planet = bodyStateIn(w.system, 'planet', 'star', 0);
    const dx = 2.2e8 - (planet.r.x + 7000);
    const dy = -planet.r.y;
    expect(rel.distance / Math.hypot(dx, dy, planet.r.z) - 1).toBeLessThan(1e-9);
    expect(rel.altitude).toBeUndefined();
  });

  it('keeps metre precision between close ships far from the star', () => {
    const r = 1.5 * 1.496e8;
    const v = Math.sqrt(MU_STAR / r);
    const w = alarmWorld([]);
    addTestShip(w, { parentId: 'star', t: 0, r: vec3(r, 0, 0), v: vec3(0, v, 0) });
    addTestShip(w, { parentId: 'star', t: 0, r: vec3(r, 0.1, 0), v: vec3(0, v, 0) });
    setTarget(w, 'ship-1', { kind: 'ship', id: 'ship-2' });
    expect(Math.abs(targetRelative(w, 'ship-1', 0)!.distance - 0.1)).toBeLessThan(1e-6);
  });

  it('closing gives a negative range rate; past a path end gives null', () => {
    const fall: OrbitState = { parentId: 'planet', t: 0, r: vec3(9000, 0, 0), v: vec3(0, 1, 0) };
    const w = alarmWorld([{ orbit: leo }, { orbit: fall }]);
    setTarget(w, 'ship-2', { kind: 'body', id: 'planet' });
    expect(targetRelative(w, 'ship-2', 100)!.rangeRate).toBeLessThan(0); // falling: closing
    setTarget(w, 'ship-1', { kind: 'ship', id: 'ship-2' });
    const end = w.derived.trajectories['ship-2']!.segments.at(-1)!.tEnd;
    expect(targetRelative(w, 'ship-1', end + 10)).toBeNull();
    expect(targetRelative(w, 'ship-2', 0)!.altitude).toBeCloseTo(9000 - PLANET_RADIUS, 6);
  });
});

describe('targetPhase (S7-14)', () => {
  it('is the moon’s angle ahead of the ship in its direction of motion', () => {
    const w = alarmWorld([{ orbit: leo }], 0.5);
    setTarget(w, 'ship-1', { kind: 'body', id: 'moon' });
    expect(targetPhase(w, 'ship-1', 0)).toBeCloseTo(0.5, 9);
    setTarget(w, 'ship-1', { kind: 'body', id: 'planet' });
    expect(targetPhase(w, 'ship-1', 0)).toBeNull();
    expect(phaseAngle(vec3(1, 0, 0), vec3(0, -1, 0), vec3(0, 0, 1))).toBeCloseTo(-Math.PI / 2, 12);
  });
});
