import { describe, expect, it } from 'vitest';
import { SMOKE_TLI } from '../../generation/scenarios/lunarMission';
import { presetOrbit } from '../../generation/scenarios/sandboxShips';
import { createSandboxWorld } from '../../generation/scenarios/scenario';
import { addNode, spawnShip } from '../../gameplay/game/actions';
import { dot, norm, sub, vec3 } from '../../foundation/math/vec3';
import { bodyStateIn } from '../../model/system/body';
import { segmentStateAt, type ThrustSegment } from '../../model/sim/trajectory';
import { burnTicks, tickEndsInto, TICK_PX } from './burnTicks';
import type { FrameCamera } from './mapFrame';
import { projectScenePoint, type ScreenPoint } from './screenDash';

function tli() {
  const w = createSandboxWorld();
  const r = spawnShip(w, {
    designId: 'starship',
    orbit: presetOrbit(w.system, 'leo-lunar-plane', 0),
  });
  if (!r.ok) throw new Error(r.error);
  const n = addNode(w, r.value, {
    t: SMOKE_TLI.dt,
    dv: { prograde: SMOKE_TLI.dv, normal: 0, radial: 0 },
  });
  if (!n.ok) throw new Error(n.error);
  const segs = w.derived.trajectories[r.value]!.segments;
  return { w, id: r.value, nodeId: n.value, segs, burn: segs[1] as ThrustSegment };
}

describe('burnTicks (S11-23)', () => {
  it('ticks the burn’s start and end, on the path, along its direction', () => {
    const { w, id, nodeId, segs, burn } = tli();
    const ticks = burnTicks(w.system, id, segs, 0, 'earth');
    expect(ticks.map((k) => [k.at, k.nodeId, k.t])).toEqual([
      ['start', nodeId, burn.burnStart],
      ['end', nodeId, burn.burnEnd],
    ]);
    for (const k of ticks) {
      const s = segmentStateAt(w.system, burn, k.t);
      expect(norm(sub(k.pos, s.r))).toBeLessThan(1e-9);
      expect(dot(k.dir, s.v) / (norm(k.dir) * norm(s.v))).toBeGreaterThan(1 - 1e-12);
    }
  });

  it('drops the ticks the view time has passed, and offsets them into another frame', () => {
    const { w, id, segs, burn } = tli();
    const mid = (burn.tStart + burn.tEnd) / 2;
    expect(burnTicks(w.system, id, segs, mid, 'earth').map((k) => k.at)).toEqual(['end']);
    expect(burnTicks(w.system, id, segs, burn.tEnd, 'earth')).toEqual([]);
    const [start] = burnTicks(w.system, id, segs, 0, 'moon');
    const off = bodyStateIn(w.system, 'earth', 'moon', burn.tStart).r;
    const want = segmentStateAt(w.system, burn, burn.tStart).r;
    expect(
      norm(sub(start!.pos, vec3(want.x + off.x, want.y + off.y, want.z + off.z))),
    ).toBeLessThan(1e-6);
  });

  it('has none for a burn of zero duration', () => {
    const w = createSandboxWorld();
    const r = spawnShip(w, { designId: 'starship', orbit: presetOrbit(w.system, 'leo', 0) });
    if (!r.ok) throw new Error(r.error);
    addNode(w, r.value, { t: 1000 });
    const segs = w.derived.trajectories[r.value]!.segments;
    expect(segs.some((s) => s.kind === 'thrust')).toBe(true);
    expect(burnTicks(w.system, r.value, segs, 0, 'earth')).toEqual([]);
  });
});

const cam: FrameCamera = {
  position: vec3(0, 0, 10),
  forward: vec3(0, 0, -1),
  up: vec3(0, 1, 0),
  right: vec3(1, 0, 0),
  fovRad: Math.PI / 3,
  width: 800,
  height: 600,
  pixelRatio: 1,
};

describe('tickEndsInto (S11-23)', () => {
  const sp = (o: Float32Array, i: number): ScreenPoint =>
    projectScenePoint(cam, o[3 * i]!, o[3 * i + 1]!, o[3 * i + 2]!, { x: 0, y: 0, depth: 0 });

  it('is TICK_PX long on screen, centred on the point, square to the path', () => {
    const out = new Float32Array(6);
    const p = vec3(1, 0.5, 0);
    for (const dir of [vec3(1, 0, 0), vec3(1, 1, 0), vec3(0.3, -1, 0.2)]) {
      expect(tickEndsInto(cam, p, dir, TICK_PX, out)).toBe(true);
      const a = sp(out, 0);
      const b = sp(out, 1);
      const c = projectScenePoint(cam, p.x, p.y, p.z, { x: 0, y: 0, depth: 0 });
      const d = projectScenePoint(cam, p.x + dir.x * 1e-3, p.y + dir.y * 1e-3, p.z + dir.z * 1e-3, {
        x: 0,
        y: 0,
        depth: 0,
      });
      expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeCloseTo(TICK_PX, 1);
      expect((a.x + b.x) / 2).toBeCloseTo(c.x, 3);
      expect((a.y + b.y) / 2).toBeCloseTo(c.y, 3);
      const tx = d.x - c.x;
      const ty = d.y - c.y;
      expect(Math.abs((b.x - a.x) * tx + (b.y - a.y) * ty) / Math.hypot(tx, ty)).toBeLessThan(0.05);
    }
  });

  it('is refused behind the camera, or along the view', () => {
    const out = new Float32Array(6);
    expect(tickEndsInto(cam, vec3(0, 0, 20), vec3(1, 0, 0), TICK_PX, out)).toBe(false);
    expect(tickEndsInto(cam, vec3(0, 0, 0), vec3(0, 0, 1), TICK_PX, out)).toBe(false);
    expect(tickEndsInto(cam, vec3(0, 0, 0), vec3(0, 0, 0), TICK_PX, out)).toBe(false);
  });
});
