import { beforeEach, describe, expect, it } from 'vitest';
import { targetRelative } from '../../../model/sim/target';
import { useWorld } from '../../store/useWorld';
import { resetStores } from './testStores';
import { AUTO_UNITS } from '../format';
import { rangeDirection, relativeSpeedText, targetDetails } from './targetDetails';

beforeEach(resetStores);

describe('targetDetails (S7-6)', () => {
  it('formats the distance, speed and phase; null without a target', () => {
    const s = useWorld.getState();
    expect(targetDetails(s.world, 'ship-1', 0)).toBeNull();
    s.setTarget('ship-1', { kind: 'body', id: 'moon' });
    const d = targetDetails(s.world, 'ship-1', s.world.clock.t)!;
    expect(d.name).toBe('Moon');
    expect(d.distance).toMatch(/^\d{6}\.\d km$/);
    expect(d.phase).toMatch(/°$/);
    s.setTarget('ship-1', { kind: 'body', id: 'mars' });
    const m = targetDetails(s.world, 'ship-1', s.world.clock.t)!;
    expect(m.distance).toMatch(/AU$/);
    expect(m.phase).toBeUndefined();
  });
});

describe('rangeDirection (playtest F-001)', () => {
  it('has no word for a circular orbit about the target (range rate ~0 at orbital speed)', () => {
    expect(rangeDirection(1e-4, 7.7)).toBeNull();
    expect(rangeDirection(-1e-4, 7.7)).toBeNull();
  });
  it('reads at docking speeds', () => {
    // 0.5 m/s straight in, and 3 cm/s mostly closing.
    expect(rangeDirection(-0.0005, 0.0005)).toBe('closing');
    expect(rangeDirection(0.00003, 0.00004)).toBe('separating');
  });
  it('has no word below 1 mm/s or for mostly sideways motion', () => {
    expect(rangeDirection(-5e-7, 5e-7)).toBeNull();
    expect(rangeDirection(-0.01, 1)).toBeNull();
    expect(rangeDirection(-0.1, 1)).toBe('closing');
  });
});

describe('rangeDirection at docking distance over several orbits (S12-21, playtest F-001)', () => {
  it('the closing / separating flip is the real once-per-orbit range oscillation', () => {
    // Two near-identical circular orbits of Earth: Kite 1 km behind Kestrel's twin, nudged by
    // 0.1 m/s radially, so its relative path is the 2:1 ellipse of a slightly eccentric orbit.
    const s = useWorld.getState();
    const t0 = s.world.clock.t;
    const mu = s.world.system.bodies['earth']!.mu;
    const R = 7000;
    const vc = Math.sqrt(mu / R);
    const n = vc / R;
    const period = (2 * Math.PI) / n;
    const lead = s.spawnShip({
      designId: 'starship',
      orbit: { parentId: 'earth', t: t0, r: { x: R, y: 0, z: 0 }, v: { x: 0, y: vc, z: 0 } },
    });
    const th = -1 / R;
    const vr = 1e-4;
    const chase = s.spawnShip({
      designId: 'starship',
      orbit: {
        parentId: 'earth',
        t: t0,
        r: { x: R * Math.cos(th), y: R * Math.sin(th), z: 0 },
        v: {
          x: -vc * Math.sin(th) + vr * Math.cos(th),
          y: vc * Math.cos(th) + vr * Math.sin(th),
          z: 0,
        },
      },
    });
    if (!lead.ok || !chase.ok) throw new Error('spawn failed');
    s.setTarget(chase.value, { kind: 'ship', id: lead.value });
    const w = useWorld.getState().world;

    const orbits = 4;
    const perOrbit = 200;
    let flips = 0;
    let hidden = 0;
    let last: 'closing' | 'separating' | null = null;
    let lastSign = 0;
    let signChanges = 0;
    let hiddenRuns = 0;
    let wasHidden = false;
    for (let i = 0; i <= orbits * perOrbit; i++) {
      const rel = targetRelative(w, chase.value, t0 + (i / perOrbit) * period)!;
      expect(rel.distance).toBeGreaterThan(0.5);
      expect(rel.distance).toBeLessThan(1.5);
      const sign = Math.sign(rel.rangeRate);
      if (lastSign !== 0 && sign !== 0 && sign !== lastSign) signChanges++;
      if (sign !== 0) lastSign = sign;
      const d = rangeDirection(rel.rangeRate, rel.relSpeed);
      if (d === null && !wasHidden) hiddenRuns++;
      wasHidden = d === null;
      if (d === null) hidden++;
      else {
        if (last !== null && d !== last) flips++;
        last = d;
      }
    }
    // The range rate turns twice an orbit (one oscillation per orbit), and the word follows it:
    // the flip is real, not noise.
    expect(signChanges).toBe(2 * orbits);
    expect(flips).toBeGreaterThanOrEqual(2 * orbits - 1);
    expect(flips).toBeLessThanOrEqual(2 * orbits);
    // The band hides only the turns, where the motion is mostly sideways: one stretch around
    // each turn (the first at the start). At 1 km the inertial relative speed is mostly the
    // orbit's turning (n × 1 km ≈ 1.1 m/s), so the turns take about a fifth of the orbit.
    expect(hiddenRuns).toBe(2 * orbits + 1);
    expect(hidden / (orbits * perOrbit)).toBeLessThan(0.25);
  });
});

describe('relativeSpeedText (S12-35)', () => {
  it('keeps two decimals of m/s up to 1 km/s, so docking speeds keep their width', () => {
    expect(relativeSpeedText(0.00098)).toBe('0.98 m/s');
    expect(relativeSpeedText(0.00103)).toBe('1.03 m/s');
    expect(relativeSpeedText(0.34)).toBe('340.00 m/s');
    expect(relativeSpeedText(0.999999)).toBe('1.00 km/s');
    expect(relativeSpeedText(7.6712)).toBe('7.67 km/s');
  });

  it('with km/s set, m/s below 1 m/s only', () => {
    const u = { ...AUTO_UNITS, speed: 'km/s' as const };
    expect(relativeSpeedText(0.00035, u)).toBe('0.35 m/s');
    expect(relativeSpeedText(0.0009999, u)).toBe('0.001 km/s');
    expect(relativeSpeedText(0.012, u)).toBe('0.012 km/s');
  });
});
