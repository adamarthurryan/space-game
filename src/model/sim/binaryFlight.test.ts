/**
 * Flight in a wide binary (S16b-23 in planning/sprint-16b.md): a ship on a closed orbit round the
 * main star passes through the companion's sphere of influence, over a hundred AU across, and
 * comes back to the main star's frame.
 */
import { describe, expect, it } from 'vitest';
import { registry } from '../../foundation/content/registry';
import { AU_KM, SECONDS_PER_JULIAN_YEAR as YEAR } from '../../foundation/math/units';
import { add, cross, norm, sub, vec3 } from '../../foundation/math/vec3';
import { elementsFromState } from '../../foundation/orbital/elements';
import { lambertInto } from '../../foundation/orbital/lambert';
import { bodyWorldState, getBody, type BodyId } from '../system/body';
import { binarySystem, MU_STAR } from '../system/testSystem';
import { setWarpIndex, WARP_STEPS } from './clock';
import { createEventRegistry, registerShipHandlers } from './events';
import { createShip, type OrbitState } from './ship';
import { computeTrajectory, segmentStart, segmentStateAt, type Segment } from './trajectory';
import { addShip, advanceWorld, createWorld, shipPointAt } from './world';

const sys = binarySystem();
const soi = getBody(sys, 'companion').soiRadius!;
const TOF = 900 * YEAR;

/** From 5 AU, on the ellipse that passes 10 AU from the companion's centre after `TOF`, unpulled. */
function start(): OrbitState {
  const goal = add(bodyWorldState(sys, 'companion', TOF).r, vec3(0, 0, 10 * AU_KM));
  // Starting on the far side of the star, a little off the line to the goal.
  const back = -5 / (norm(goal) / AU_KM);
  const r = vec3(goal.x * back, goal.y * back + 0.5 * AU_KM, goal.z * back);
  const v = vec3(0, 0, 0);
  const v2 = vec3(0, 0, 0);
  expect(lambertInto(MU_STAR, r, goal, TOF, cross(r, vec3(-r.y, r.x, 0)), v, v2)).toBe(true);
  return { parentId: 'star', t: 0, r, v };
}

const inWorld = (parentId: BodyId, t: number, s: { r: OrbitState['r']; v: OrbitState['v'] }) => {
  const b = bodyWorldState(sys, parentId, t);
  return { r: add(s.r, b.r), v: add(s.v, b.v) };
};

describe('flight to the companion (S16b-23)', () => {
  const s0 = start();
  const segs = computeTrajectory(sys, s0, { horizonCap: 5000 * YEAR });

  it('a closed orbit round the main star enters the companion’s SOI and leaves it again', () => {
    expect(elementsFromState(MU_STAR, s0).e).toBeLessThan(1);
    expect(segs.slice(0, 3).map((s) => [s.parentId, s.endEvent, s.endTargetId])).toEqual([
      ['star', 'soi-enter', 'companion'],
      ['companion', 'soi-exit', 'star'],
      ['star', segs[2]!.endEvent, segs[2]!.endTargetId],
    ]);
    // Not a graze, and the sphere is no small part of the companion's distance.
    const inside = segmentStateAt(sys, segs[1]!, (segs[1]!.tStart + segs[1]!.tEnd) / 2);
    expect(norm(inside.r)).toBeLessThan(0.5 * soi);
    expect(soi / norm(bodyWorldState(sys, 'companion', segs[1]!.tStart).r)).toBeGreaterThan(0.3);
  });

  it('position and velocity are continuous at both crossings', () => {
    for (const [a, b] of [
      [segs[0]!, segs[1]!],
      [segs[1]!, segs[2]!],
    ] as [Segment, Segment][]) {
      expect(b.tStart).toBe(a.tEnd);
      const end = inWorld(a.parentId, a.tEnd, segmentStateAt(sys, a, a.tEnd));
      const next = inWorld(b.parentId, b.tStart, segmentStart(b));
      expect(norm(sub(end.r, next.r)) / norm(end.r)).toBeLessThan(1e-9);
      expect(norm(sub(end.v, next.v)) / norm(end.v)).toBeLessThan(1e-9);
      const c = bodyWorldState(sys, 'companion', a.tEnd);
      expect(norm(sub(end.r, c.r)) / soi).toBeCloseTo(1, 6);
    }
  });

  it('played at the fastest warp, ten years predicted at a time, it flies the same path', () => {
    const w = createWorld(sys);
    addShip(w, createShip('s', 1, 'S', registry.design('starship')!, s0));
    const reg = createEventRegistry();
    registerShipHandlers(reg);
    setWarpIndex(w.clock, WARP_STEPS.length - 1);
    const frames: BodyId[] = ['star'];
    for (let k = 0; k < 100_000 && w.clock.t < segs[1]!.tEnd + 20 * YEAR; k++) {
      advanceWorld(w, 1, reg);
      const p = shipPointAt(w, 's', w.clock.t)!;
      if (p.parentId !== frames.at(-1)) frames.push(p.parentId);
    }
    expect(w.clock.t).toBeGreaterThan(segs[1]!.tEnd);
    expect(frames).toEqual(['star', 'companion', 'star']);
    const t = w.clock.t;
    const flown = shipPointAt(w, 's', t)!.state;
    const planned = segmentStateAt(sys, segs[2]!, t);
    expect(norm(sub(flown.r, planned.r)) / norm(planned.r)).toBeLessThan(1e-6);
  });
});
