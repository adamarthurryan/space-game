import { describe, expect, it } from 'vitest';
import { createSandboxWorld } from '../../generation/scenarios/scenario';
import { assignShip, createFleet, spawnShip } from '../../gameplay/game/actions';
import { presetOrbit } from '../../generation/scenarios/sandboxShips';
import { bodyStyle } from './bodyStyle';
import {
  FLEET_PALETTE,
  fleetColor,
  hexToRgb,
  highlightRgb,
  OTHER_SHIP_COLOR,
  PLAYER_SHIP_COLOR,
  shipColor,
} from './shipStyle';
import type { Ship } from '../../model/sim/ship';

/** Distance between two colours in 0–255 sRGB. */
const dist = (a: string, b: string) => {
  const [x, y] = [hexToRgb(a), hexToRgb(b)];
  return 255 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};
const MIN_DISTANCE = 60;
const ALL = [...FLEET_PALETTE, PLAYER_SHIP_COLOR];

describe('ship style', () => {
  it('has 7 distinct fleet colours, cycled by seq, and a separate player colour', () => {
    expect(new Set(ALL).size).toBe(8);
    for (let i = 0; i < ALL.length; i++) {
      for (let j = i + 1; j < ALL.length; j++) {
        expect(dist(ALL[i]!, ALL[j]!)).toBeGreaterThan(MIN_DISTANCE);
      }
    }
    expect(fleetColor(1)).toBe(fleetColor(8));
    expect(new Set([0, 1, 2, 3, 4, 5, 6].map(fleetColor)).size).toBe(7);
    expect(OTHER_SHIP_COLOR).not.toBe(PLAYER_SHIP_COLOR);
  });

  it('colours ships by fleet, and unfleeted ships with the player colour (S8b-11)', () => {
    const world = createSandboxWorld();
    const a = { fleetId: null } as Pick<Ship, 'fleetId'>;
    expect(shipColor(world, a)).toBe(PLAYER_SHIP_COLOR);
    expect(shipColor(world, undefined)).toBe(PLAYER_SHIP_COLOR);
    const f1 = createFleet(world, 'One');
    const f2 = createFleet(world, 'Two');
    if (!f1.ok || !f2.ok) throw new Error('no fleet');
    const s1 = { fleetId: f1.value };
    const s2 = { fleetId: f1.value };
    expect(shipColor(world, s1)).toBe(shipColor(world, s2));
    expect(shipColor(world, s1)).not.toBe(PLAYER_SHIP_COLOR);
    expect(shipColor(world, { fleetId: f2.value })).not.toBe(shipColor(world, s1));
  });

  it('recolours a ship moved to another fleet', () => {
    const world = createSandboxWorld();
    const r = spawnShip(world, {
      designId: 'starship',
      orbit: presetOrbit(world.system, 'leo-lunar-plane', 0),
    });
    if (!r.ok) throw new Error(r.error);
    const ship = world.ships[r.value]!;
    const before = shipColor(world, ship);
    const f = createFleet(world, 'Other');
    if (!f.ok) throw new Error('no fleet');
    expect(assignShip(world, ship.id, f.value).ok).toBe(true);
    expect(shipColor(world, ship)).not.toBe(before);
  });

  it('keeps every colour away from every body colour', () => {
    const { system } = createSandboxWorld();
    const bodies = new Set(Object.values(system.bodies).map((b) => bodyStyle(b).color));
    for (const c of ALL) {
      for (const b of bodies) expect(dist(c, b), `${c} vs ${b}`).toBeGreaterThan(MIN_DISTANCE);
    }
  });

  it('lightens the highlight colour', () => {
    for (const c of ALL) {
      const rgb = hexToRgb(c);
      const h = highlightRgb(rgb);
      for (let k = 0; k < 3; k++) expect(h[k]).toBeGreaterThanOrEqual(rgb[k]!);
      expect(h[0] + h[1] + h[2]).toBeGreaterThan(rgb[0] + rgb[1] + rgb[2]);
    }
  });
});
