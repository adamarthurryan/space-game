/**
 * The Sensors view's own state (S16e-11 in planning/sprint-16e.md): its selected ship, each ship's target, and
 * what each sensor was last set to. Apart from the map's active ship, selection and navigation target, none of which it ever
 * changes. Not saved, as the selection isn't, and dropped on a load or a new game.
 */

import { create } from 'zustand';
import {
  SENSORS,
  TELESCOPES,
  type FilterId,
  type Sensor,
  type SensorId,
  type Telescope,
} from '../../foundation/content/telescopes';
import { norm, sub } from '../../foundation/math/vec3';
import {
  defaultField,
  fieldLimits,
  hides,
  zoomBy,
  type Balance,
  type Exposure,
  type EyeCondition,
  type FieldLimits,
  type HeatReading,
  type HeatScale,
  type Histogram,
  type Stretch,
  type TargetSize,
  type View,
} from '../../model/sensing';
import type { ShipId } from '../../model/sim/ship';
import { isAlive, isAliveId } from '../../model/sim/stack';
import { shipBodyAt, shipPointAt, type World } from '../../model/sim/world';
import { bodyStateIn, getBody, moonReach, type BodyId } from '../../model/system/body';
import { useView } from './useView';
import { onWorldReplaced, useWorld } from './useWorld';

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
  /** What each sensor on each ship was last set to, by ship, telescope and sensor (`settingsKey`). */
  settings: Readonly<Record<string, SensorSettings>>;
  /** The telescope and sensor each ship had when another was selected, so that it comes back to the same view. */
  last: Readonly<Record<ShipId, { telescope: string; sensor: SensorId }>>;
}

/** One sensor's settings on one ship: kept while the game is open. */
export interface SensorSettings {
  filter: FilterId;
  /**
   * Zoom and offset, and the target they were set for: another target starts from `defaultField`, centred. The field is as it was
   * chosen, and the limits move as the ship does: draw and show `shownView`.
   */
  view: View;
  framed: BodyId;
  exposure: 'auto' | Exposure;
  stretch: 'auto' | Stretch;
  balance: Balance;
  /** The thermal sensor's: which temperatures its colours go from and to. */
  scale: 'auto' | HeatScale;
}

/**
 * What the picture on screen came to, for the panel: the exposure and stretch used (those of Auto, when it is on) and the
 * histogram, or a colour picture's three: red, green, blue. Written by the view's renderer a few times a second; null until there is a
 * picture of this sensor's.
 */
export interface SensorReading {
  exposure: Exposure;
  stretch: Stretch;
  histograms: readonly Histogram[];
  /** The thermal sensor's temperatures; absent on another's. */
  heat?: HeatReading;
}

/** How the eye at the eyepiece fares, for the panel: written as `SensorReading` is, and null but while the eye has a picture. */
export interface EyeReading {
  /** cd/m²: the light of what it looks at. */
  light: number;
  condition: EyeCondition;
}

interface SensorsStore extends SensorsState {
  reading: SensorReading | null;
  setReading(reading: SensorReading | null): void;
  eye: EyeReading | null;
  setEye(eye: EyeReading | null): void;
  /** Selects the ship whose telescopes are looked through. A destroyed one is refused. */
  selectShip(id: ShipId): void;
  /** Makes a body the selected ship's target, and no other ship's. */
  setTarget(id: BodyId): void;
  /** Changes the telescope, keeping the target, and the sensor if the new one carries it. */
  setTelescope(id: string): void;
  setSensor(id: SensorId): void;
  /** Changes the chosen sensor's settings. */
  change(settings: Partial<Omit<SensorSettings, 'view' | 'framed'>>): void;
  setView(view: View): void;
  /** Zoom and offset start again. */
  frameTarget(): void;
}

/** Sharp enough for worlds across a system, and its exposures are ordinary ones: a choice. */
const FIRST_TELESCOPE = 'hubble-class';
/** The one sensor that every telescope carries. */
const FIRST_SENSOR: SensorId = 'ccd';

const START: SensorsState = {
  ship: null,
  telescope: FIRST_TELESCOPE,
  targets: {},
  sensor: FIRST_SENSOR,
  settings: {},
  last: {},
};

export const telescopeById = (id: string): Telescope =>
  TELESCOPES.find((t) => t.id === id) ?? TELESCOPES[0]!;
/** The chosen telescope and sensor. */
export const chosenOf = (state: SensorsState): { telescope: Telescope; sensor: Sensor } => ({
  telescope: telescopeById(state.telescope),
  sensor: SENSORS[state.sensor],
});

export const settingsKey = (ship: ShipId, telescope: string, sensor: SensorId): string =>
  `${ship}/${telescope}/${sensor}`;

/** What a sensor on no ship yet used is set to, but for its view. */
const defaults = (sensor: SensorId): Omit<SensorSettings, 'view' | 'framed'> => ({
  filter: sensor === 'ccd' ? 'colour' : 'clear',
  exposure: 'auto',
  stretch: 'auto',
  balance: 'star',
  scale: 'auto',
});

/** How a body looks from a ship now: its distance, km, and its size on the sky, with its moons'. */
export interface Sight extends TargetSize {
  distance: number;
}

/** A body seen from a ship now; null if the ship is nowhere, destroyed or past its path's end. */
export function sightOf(world: World, shipId: ShipId, target: BodyId): Sight | null {
  const t = world.clock.t;
  const ship = shipPointAt(world, shipId, t);
  if (!ship) return null;
  // Both from the body the ship orbits, as positions from the star lose the metres.
  const body = bodyStateIn(world.system, target, ship.parentId, t).r;
  const { r } = ship.state;
  const distance = Math.hypot(body.x - r.x, body.y - r.y, body.z - r.z);
  const { radius, star } = getBody(world.system, target);
  // A star's planets aren't its moons: its widest view goes by its own size.
  const reach = star ? 0 : moonReach(world.system, target);
  return {
    distance,
    angularDiameter: 2 * Math.asin(Math.min(1, radius / distance)),
    moons: reach > 0 ? Math.atan2(reach, distance) : null,
  };
}

/**
 * The body that stands before another as a ship sees it now, over its middle: the nearest, or null. Asteroids and comets are left out, as
 * too small to hide a world for long.
 */
export function inTheWay(world: World, shipId: ShipId, target: BodyId): BodyId | null {
  const t = world.clock.t;
  const ship = shipPointAt(world, shipId, t);
  if (!ship) return null;
  const from = (id: BodyId) => sub(bodyStateIn(world.system, id, ship.parentId, t).r, ship.state.r);
  const at = from(target);
  const before = Object.values(world.system.bodies)
    .filter((b) => b.id !== target && b.class !== 'asteroid' && b.class !== 'comet')
    .map(({ id, radius }) => ({ id, radius, place: from(id) }))
    .filter(({ place, radius }) => hides(place, radius, at))
    .sort((a, b) => norm(a.place) - norm(b.place));
  return before[0]?.id ?? null;
}

/** The selected ship, while it exists and isn't destroyed. */
export const sensorShipOf = (state: SensorsState, world: World): ShipId | null =>
  state.ship !== null && isAliveId(world, state.ship) ? state.ship : null;

/** The ships that can be looked from, oldest first. */
export const sensorShips = (world: World): ShipId[] =>
  Object.values(world.ships)
    .filter(isAlive)
    .sort((a, b) => a.seq - b.seq)
    .map((s) => s.id);

/** The selected ship's target. */
export function targetOf(state: SensorsState): BodyId | null {
  const { world } = useWorld.getState();
  const ship = sensorShipOf(state, world);
  if (ship === null) return null;
  const nav = world.ships[ship]!.target;
  return (
    state.targets[ship] ?? (nav?.kind === 'body' ? nav.id : shipBodyAt(world, ship, world.clock.t))
  );
}

/** How far the chosen sensor may zoom on the target now; null without a ship. */
export function limitsOf(state: SensorsState): FieldLimits | null {
  const { world } = useWorld.getState();
  const target = targetOf(state);
  const sight = target === null ? null : sightOf(world, state.ship!, target);
  const { telescope, sensor } = chosenOf(state);
  return sight && fieldLimits(telescope, sensor, sight);
}

/** The target over 60% of the picture, or as near to that as the telescope goes, in the middle (S16e-20). */
function freshView(state: SensorsState, target: BodyId): View {
  const sight = sightOf(useWorld.getState().world, state.ship!, target);
  const view: View = { field: defaultField(sight?.angularDiameter ?? 0), offset: [0, 0] };
  const limits = limitsOf(state);
  return limits ? zoomBy(view, 0, limits) : view;
}

/**
 * The settings of the chosen sensor on the selected ship: its defaults if it has none yet, and a fresh view of a
 * target it wasn't framed for. Makes a new object then, so don't use it as a zustand selector: call it on the whole state.
 */
export function settingsOf(state: SensorsState): SensorSettings {
  const target = targetOf(state) ?? '';
  const held = state.settings[settingsKey(state.ship ?? '', state.telescope, state.sensor)];
  if (held && (held.framed === target || target === '')) return held;
  const view: View = target === '' ? { field: 1, offset: [0, 0] } : freshView(state, target);
  return { ...defaults(state.sensor), ...held, view, framed: target };
}

/** The view to draw: the chosen zoom within today's limits. */
export function shownView(state: SensorsState): View {
  const limits = limitsOf(state);
  const { view } = settingsOf(state);
  return limits ? zoomBy(view, 0, limits) : view;
}

/** The state with the chosen sensor's settings written down, so that its zoom stays as it was first framed. */
function written(state: SensorsState, change?: Partial<SensorSettings>): SensorsState {
  const target = targetOf(state);
  if (target === null) return state;
  const key = settingsKey(state.ship!, state.telescope, state.sensor);
  return {
    ...state,
    targets: { ...state.targets, [state.ship!]: target },
    settings: { ...state.settings, [key]: { ...settingsOf(state), ...change } },
  };
}

/** The state with another ship selected, with the telescope and sensor it had. */
function withShip(state: SensorsState, ship: ShipId): SensorsState {
  if (ship === state.ship) return written(state);
  const { telescope, sensor } = state;
  const last =
    state.ship === null ? state.last : { ...state.last, [state.ship]: { telescope, sensor } };
  // A ship not looked from yet takes the telescope in hand, to compare the two.
  return written({ ...state, ...(last[ship] ?? { telescope, sensor }), last, ship });
}

/** The state with a target for the selected ship; the same one again changes nothing. */
const withTarget = (state: SensorsState, id: BodyId): SensorsState =>
  state.ship === null || targetOf(state) === id
    ? state
    : written({ ...state, targets: { ...state.targets, [state.ship]: id } });

export const useSensors = create<SensorsStore>()((set) => {
  /** Every change of what is looked at, or through, ends the reading: it is another picture's. */
  const look = (f: (s: SensorsState) => SensorsState) =>
    set((s) => ({ ...f(s), reading: null, eye: null }));
  return {
    ...START,
    reading: null,
    setReading: (reading) => set({ reading }),
    eye: null,
    setEye: (eye) => set({ eye }),
    selectShip: (id) => {
      if (isAliveId(useWorld.getState().world, id)) look((s) => withShip(s, id));
    },
    setTarget: (id) => look((s) => withTarget(s, id)),
    setTelescope: (id) =>
      look((s) => {
        const sensor = telescopeById(id).sensors.includes(s.sensor) ? s.sensor : FIRST_SENSOR;
        return written({ ...s, telescope: id, sensor });
      }),
    setSensor: (sensor) =>
      look((s) =>
        telescopeById(s.telescope).sensors.includes(sensor) ? written({ ...s, sensor }) : s,
      ),
    // Another filter's picture is another reading, and of other bands.
    change: (settings) =>
      set((s) => ({ ...written(s, settings), ...('filter' in settings ? { reading: null } : {}) })),
    setView: (view) => set((s) => written(s, { view })),
    frameTarget: () =>
      set((s) => {
        const target = targetOf(s);
        return target === null ? s : written(s, { view: freshView(s, target) });
      }),
  };
});

/**
 * Shows the sensors view (S16e-10), or refuses with false when no ship is there to look from. It keeps its ship, or starts with
 * the active one, else the oldest. `ship` and `target` choose both at once, for the ways in from the map.
 */
export function openSensors({ ship, target }: { ship?: ShipId; target?: BodyId } = {}): boolean {
  const { world } = useWorld.getState();
  const ships = sensorShips(world);
  const view = useView.getState();
  const chosen = [ship, useSensors.getState().ship, view.activeShipId, ships[0]].find(
    (id) => !!id && ships.includes(id),
  );
  if (!chosen) return false;
  useSensors.getState().selectShip(chosen);
  if (target !== undefined) useSensors.getState().setTarget(target);
  view.setMainView('sensors');
  return true;
}

/**
 * Looks at a body through a telescope: from the map, on the active ship, as all that is done to a body there is for it; in the sensors view
 * itself, on that view's ship.
 */
export function viewThroughTelescope(target: BodyId): boolean {
  const { mainView, activeShipId } = useView.getState();
  return openSensors(
    mainView === 'map' && activeShipId !== null ? { ship: activeShipId, target } : { target },
  );
}

onWorldReplaced(() => useSensors.setState({ ...START, reading: null, eye: null }));
