/** Store resets for the UI component tests. Test-only. */

import { createSandboxWorld } from '../../../generation/scenarios/scenario';
import { reg } from '../../../model/sim/alarmTestKit';
import { advanceWorld, type World } from '../../../model/sim/world';
import { useSettings } from '../../store/settings';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';

const initialView = useView.getState();

/** A fresh sandbox world, the initial view and the default settings (open sections, units). */
export function resetStores(): void {
  useSettings.getState().reset();
  useView.setState(initialView, true);
  useWorld.setState({ world: createSandboxWorld(), version: 0 });
}

/**
 * Spawns a ship on Kestrel's state with 0.5 m/s more radial speed (S9 tests): in rendezvous with
 * Kestrel now, and back within a metre of it every orbit, in rendezvous. Kestrel targets it unless
 * `targeted` is false. Returns its ID.
 */
export function spawnPartner(name = 'Wren', targeted = true): string {
  const s = useWorld.getState();
  const o = s.world.ships['ship-1']!.orbit;
  const rn = Math.hypot(o.r.x, o.r.y, o.r.z);
  const dv = 0.0005 / rn;
  const r = s.spawnShip({
    designId: 'starship',
    name,
    orbit: {
      ...o,
      r: { ...o.r },
      v: { x: o.v.x + dv * o.r.x, y: o.v.y + dv * o.r.y, z: o.v.z + dv * o.r.z },
    },
  });
  if (!r.ok) throw new Error(r.error);
  // Only target pairs are searched (S10-30 in planning/archive/sprint-10.md): Kestrel targets it.
  if (targeted) s.setTarget('ship-1', { kind: 'ship', id: r.value });
  return r.value;
}

/**
 * Runs the world's clock (warped, in frames) until the ship's burn has started (S11-14), then
 * bumps the store's version (wrap it in `act` in a component test). Test-only.
 */
export function runUntilBurning(shipId: string, w: World = useWorld.getState().world): void {
  w.clock.warpIndex = 7;
  for (let i = 0; i < 1e5 && !w.ships[shipId]?.burn; i++) {
    advanceWorld(w, 1 / 60, reg);
    if (w.clock.warpIndex === 0) w.clock.warpIndex = 7;
  }
  if (!w.ships[shipId]?.burn) throw new Error(`${shipId} never started its burn`);
  w.clock.warpIndex = 0;
  w.clock.warpTo = null;
  useWorld.getState().bumpVersion();
}
