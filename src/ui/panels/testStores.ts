/** Store resets for the UI component tests. Test-only. */

import { createSandboxWorld } from '../../gen/scenario';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';

const initialView = useView.getState();

/** A fresh sandbox world and the initial view. */
export function resetStores(): void {
  useView.setState(initialView, true);
  useWorld.setState({ world: createSandboxWorld(), version: 0 });
}

/**
 * Spawns a ship on Kestrel's state with 0.5 m/s more radial speed (S9 tests): in rendezvous with
 * Kestrel now, and back within a metre of it every orbit, in rendezvous. Returns its ID.
 */
export function spawnPartner(name = 'Wren'): string {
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
  return r.value;
}
