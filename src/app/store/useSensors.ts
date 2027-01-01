/**
 * The Sensors view's own state (S16e-11 in planning/sprint-16e.md): its selected ship, each ship's target, and
 * what each sensor was last set to. Not saved, as the selection isn't. Only the types and signatures so far:
 * step 10 of sprint 16e builds the store.
 */

import type { FilterId, SensorId } from '../../foundation/content/telescopes';
import type { Balance, Exposure, Stretch, View } from '../../model/sensing';
import type { ShipId } from '../../model/sim/ship';
import type { BodyId } from '../../model/system/body';

export interface SensorsState {
  /** The view's own selected ship: starts as the active ship, and never changes it. */
  ship: ShipId | null;
  /** The telescope chosen on that ship. */
  telescope: string;
  /**
   * Each ship's one sensor target, shared by all its telescopes: it starts at the ship's navigation target, else
   * the body it orbits.
   */
  targets: Readonly<Record<ShipId, BodyId>>;
  sensor: SensorId;
  /** What each sensor on each ship was last set to, by ship, telescope and sensor. */
  settings: Readonly<Record<string, SensorSettings>>;
}

/** One sensor's settings on one ship: kept while the game is open. */
export interface SensorSettings {
  filter: FilterId;
  /** Zoom and offset, and the target they were set for: another target starts from `defaultField`, centred. */
  view: View;
  framed: BodyId;
  exposure: 'auto' | Exposure;
  stretch: 'auto' | Stretch;
  balance: Balance;
}

const notBuilt = (name: string) => (): never => {
  throw new Error(`${name} is not built yet: sprint 16e, step 10`);
};

/** The settings of the chosen sensor on the selected ship: its defaults if it has none yet. */
export const settingsOf: (state: SensorsState) => SensorSettings = notBuilt('settingsOf');

/** The selected ship's target. */
export const targetOf: (state: SensorsState) => BodyId | null = notBuilt('targetOf');
