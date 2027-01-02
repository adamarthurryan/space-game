/**
 * The Sensors view's own state (S16e-11 in planning/sprint-16e.md): its selected ship, each ship's target, and
 * what each sensor was last set to. Apart from the map's active ship, selection and navigation target, none of which it ever
 * changes. Not saved, as the selection isn't, and dropped on a load or a new game.
 */

import { create } from 'zustand';
import {
  SENSORS,
  TELESCOPES,
  filtersOf,
  type FilterId,
  type Sensor,
  type SensorId,
  type Telescope,
} from '../../foundation/content/telescopes';
import { norm, sub } from '../../foundation/math/vec3';
import {
  defaultField,
  fieldLimits,
  glide,
  heldWithin,
  hides,
  type AutoEnd,
  type Balance,
  type Exposure,
  type EyeCondition,
  type FieldLimits,
  type HeatReading,
  type HeatScale,
  type Histogram,
  type Stack,
  type Stretch,
  type View,
} from '../../model/sensing';
import type { ShipId } from '../../model/sim/ship';
import { isAlive, isAliveId } from '../../model/sim/stack';
import { shipBodyAt, shipPointAt, type World } from '../../model/sim/world';
import { bodyStateIn, getBody, type BodyId } from '../../model/system/body';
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
  /** Each ship's one view, shared by all its telescopes and sensors, so that the same look can be had through each in turn. */
  views: Readonly<Record<ShipId, ShipView>>;
  /** The view on the screen while it eases to the chosen one (`shownView`); null when it is there. */
  gliding: View | null;
  /** What each sensor on each ship was last set to, by ship, telescope and sensor (`settingsKey`). */
  settings: Readonly<Record<string, SensorSettings>>;
  /** The telescope and sensor each ship had when another was selected, so that it comes back to the same view. */
  last: Readonly<Record<ShipId, { telescope: string; sensor: SensorId }>>;
}

/**
 * A ship's zoom and offset, and the target they were set for: another target starts from `defaultField`, centred. The view is as it was chosen,
 * whatever the telescope in hand can show of it: draw and show `shownView` or `drawnView`.
 */
export interface ShipView {
  view: View;
  framed: BodyId;
  /** The part of the sky that its automatic exposures go by (step 14c); null for all of the picture. */
  region: Region | null;
}

/** A square of the sky, which stays where it is beside the target however the view is moved or zoomed. */
export interface Region {
  /** rad from the target's middle, as `View.offset` is. */
  offset: View['offset'];
  /** rad: how wide and high it is. */
  size: number;
}
/** Of the picture's height, how high a region is when it is marked: a choice. */
export const REGION = 0.1;

/** One sensor's settings on one ship: kept while the game is open. */
export interface SensorSettings {
  filter: FilterId;
  /** How long each filter gathers light in all (`seconds`), and the dark filters. */
  exposure: 'auto' | Exposure;
  /** Seconds: how long one subframe of it is (step 14d). */
  subframe: 'auto' | number;
  /** Whether exposures follow one another; null until it is chosen: then only those that are done at the first look do (`repeats`). */
  repeat: boolean | null;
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
  /** One subframe's, and the stack that it is of. */
  exposure: Exposure;
  stack: Stack;
  /** What ended the exposure, if it was automatic, and whether a star, or lava in heat, was left to burn out; absent if it was set by hand. */
  auto?: { end: AutoEnd; burns: 'star' | 'lava' | null };
  stretch: Stretch;
  histograms: readonly Histogram[];
  /** The thermal sensor's temperatures; absent on another's. */
  heat?: HeatReading;
}

/** The exposure being taken, or the one that was finished last (sprint 16e's step 14d): written as it begins and as it ends. Game time, seconds. */
export interface Taking {
  stack: Stack;
  began: number;
  /** Null while it is under way. */
  ended: number | null;
}

/** How the eye at the eyepiece fares, for the panel: written as `SensorReading` is, and null but while the eye has a picture. */
export interface EyeReading {
  /** cd/m²: the light of what it looks at. */
  light: number;
  condition: EyeCondition;
}

interface SensorsStore extends SensorsState {
  /** How wide the picture on the screen is over its height, by the window: how far a mosaic may zoom out goes by it. */
  aspect: number;
  setAspect(aspect: number): void;
  reading: SensorReading | null;
  setReading(reading: SensorReading | null): void;
  taking: Taking | null;
  setTaking(taking: Taking | null): void;
  /** How many times a new exposure was asked for, of what is looked at already. */
  asked: number;
  /** Ends the exposure, or takes the finished one's place with a new one. */
  exposeAnew(): void;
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
  change(settings: Partial<SensorSettings>): void;
  /** Shows a view at once. */
  setView(view: View): void;
  /** …or eases to it, in real time. */
  glideTo(view: View): void;
  /** Marks the part of the picture that automatic exposures go by: every telescope's and sensor's of this ship, until it has another target. */
  setRegion(region: Region | null): void;
  /** Moves the view, and keeps the zoom that was chosen, and any easing to it. */
  pan(offset: View['offset']): void;
  /** Some real seconds of easing pass; all of it, if they are infinite. */
  stepGlide(seconds: number): void;
  /** Zoom and offset start again. */
  frameTarget(): void;
}

/** The user's choice (2 January 2027): its frame takes in a world that is near, where a larger one's shows only a patch. */
const FIRST_TELESCOPE = 'reflector-400mm';
/** The one sensor that every telescope carries. */
const FIRST_SENSOR: SensorId = 'ccd';

const START: SensorsState = {
  ship: null,
  telescope: FIRST_TELESCOPE,
  targets: {},
  sensor: FIRST_SENSOR,
  views: {},
  gliding: null,
  settings: {},
  last: {},
};

/** A telescope that is no more, and what it is now: the 6 m class took heat as the Webb class does, and light as the 8 m class (sprint 16e's step 14b). */
const currentId = (id: string, sensor: SensorId): string =>
  id === 'class-6m' ? (sensor === 'thermal' ? 'webb-class' : 'class-8m') : id;
/** `sensor` matters for an old id only (`currentId`). */
export const telescopeById = (id: string, sensor: SensorId = FIRST_SENSOR): Telescope =>
  TELESCOPES.find((t) => t.id === currentId(id, sensor)) ?? TELESCOPES[0]!;
/** The chosen telescope and sensor. */
export const chosenOf = (state: SensorsState): { telescope: Telescope; sensor: Sensor } => {
  const telescope = telescopeById(state.telescope, state.sensor);
  const sensor = telescope.sensors.includes(state.sensor) ? state.sensor : FIRST_SENSOR;
  return { telescope, sensor: SENSORS[sensor] };
};

export const settingsKey = (ship: ShipId, telescope: string, sensor: SensorId): string =>
  `${ship}/${telescope}/${sensor}`;

const FIRST_FILTERS: readonly FilterId[] = ['colour', 'clear', 'red'];
/** What a sensor on no ship yet used is set to. */
const defaults = (telescope: Telescope, sensor: Sensor): SensorSettings => ({
  // Colour where there is, and else the light there is most of.
  filter: FIRST_FILTERS.find((f) => filtersOf(telescope, sensor).includes(f))!,
  exposure: 'auto',
  subframe: 'auto',
  repeat: null,
  stretch: 'auto',
  balance: 'star',
  scale: 'auto',
});

/** How a body looks from a ship now: its distance, km, and its size on the sky, rad. */
export interface Sight {
  distance: number;
  angularDiameter: number;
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
  const { radius } = getBody(world.system, target);
  return { distance, angularDiameter: 2 * Math.asin(Math.min(1, radius / distance)) };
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

/** How far the chosen sensor may zoom; null without a ship to look from. */
export function limitsOf(state: SensorsState): FieldLimits | null {
  const { world } = useWorld.getState();
  const target = targetOf(state);
  if (target === null || sightOf(world, state.ship!, target) === null) return null;
  const { telescope, sensor } = chosenOf(state);
  return fieldLimits(telescope, sensor, useSensors.getState().aspect);
}

/** The target over 60% of the picture, in the middle (S16e-20): each telescope shows that as nearly as it can. */
function freshView(state: SensorsState, target: BodyId): View {
  const sight = sightOf(useWorld.getState().world, state.ship!, target);
  return { field: defaultField(sight?.angularDiameter ?? 0), offset: [0, 0] };
}

/** The settings of the chosen sensor on the selected ship: its defaults if it has none yet. May make a new object, so don't use it as a zustand selector. */
export function settingsOf(state: SensorsState): SensorSettings {
  const held = state.settings[settingsKey(state.ship ?? '', state.telescope, state.sensor)];
  const { telescope, sensor } = chosenOf(state);
  const first = defaults(telescope, sensor);
  if (!held) return first;
  return filtersOf(telescope, sensor).includes(held.filter)
    ? held
    : { ...held, filter: first.filter };
}

/** The selected ship's view as it was chosen: a fresh one of a target it wasn't framed for. Makes a new object then, as `settingsOf` does. */
export function viewOf(state: SensorsState): ShipView {
  const target = targetOf(state) ?? '';
  const held = state.views[state.ship ?? ''];
  if (held && (held.framed === target || target === '')) return held;
  const view: View = target === '' ? { field: 1, offset: [0, 0] } : freshView(state, target);
  return { view, framed: target, region: null };
}

/** The view to show: the chosen one within today's limits of the telescope and sensor in hand, which change as the ship moves. */
export function shownView(state: SensorsState): View {
  const limits = limitsOf(state);
  const { view } = viewOf(state);
  return limits ? heldWithin(view, limits) : view;
}
/** The view on the screen: `shownView`, or what is on its way there. */
export const drawnView = (state: SensorsState): View => state.gliding ?? shownView(state);

/** The state with the chosen sensor's settings and the ship's view written down, so that its zoom stays as it was first framed. */
function written(
  state: SensorsState,
  {
    view,
    region,
    ...change
  }: Partial<SensorSettings> & { view?: View; region?: Region | null } = {},
): SensorsState {
  const target = targetOf(state);
  if (target === null) return state;
  const ship = state.ship!;
  const key = settingsKey(ship, state.telescope, state.sensor);
  const held = viewOf(state);
  return {
    ...state,
    targets: { ...state.targets, [ship]: target },
    views: {
      ...state.views,
      [ship]: {
        view: view ?? held.view,
        framed: target,
        region: region === undefined ? held.region : region,
      },
    },
    settings: { ...state.settings, [key]: { ...settingsOf(state), ...change } },
  };
}
/** …and with a view chosen that it eases to. */
const easing = (state: SensorsState, view: View): SensorsState => ({
  ...written(state, { view }),
  gliding: targetOf(state) === null ? null : drawnView(state),
});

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
    set((s) => ({ ...f(s), gliding: null, reading: null, taking: null, eye: null }));
  return {
    ...START,
    aspect: 1,
    setAspect: (aspect) => set({ aspect }),
    reading: null,
    setReading: (reading) => set({ reading }),
    taking: null,
    setTaking: (taking) => set({ taking }),
    asked: 0,
    exposeAnew: () => set((s) => ({ asked: s.asked + 1 })),
    eye: null,
    setEye: (eye) => set({ eye }),
    selectShip: (id) => {
      if (isAliveId(useWorld.getState().world, id)) look((s) => withShip(s, id));
    },
    setTarget: (id) => look((s) => withTarget(s, id)),
    setTelescope: (id) =>
      look((s) => {
        const telescope = telescopeById(id, s.sensor);
        const sensor = telescope.sensors.includes(s.sensor) ? s.sensor : FIRST_SENSOR;
        return written({ ...s, telescope: telescope.id, sensor });
      }),
    setSensor: (sensor) =>
      look((s) =>
        telescopeById(s.telescope, s.sensor).sensors.includes(sensor)
          ? written({ ...s, sensor })
          : s,
      ),
    // Another filter's picture is another reading, and of other bands.
    change: (settings) =>
      set((s) => ({
        ...written(s, settings),
        ...('filter' in settings ? { reading: null, taking: null } : {}),
      })),
    setView: (view) => set((s) => ({ ...written(s, { view }), gliding: null })),
    glideTo: (view) => set((s) => easing(s, view)),
    setRegion: (region) => set((s) => written(s, { region })),
    pan: (offset) =>
      set((s) => ({
        ...written(s, { view: { ...viewOf(s).view, offset } }),
        gliding: s.gliding && { ...s.gliding, offset },
      })),
    stepGlide: (seconds) =>
      set((s) => {
        if (!s.gliding) return s;
        const to = shownView(s);
        const gliding = glide(s.gliding, to, seconds);
        return { gliding: gliding === to ? null : gliding };
      }),
    frameTarget: () =>
      set((s) => {
        const target = targetOf(s);
        return target === null ? s : easing(s, freshView(s, target));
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

onWorldReplaced(() => useSensors.setState({ ...START, reading: null, taking: null, eye: null }));
