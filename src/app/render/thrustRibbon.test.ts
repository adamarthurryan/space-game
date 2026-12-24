import { describe, expect, it } from 'vitest';
import { SMOKE_TLI } from '../../generation/scenarios/lunarMission';
import { presetOrbit } from '../../generation/scenarios/sandboxShips';
import { createSandboxWorld } from '../../generation/scenarios/scenario';
import { addNode, spawnShip } from '../../gameplay/game/actions';
import {
  createRibbonBuffers,
  createRibbonMaterial,
  dashDrawn,
  RIBBON_CORE_PX,
  RIBBON_WIDTH_PX,
  writeRibbonVertices,
} from './thrustRibbon';
import { firstNodeSegment } from './trajectoryGeometry';
import { DASH_PX, GAP_PX } from './trajectoryMaterial';

const pts = new Float32Array([0, 0, 0, 10, 0, 0, 10, 5, 0]);
const vertex = (a: Float32Array, i: number) => [a[3 * i], a[3 * i + 1], a[3 * i + 2]];

describe('writeRibbonVertices (S11-23)', () => {
  it('writes two vertices per point, with the point, its neighbours and a side each', () => {
    const buf = createRibbonBuffers(8);
    const indices = writeRibbonVertices(buf, pts, new Float32Array([0, 10, 15]), 3);
    expect(indices).toBe(12);
    for (let k = 0; k < 3; k++) {
      const p = vertex(pts, k);
      const prev = vertex(pts, Math.max(0, k - 1));
      const next = vertex(pts, Math.min(2, k + 1));
      for (const s of [0, 1]) {
        const v = 2 * k + s;
        expect(vertex(buf.position, v)).toEqual(p);
        expect(vertex(buf.prev, v)).toEqual(prev);
        expect(vertex(buf.next, v)).toEqual(next);
        expect(buf.side[v]).toBe(s === 0 ? -1 : 1);
        // Both sides of a point share its distance: a dash's gap crosses the whole width.
        expect(buf.lineDistance[v]).toBe([0, 10, 15][k]);
      }
    }
  });

  it('indexes two triangles per step, all within the points written', () => {
    const buf = createRibbonBuffers(4);
    expect(Array.from(buf.index.subarray(0, 12))).toEqual([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4]);
    expect(buf.index.length).toBe(18);
    expect(Math.max(...buf.index)).toBe(7);
  });

  it('draws nothing for fewer than two points, and caps at its size', () => {
    const buf = createRibbonBuffers(2);
    expect(writeRibbonVertices(buf, pts, null, 1)).toBe(0);
    expect(writeRibbonVertices(buf, pts, null, 3)).toBe(6);
    // The last point written is its own next.
    expect(vertex(buf.next, 3)).toEqual(vertex(pts, 1));
    // Solid: no distances.
    expect(Array.from(buf.lineDistance)).toEqual([0, 0, 0, 0]);
  });

  it('dashes as the trajectory lines: 8 px on, 6 px off (decision 124)', () => {
    const m = createRibbonMaterial();
    expect(m.uniforms.dashSize.value).toBe(DASH_PX);
    expect(m.uniforms.totalSize.value).toBe(DASH_PX + GAP_PX);
    expect([0, 4, 8, 9, 13, 14, 22, 23].map((d) => dashDrawn(d))).toEqual([
      true,
      true,
      true,
      false,
      false,
      true,
      true,
      false,
    ]);
    // A 3 px core inside the glow.
    expect(m.uniforms.halfWidth.value).toBe(RIBBON_WIDTH_PX / 2);
    expect(m.uniforms.core.value).toBeCloseTo(RIBBON_CORE_PX / RIBBON_WIDTH_PX, 12);
    m.dispose();
  });

  it('a planned burn is dashed, a running one solid (decision 124)', () => {
    const w = createSandboxWorld();
    const r = spawnShip(w, {
      designId: 'starship',
      orbit: presetOrbit(w.system, 'leo-lunar-plane', 0),
    });
    if (!r.ok) throw new Error(r.error);
    addNode(w, r.value, {
      t: SMOKE_TLI.dt,
      dv: { prograde: SMOKE_TLI.dv, normal: 0, radial: 0 },
    });
    const segs = w.derived.trajectories[r.value]!.segments;
    expect(segs[1]!.kind).toBe('thrust');
    // The layer dashes segments after firstNodeSegment: before the burn, the burn is dashed.
    expect(1 > firstNodeSegment(segs, 0)).toBe(true);
    // Once it has started it is the path flown: solid.
    const mid = (segs[1]!.tStart + segs[1]!.tEnd) / 2;
    expect(firstNodeSegment(segs, mid)).toBe(Infinity);
  });
});
