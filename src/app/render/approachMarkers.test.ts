import { beforeEach, describe, expect, it } from 'vitest';
import type { ApproachInfo } from '../../model/sim/proximity';
import { approachesFor } from '../../model/sim/proximity';
import { spawnShip } from '../../gameplay/game/actions';
import { createSandboxWorld } from '../../generation/scenarios/scenario';
import { setTarget } from '../../model/sim/target';
import type { World } from '../../model/sim/world';
import { approachPicks, approachText, pathPointIn, placeApproaches } from './approachMarkers';

const ca = (t: number, distance: number, rendezvous = false): ApproachInfo => ({
  t,
  distance,
  speed: 0.0012,
  parentId: 'earth',
  rendezvous,
});

const fmt = {
  distance: (km: number) => `${(km * 1000).toFixed(1)} m`,
  speed: (v: number) => `${(v * 1000).toFixed(2)} m/s`,
  countdown: (s: number) => `${Math.round(s)} s`,
};

describe('approachPicks (S9-10)', () => {
  it('CA 1 and CA 2, and CA min when it is neither', () => {
    const list = [ca(100, 5), ca(200, 3), ca(300, 1), ca(400, 2)];
    expect(approachPicks(list, 0).map((p) => [p.key, p.approach.t])).toEqual([
      ['ca-1', 100],
      ['ca-2', 200],
      ['ca-min', 300],
    ]);
  });

  it('no CA min when the closest is CA 1 or CA 2; only approaches from t', () => {
    expect(approachPicks([ca(100, 5), ca(200, 1), ca(300, 3)], 0).map((p) => p.key)).toEqual([
      'ca-1',
      'ca-2',
    ]);
    expect(approachPicks([ca(100, 1), ca(200, 5), ca(300, 3)], 150).map((p) => p.label)).toEqual([
      'CA 1',
      'CA 2',
    ]);
    expect(approachPicks([ca(100, 1)], 0).map((p) => p.label)).toEqual(['CA 1']);
    expect(approachPicks([], 0)).toEqual([]);
  });
});

describe('approachText (S9-10)', () => {
  it('distance, speed, countdown and ✓ Rendezvous', () => {
    const [p] = approachPicks([ca(160, 0.34, true)], 0);
    expect(approachText(p!, 10, fmt)).toBe('CA 1 · 340.0 m · 1.20 m/s · in 150 s · ✓ Rendezvous');
    const [q] = approachPicks([ca(160, 12)], 0);
    expect(approachText(q!, 10, fmt)).not.toContain('Rendezvous');
  });

  it('clamps the distance from the surface at 0', () => {
    const [p] = approachPicks([ca(100, -0.002)], 0);
    expect(approachText(p!, 0, fmt)).toContain('· 0.0 m ·');
  });
});

/** Kestrel's state with 0.5 m/s more radial speed: back within a metre every orbit. */
function partner(w: World): string {
  const o = w.ships['ship-1']!.orbit;
  const k = 0.0005 / Math.hypot(o.r.x, o.r.y, o.r.z);
  const v = { x: o.v.x + k * o.r.x, y: o.v.y + k * o.r.y, z: o.v.z + k * o.r.z };
  const r = spawnShip(w, { designId: 'starship', orbit: { ...o, r: { ...o.r }, v } });
  if (!r.ok) throw new Error(r.error);
  return r.value;
}

describe('placeApproaches (S9-10)', () => {
  let w: World;
  beforeEach(() => {
    w = createSandboxWorld();
  });

  it('places the markers on the path, the target beside them, the ghost at CA 1 or the pick', () => {
    const id = partner(w);
    setTarget(w, 'ship-1', { kind: 'ship', id });
    const approaches = approachesFor(w, 'ship-1');
    expect(approaches.length).toBeGreaterThan(2);
    const p = {
      shipId: 'ship-1',
      segments: w.derived.trajectories['ship-1']!.segments,
      approaches,
      target: { kind: 'ship' as const, id },
      frameBodyId: 'earth',
      viewTime: 0,
      draft: false,
      picked: null,
    };
    const placed = placeApproaches(w, p);
    expect(placed.map((x) => x.key)).toEqual(['ca-1', 'ca-2']);
    expect(placed.map((x) => x.ghost)).toEqual([true, false]);
    for (const x of placed) {
      const d = Math.hypot(
        x.ship.x - x.targetPos.x,
        x.ship.y - x.targetPos.y,
        x.ship.z - x.targetPos.z,
      );
      expect(Math.abs(d - x.approach.distance)).toBeLessThan(1e-6);
    }
    expect(placeApproaches(w, { ...p, picked: 'ca-2' }).map((x) => x.ghost)).toEqual([false, true]);
    // A pick that isn't shown falls back to CA 1.
    expect(placeApproaches(w, { ...p, picked: 'ca-min' })[0]!.ghost).toBe(true);
  });

  it('pathPointIn is null past the path', () => {
    const segs = w.derived.trajectories['ship-1']!.segments;
    expect(pathPointIn(w, segs, segs.at(-1)!.tEnd + 10, 'earth')).toBeNull();
  });
});
