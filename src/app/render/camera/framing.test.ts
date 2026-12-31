import { shapeOf } from '../../../model/system/shape';
import { describe, expect, it } from 'vitest';
import { SMOKE_TLI } from '../../../generation/scenarios/lunarMission';
import { presetOrbit } from '../../../generation/scenarios/sandboxShips';
import { createSandboxWorld } from '../../../generation/scenarios/scenario';
import { addNode, spawnShip } from '../../../gameplay/game/actions';
import { AU_KM } from '../../../foundation/math/units';
import { COMPANION_A, MAX_COMPANION_E } from '../../../generation/systems/companion';
import { MASS_LOSS_MAX_SHARE } from '../../../generation/systems/lateStar';
import { getBody } from '../../../model/system/body';
import { binarySystem } from '../../../model/system/testSystem';
import { burnSegment } from '../../../model/sim/trajectory';
import {
  FAR,
  framingDistance,
  framingDistanceOf,
  MAX_DISTANCE,
  maxDistance,
  minDistance,
  minDistanceOf,
  pathFramingDistance,
} from './framing';

const sys = createSandboxWorld().system;
const apo = (id: string) => {
  const o = getBody(sys, id).orbit!;
  return o.a * (1 + o.e);
};
/** Whether a radius r around the focus fits a 50° field of view from distance d. */
const fits = (r: number, d: number) => Math.atan(r / d) < (25 * Math.PI) / 180;
/** Whether the whole sphere of radius r does, so a point at r from the focus in any direction. */
const fitsAnyTilt = (r: number, d: number) => Math.asin(r / d) < (25 * Math.PI) / 180;

describe('framing', () => {
  it("Jupiter's framing shows Callisto's orbit", () => {
    const d = framingDistance(sys, 'jupiter');
    expect(d).toBeCloseTo(3 * apo('callisto'), 0);
    expect(fits(apo('callisto'), d)).toBe(true);
  });

  it("Earth's framing shows the Moon's orbit", () => {
    const d = framingDistance(sys, 'earth');
    expect(d).toBeCloseTo(3 * apo('moon'), 0);
    expect(fits(apo('moon'), d)).toBe(true);
  });

  it('a body without major moons gives 8 × its radius', () => {
    expect(framingDistance(sys, 'mars')).toBe(8 * getBody(sys, 'mars').radius);
    expect(framingDistance(sys, 'moon')).toBe(8 * getBody(sys, 'moon').radius);
  });

  it('Saturn still frames Iapetus, 2.9 × as far out as Titan', () => {
    expect(framingDistance(sys, 'saturn')).toBeCloseTo(3 * apo('iapetus'), 0);
  });

  it('a heavy moon far beyond the others doesn’t set the framing, unless it is alone (S14-11)', () => {
    const io = getBody(sys, 'io');
    const callisto = getBody(sys, 'callisto');
    const far = {
      ...callisto,
      id: 'far',
      orbit: { ...callisto.orbit!, a: 12 * callisto.orbit!.a },
    };
    const bodies = { ...sys.bodies, far };
    const jupiter = getBody(sys, 'jupiter');
    const withMoons = (childIds: string[]) => ({
      ...sys,
      bodies: { ...bodies, jupiter: { ...jupiter, childIds } },
    });
    expect(framingDistance(withMoons([...jupiter.childIds, 'far']), 'jupiter')).toBe(
      framingDistance(sys, 'jupiter'),
    );
    expect(framingDistance(withMoons([io.id, 'far']), 'jupiter')).toBeCloseTo(3 * apo('io'), 0);
    expect(framingDistance(withMoons(['far']), 'jupiter')).toBeCloseTo(36 * apo('callisto'), -3);
  });

  it("the Sun gives 2 × Neptune's apoapsis", () => {
    expect(framingDistance(sys, 'sun')).toBeCloseTo(2 * apo('neptune'), 0);
    expect(framingDistance(sys, 'sun')).toBeLessThan(MAX_DISTANCE);
  });

  it('the star’s framing ignores a companion star, with planets or without (S16b-24)', () => {
    const binary = binarySystem();
    const planet = getBody(binary, 'planet').orbit!;
    expect(framingDistance(binary, 'star')).toBeCloseTo(2 * planet.a * (1 + planet.e), 0);
    const star = getBody(binary, 'star');
    const bare = {
      ...binary,
      bodies: { ...binary.bodies, star: { ...star, childIds: ['companion'] } },
    };
    expect(framingDistance(bare, 'star')).toBe(8 * star.radius);
  });

  it('a companion’s framing shows the main star wherever it is on its orbit (S16b-24)', () => {
    const binary = binarySystem();
    const o = getBody(binary, 'companion').orbit!;
    const d = framingDistance(binary, 'companion');
    expect(d).toBe(3 * o.a * (1 + o.e));
    expect(fitsAnyTilt(o.a * (1 + o.e), d)).toBe(true);
  });

  it('the camera goes out far enough for the companion’s whole orbit, from either star (S16b-48)', () => {
    // With no companion, as before.
    expect(maxDistance(sys)).toBe(MAX_DISTANCE);
    const binary = binarySystem();
    const c = getBody(binary, 'companion');
    const withOrbit = (a: number, e: number) => ({
      ...binary,
      bodies: { ...binary.bodies, companion: { ...c, orbit: { ...c.orbit!, a, e } } },
    });
    // The widest a generated one can be: stretched by the most mass a red giant can lose.
    const widest = (COMPANION_A[1] * AU_KM) / (1 - MASS_LOSS_MAX_SHARE);
    for (const a of [COMPANION_A[0] * AU_KM, widest]) {
      for (const e of [0, MAX_COMPANION_E]) {
        const s = withOrbit(a, e);
        // From the companion at an apsis, the far end of its orbit is 2a away.
        expect(fitsAnyTilt(2 * a, maxDistance(s))).toBe(true);
        // Its framing isn't cut short, so the main star shows.
        expect(framingDistance(s, 'companion')).toBe(3 * (a * (1 + e)));
        expect(framingDistance(s, 'companion')).toBeLessThanOrEqual(maxDistance(s));
      }
    }
    // The far clip plane is behind all of it, and float32 still places it to a small part of a pixel.
    const far = maxDistance(withOrbit(widest, MAX_COMPANION_E));
    expect(FAR).toBeGreaterThan(2 * (far + 2 * widest));
    const pixel = (2 * far * Math.tan((25 * Math.PI) / 180)) / 2160;
    expect(Math.abs(Math.fround(far) - far)).toBeLessThan(1e-3 * pixel);
  });

  it('the minimum distance is 1.05 × the radius', () => {
    expect(minDistance(sys, 'earth')).toBeCloseTo(1.05 * 6371.0084, 6);
    // A long body's farthest point, so that the camera is never inside it.
    const vesta = sys.bodies['vesta']!;
    expect(minDistance(sys, 'vesta')).toBeCloseTo(1.05 * vesta.radius * shapeOf(vesta)!.reach, 6);
  });
});

describe('ship framing (S5b-12)', () => {
  const world = createSandboxWorld();
  const earthR = getBody(sys, 'earth').radius;

  it('shows the whole of a low Earth orbit, around the ship', () => {
    // Kestrel: a 400 km circular orbit.
    const d = pathFramingDistance(world, 'ship-1', 0);
    const r = earthR + 400;
    expect(fits(2 * r, d)).toBe(true);
    expect(d).toBeGreaterThanOrEqual(3 * earthR);
    expect(d).toBeLessThan(framingDistance(sys, 'earth'));
    expect(framingDistanceOf(world, { kind: 'ship', id: 'ship-1' }, 0)).toBe(d);
    expect(minDistanceOf(world, { kind: 'ship', id: 'ship-1' }, 0)).toBe(0.05);
  });

  it('frames a trans-lunar path out past the Moon, capped by Earth’s framing', () => {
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
    // Before the burn, the path ends at the burn: it frames the low orbit.
    const before = pathFramingDistance(w, r.value, 0);
    expect(before).toBeLessThan(1e5);
    // Just after it, the path runs out to the Moon's SOI.
    const segs = w.derived.trajectories[r.value]!.segments;
    const tEnd = burnSegment(segs, n.ok ? n.value : '')!.burnEnd;
    const after = pathFramingDistance(w, r.value, tEnd + 1);
    expect(after).toBeGreaterThan(apo('moon'));
    expect(after).toBeLessThanOrEqual(framingDistance(sys, 'earth'));
  });

  it('mid-burn, frames the rest of the burn and the path after it (S11-23)', () => {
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
    const segs = w.derived.trajectories[r.value]!.segments;
    const burn = burnSegment(segs, n.ok ? n.value : '')!;
    const before = pathFramingDistance(w, r.value, burn.tStart - 1);
    const mid = pathFramingDistance(w, r.value, (burn.tStart + burn.tEnd) / 2);
    // The burn's osculating orbit at its start is the low orbit; the path after it runs out.
    expect(before).toBeLessThan(1e5);
    expect(mid).toBeGreaterThan(apo('moon'));
    expect(mid).toBeLessThanOrEqual(framingDistance(sys, 'earth'));
  });

  it('frames bodies as before', () => {
    const mars = { kind: 'body', id: 'mars' } as const;
    expect(framingDistanceOf(world, mars, 0)).toBe(framingDistance(sys, 'mars'));
    expect(minDistanceOf(world, mars, 0)).toBe(minDistance(sys, 'mars'));
  });
});
