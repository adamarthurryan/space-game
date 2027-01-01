import { useRef, type KeyboardEvent } from 'react';
import { openSensors, sensorShips } from '../../store/useSensors';
import { useView, type MainView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { NO_SHIPS } from '../sensors/sensorText';
import styles from './TopBar.module.css';

const TABS: readonly { id: MainView; label: string; key: string; controls: string }[] = [
  { id: 'map', label: 'Map', key: 'M', controls: 'map-view' },
  { id: 'sensors', label: 'Sensors', key: 'S', controls: 'sensor-view' },
];

const show = (id: MainView) =>
  id === 'map' ? useView.getState().setMainView('map') : openSensors();

/**
 * The top bar's tabs (S16e-10 in planning/sprint-16e.md): the map, and the sensors view, which needs a ship to look from.
 * With the keys M and S.
 */
export function ViewTabs() {
  const mainView = useView((s) => s.mainView);
  const world = useWorld((s) => s.world);
  // Ships come and go as the sim runs; the version says when.
  useWorld((s) => s.version);
  const noShips = sensorShips(world).length === 0;
  const refs = useRef(new Map<MainView, HTMLButtonElement>());

  // Arrow keys move between the tabs (the ARIA tabs pattern, as the sidebars').
  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const next = mainView === 'map' ? 'sensors' : 'map';
    show(next);
    if (useView.getState().mainView === next) refs.current.get(next)?.focus();
  }

  return (
    <div className={styles['tabs']} role="tablist" aria-label="View" onKeyDown={onKeyDown}>
      {TABS.map((tab) => {
        const shown = tab.id === mainView;
        const refusal = tab.id === 'sensors' && noShips ? NO_SHIPS : null;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              if (el) refs.current.set(tab.id, el);
              else refs.current.delete(tab.id);
            }}
            type="button"
            role="tab"
            data-view-tab={tab.id}
            aria-selected={shown}
            aria-controls={shown ? tab.controls : undefined}
            aria-keyshortcuts={tab.key}
            tabIndex={shown ? 0 : -1}
            disabled={refusal !== null && !shown}
            title={refusal ?? `${tab.label} (${tab.key})`}
            className={styles['tab']}
            onClick={() => show(tab.id)}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
