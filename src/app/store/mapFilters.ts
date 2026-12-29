/**
 * The Filters panel's state and its one visibility rule (decisions S6-26 and S6-28 in
 * planning/archive/sprint-6.md), shared by the map and the lists. Pure.
 */

import type { BodyClass, BodyId } from '../../model/system/body';
import type { ShipId } from '../../model/sim/ship';
import { shipBodyAt, type World } from '../../model/sim/world';
import type { FocusRef, SelectionRef } from './useView';

export type TrajectoryFilter = 'all' | 'shown' | 'active' | 'none';

export interface MapLayers {
  orbits: boolean;
  trajectories: TrajectoryFilter;
  /** Other ships' node glyphs; the active ship's always show. */
  nodes: boolean;
  /** Body and ship labels, except the focus, the selection and the hovered object. */
  labels: boolean;
  soiSpheres: boolean;
  /**
   * Every asteroid's and comet's orbit (S14-25); without it, only the focus's, the selection's and
   * the target's (S8-22). The key is older than the comets.
   */
  asteroidOrbits: boolean;
  /** The belts' bands and names (S16b-26 in planning/sprint-16b.md). */
  belts: boolean;
  /** The clouds, haze and air of generated worlds (S16d-3): off to see the ground. */
  clouds: boolean;
}

/** A body class, 'ships', a FleetId, or 'unassigned'. */
export type CategoryKey = Exclude<BodyClass, 'star'> | 'ships' | 'unassigned' | (string & {});

export interface MapFilters {
  layers: MapLayers;
  /** Categories turned off; absent = on. */
  hidden: Partial<Record<CategoryKey, true>>;
  search: string;
}

export const DEFAULT_LAYERS: Readonly<MapLayers> = Object.freeze({
  orbits: true,
  trajectories: 'all',
  nodes: true,
  labels: true,
  soiSpheres: false,
  asteroidOrbits: false,
  belts: true,
  clouds: true,
});

export const DEFAULT_FILTERS: Readonly<MapFilters> = Object.freeze({
  layers: DEFAULT_LAYERS,
  hidden: {},
  search: '',
});

/** Whether the filters differ from the defaults. */
export function filtersActive(f: MapFilters): boolean {
  const l = f.layers;
  return (
    f.search.trim() !== '' ||
    Object.keys(f.hidden).length > 0 ||
    (Object.keys(DEFAULT_LAYERS) as (keyof MapLayers)[]).some((k) => l[k] !== DEFAULT_LAYERS[k])
  );
}

/** A case-insensitive substring match; an empty query matches everything. */
export function matchesSearch(name: string, q: string): boolean {
  const query = q.trim().toLowerCase();
  return query === '' || name.toLowerCase().includes(query);
}

/** What is always visible (S6-28): the focus and its ancestors, the selection, the active ship. */
export interface Keep {
  focus: FocusRef;
  selected: SelectionRef | null;
  activeShipId: ShipId | null;
  /** The time the map is drawn at, for a ship's parent. */
  t: number;
}

export interface VisibleSet {
  bodies: Set<BodyId>;
  ships: Set<ShipId>;
}

/**
 * The visible bodies and ships (S6-28). A ship: Ships and its fleet are on, and it matches the
 * search. A body: its class is on, and (with a search) it, a descendant, or a ship around it
 * matches; the ancestors of visible bodies and ships are visible too, for context. The star, the
 * focus and its ancestors, the active ship, its target and the selection are always visible.
 */
export function visibleSet(world: World, f: MapFilters, keep: Keep): VisibleSet {
  const sys = world.system;
  const q = f.search;
  const searching = q.trim() !== '';
  const ships = new Set<ShipId>();
  const bodies = new Set<BodyId>();
  const withAncestors = (id: BodyId | null) => {
    for (let b = id; b !== null; b = sys.bodies[b]?.parentId ?? null) bodies.add(b);
  };
  const parentOf = (id: ShipId) => shipBodyAt(world, id, keep.t);

  for (const s of Object.values(world.ships)) {
    const fleetKey = s.fleetId ?? 'unassigned';
    if (f.hidden.ships || f.hidden[fleetKey] || !matchesSearch(s.name, q)) continue;
    ships.add(s.id);
  }
  for (const b of Object.values(sys.bodies)) {
    if (b.class !== 'star' && f.hidden[b.class]) continue;
    if (!searching || matchesSearch(b.name, q)) bodies.add(b.id);
  }
  // With a search, context: the ancestors of every match, and the bodies matched ships orbit.
  if (searching) {
    for (const id of [...bodies]) withAncestors(id);
    for (const id of ships) withAncestors(parentOf(id));
  }
  withAncestors(sys.rootId);
  // Always kept.
  const keepRef = (r: SelectionRef | FocusRef | null) => {
    if (!r) return;
    if (r.kind === 'body') withAncestors(r.id);
    else if (r.kind === 'ship' || r.kind === 'node') {
      const id = r.kind === 'ship' ? r.id : r.shipId;
      if (world.ships[id]) {
        ships.add(id);
        withAncestors(parentOf(id));
      }
    }
  };
  keepRef(keep.focus);
  keepRef(keep.selected);
  if (keep.activeShipId && world.ships[keep.activeShipId]) {
    keepRef({ kind: 'ship', id: keep.activeShipId });
    // The active ship's target is always visible too (S7-7 in planning/archive/sprint-7.md).
    keepRef(world.ships[keep.activeShipId]!.target);
  }
  return { bodies, ships };
}
