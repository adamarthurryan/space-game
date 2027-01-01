import { useState, type KeyboardEvent } from 'react';
import { bodyOrder } from '../../../model/system/body';
import {
  filtersActive,
  matchesSearch,
  type CategoryKey,
  type MapLayers,
  type TrajectoryFilter,
} from '../../store/mapFilters';
import { useSensors } from '../../store/useSensors';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import styles from './FiltersPanel.module.css';
import { isAlive } from '../../../model/sim/stack';

const LAYERS: { key: Exclude<keyof MapLayers, 'trajectories'>; label: string }[] = [
  { key: 'orbits', label: 'Orbits' },
  { key: 'nodes', label: 'Nodes' },
  { key: 'labels', label: 'Labels' },
  { key: 'belts', label: 'Belts' },
  { key: 'soiSpheres', label: 'SOI spheres' },
  { key: 'asteroidOrbits', label: 'Asteroid and comet orbits' },
];

const TRAJECTORIES: { id: TrajectoryFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'shown', label: 'Shown on timeline' },
  { id: 'active', label: 'Active ship' },
  { id: 'none', label: 'None' },
];

const CLASSES: { key: CategoryKey; label: string }[] = [
  { key: 'planet', label: 'Planets' },
  { key: 'dwarf-planet', label: 'Dwarf planets' },
  { key: 'moon', label: 'Moons' },
  { key: 'asteroid', label: 'Asteroids' },
  { key: 'comet', label: 'Comets' },
];

/**
 * The Filters panel (S6-26 and S6-28 in planning/archive/sprint-6.md), at the bottom of the left
 * sidebar: a search box that narrows the lists and the map (Enter focuses the first match), the
 * map layers, and the category toggles: body classes, ships, and each fleet. Reset restores the
 * defaults. View state only.
 */
export function FiltersPanel() {
  const filters = useView((s) => s.filters);
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version);
  const { setLayer, setCategory, setSearch, resetFilters, focusOn } = useView.getState();
  const fleets = Object.values(world.fleets).sort((a, b) => a.seq - b.seq);
  const on = (k: CategoryKey) => !filters.hidden[k];
  // The content is rendered only while open, so its controls don't join the lists' roles.
  const [open, setOpen] = useState(false);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      setSearch('');
      return;
    }
    if (e.key !== 'Enter') return;
    const q = filters.search;
    if (q.trim() === '') return;
    const body = bodyOrder(world.system).find((id) =>
      matchesSearch(world.system.bodies[id]!.name, q),
    );
    // In the sensors view, as a click on its row there (S16e-11).
    const { mainView } = useView.getState();
    const { setTarget, selectShip } = useSensors.getState();
    if (body && mainView === 'sensors') return setTarget(body);
    if (body) return focusOn({ kind: 'body', id: body });
    const ship = Object.values(world.ships)
      .sort((a, b) => a.seq - b.seq)
      .find((s) => isAlive(s) && matchesSearch(s.name, q));
    if (ship && mainView === 'sensors') selectShip(ship.id);
    else if (ship) focusOn({ kind: 'ship', id: ship.id });
  };

  return (
    <details
      className={styles['panel']}
      open={open}
      onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}
    >
      <summary className={styles['summary']}>Filters{filtersActive(filters) ? ' •' : ''}</summary>
      {open && (
        <>
          <input
            type="search"
            className={styles['search']}
            aria-label="Search"
            placeholder="Search by name"
            value={filters.search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={onKeyDown}
          />
          <fieldset className={styles['group']}>
            <legend>Map layers</legend>
            {LAYERS.map((l) => (
              <label key={l.key}>
                <input
                  type="checkbox"
                  checked={filters.layers[l.key]}
                  onChange={(e) => setLayer(l.key, e.target.checked)}
                />
                {l.label}
              </label>
            ))}
            <label>
              Trajectories
              <select
                aria-label="Trajectories"
                value={filters.layers.trajectories}
                onChange={(e) => setLayer('trajectories', e.target.value as TrajectoryFilter)}
              >
                {TRAJECTORIES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
          </fieldset>
          <fieldset className={styles['group']}>
            <legend>Show</legend>
            {CLASSES.map((c) => (
              <label key={c.key}>
                <input
                  type="checkbox"
                  checked={on(c.key)}
                  onChange={(e) => setCategory(c.key, e.target.checked)}
                />
                {c.label}
              </label>
            ))}
            <label>
              <input
                type="checkbox"
                checked={on('ships')}
                onChange={(e) => setCategory('ships', e.target.checked)}
              />
              Ships
            </label>
            {[
              ...fleets.map((f) => ({ key: f.id, label: f.name })),
              { key: 'unassigned', label: 'Unassigned' },
            ].map((f) => (
              <label key={f.key} className={styles['indent']}>
                <input
                  type="checkbox"
                  checked={on(f.key)}
                  disabled={!on('ships')}
                  title={
                    on('ships') ? undefined : 'Ships are hidden: turn Ships on to choose fleets'
                  }
                  onChange={(e) => setCategory(f.key, e.target.checked)}
                />
                {f.label}
              </label>
            ))}
          </fieldset>
          {filtersActive(filters) && (
            <button type="button" className={styles['reset']} onClick={resetFilters}>
              Reset
            </button>
          )}
        </>
      )}
    </details>
  );
}
