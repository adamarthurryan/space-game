/**
 * Match planes with target (decision S7-18 in planning/archive/sprint-7.md): at the next AN or DN of the
 * ship's path against the target's orbit plane, the velocity is rotated about r̂ into that plane.
 */

import { cross, dot, norm, type Vec3 } from '../../foundation/math/vec3';
import { meanOrbitNormal } from '../../foundation/orbital/propagate';
import type { BodyId } from '../../model/system/body';
import type { ShipId } from '../../model/sim/ship';
import { targetPoint, targetName, type TargetRef } from '../../model/sim/target';
import type { World } from '../../model/sim/world';
import { planeAfter, rotateInto, single } from './basic';
import { unit } from './burn';
import { contextAt, isError, shipStart } from './context';
import { passageOnPath, startSegment } from './path';
import { emptyInfo, toolError, type ToolSolution } from './types';

/** Below this relative inclination the planes already match, rad. */
export const PLANES_MATCHED = 0.001 * (Math.PI / 180);

/**
 * The target's orbit normal around `parentId` at t (S7-18): a body's mean orbit normal, or a
 * ship's angular momentum direction then; null if the target doesn't orbit that body then.
 */
export function targetPlaneNormal(
  world: World,
  ref: TargetRef,
  parentId: BodyId,
  t: number,
): Vec3 | null {
  if (ref.kind === 'body') {
    const b = world.system.bodies[ref.id];
    if (!b?.orbit || b.parentId !== parentId) return null;
    return meanOrbitNormal(b.orbit, t);
  }
  const p = targetPoint(world, ref, t);
  if (!p || p.parentId !== parentId) return null;
  const h = cross(p.state.r, p.state.v);
  return norm(h) > 0 ? unit(h) : null;
}

const angle = (a: Vec3, b: Vec3) => Math.acos(Math.max(-1, Math.min(1, dot(a, b))));

export function matchPlanes(
  world: World,
  shipId: ShipId,
  p: { at: 'soonest' | 'an' | 'dn' },
): ToolSolution {
  const ref = world.ships[shipId]?.target;
  if (!ref) return toolError('Needs a target');
  const start = shipStart(world, shipId);
  if (isError(start)) return toolError(start.error);
  const seg = startSegment(start);
  if (!seg) return toolError('That is past the end of the prediction');
  const t0 = Math.max(start.tFrom, seg.tStart);
  const name = targetName(world, ref) ?? ref.id;
  const parentName = world.system.bodies[seg.parentId]!.name;
  const n0 = targetPlaneNormal(world, ref, seg.parentId, t0);
  if (!n0) return toolError(`${name} doesn't orbit ${parentName}`);
  const c0 = contextAt(world, start, t0);
  if (isError(c0)) return toolError(c0.error);
  const rel = angle(c0.hHat, n0);
  if (rel < PLANES_MATCHED) return toolError(`Already in ${name}'s plane`);

  // The nodes against the target's plane, evaluated with its normal as the pole.
  const poleOf = (parentId: BodyId, t: number) =>
    parentId === seg.parentId ? targetPlaneNormal(world, ref, parentId, t) : null;
  const options: { key: 'an' | 'dn'; t: number }[] = [];
  const an = passageOnPath(world, start.segments, 'ascending-node', start.tFrom, poleOf);
  const dn = passageOnPath(world, start.segments, 'descending-node', start.tFrom, poleOf);
  if (an !== null) options.push({ key: 'an', t: an });
  if (dn !== null) options.push({ key: 'dn', t: dn });
  if (options.length === 0) return toolError(`No crossing of ${name}'s plane ahead on the path`);

  const info = emptyInfo();
  info.readouts.push({ key: 'Relative inclination', value: rel, unit: 'rad' });
  const built = options.map((o) => {
    const c = contextAt(world, start, o.t);
    if (isError(c)) return { ...o, error: c.error };
    const n = targetPlaneNormal(world, ref, c.parentId, o.t);
    if (!n) return { ...o, error: `${name} doesn't orbit ${parentName}` };
    const dv = rotateInto(c, n);
    if (isError(dv)) return { ...o, error: dv.error };
    info.readouts.push({
      key: o.key === 'an' ? 'Δv at AN' : 'Δv at DN',
      value: norm(dv),
      unit: 'km/s',
    });
    return { ...o, c, dv };
  });
  const pick =
    p.at === 'soonest'
      ? built.reduce((a, b) => (b.t < a.t ? b : a))
      : built.find((b) => b.key === p.at);
  if (!pick) return toolError(`No ${p.at === 'an' ? 'ascending' : 'descending'} node ahead`);
  if ('error' in pick) return toolError(pick.error);
  return single(world, pick.c, pick.dv, planeAfter(pick.c, pick.dv), info);
}
