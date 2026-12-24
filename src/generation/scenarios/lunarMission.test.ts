import { describe, expect, it } from 'vitest';
import { norm } from '../../foundation/math/vec3';
import { elementsFromState } from '../../foundation/orbital/elements';
import { addShip } from '../../model/sim/world';
import { createShip, shipStats } from '../../model/sim/ship';
import { registry } from '../../foundation/content/registry';
import {
  findTli,
  lunarArrival,
  MAX_TOF,
  SMOKE_TLI,
  starshipPropulsion,
  TLI_BAND,
  tliNode,
} from './lunarMission';
import { presetOrbit } from './sandboxShips';
import { createSandboxWorld } from './scenario';

const DAY = 86_400;

describe('the LEO (lunar plane) preset', () => {
  it('is a 200 km circular orbit in the Moon’s plane', () => {
    const w = createSandboxWorld();
    const o = presetOrbit(w.system, 'leo-lunar-plane', 0);
    const earth = w.system.bodies['earth']!;
    const el = elementsFromState(earth.mu, o);
    expect(el.e).toBeLessThan(1e-12);
    expect(norm(o.r) - earth.radius).toBeCloseTo(200, 9);
    addShip(w, createShip('ship-9', 9, 'S', registry.design('starship')!, o));
    expect(w.derived.trajectories['ship-9']!.segments[0]!.endEvent).toBe('horizon');
  });
});

describe('findTli', () => {
  it('finds a direct transfer with a low lunar periapsis, flown as a finite burn (S11-26)', () => {
    const w = createSandboxWorld();
    const start = presetOrbit(w.system, 'leo-lunar-plane', 0);
    const tli = findTli(w.system, start, { propulsion: starshipPropulsion() })!;
    expect(tli).not.toBeNull();
    expect(tli.dv).toBeGreaterThan(3.0);
    expect(tli.dv).toBeLessThan(3.3);
    const tof = tli.tEnter - (start.t + tli.dt);
    expect(tof).toBeGreaterThan(2 * DAY);
    expect(tof).toBeLessThan(6 * DAY);
    expect(tli.lunarPeriapsisAltitude).toBeGreaterThanOrEqual(TLI_BAND[0]);
    expect(tli.lunarPeriapsisAltitude).toBeLessThanOrEqual(TLI_BAND[1]);
    expect({ dt: tli.dt, dv: tli.dv }).toEqual(SMOKE_TLI);
  }, 30_000); // The two scans take about 2.5 s, more on a loaded machine.

  it('the spawned Starship flies with the scan’s propulsion', () => {
    const w = createSandboxWorld();
    const o = presetOrbit(w.system, 'leo-lunar-plane', 0);
    addShip(w, createShip('ship-9', 9, 'S', registry.design('starship')!, o));
    const s = shipStats(w.ships['ship-9']!);
    expect(starshipPropulsion()).toEqual({ mass: s.wetMass, thrust: s.thrust, isp: s.isp });
  });

  it.each([0, 5, 30])('keeps the smoke constants on target from a spawn at t = %d s', (t0) => {
    const w = createSandboxWorld();
    const start = presetOrbit(w.system, 'leo-lunar-plane', t0);
    const a = lunarArrival(
      w.system,
      start,
      tliNode(start, SMOKE_TLI),
      MAX_TOF,
      starshipPropulsion(),
    )!;
    expect(a).not.toBeNull();
    expect(a.altitude).toBeGreaterThan(TLI_BAND[0]);
    expect(a.altitude).toBeLessThan(TLI_BAND[1]);
  });
});
