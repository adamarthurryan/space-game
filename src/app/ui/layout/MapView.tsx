import { Scene } from '../../render/Scene';
import { formatCloseDistance, formatCloseSpeed, formatCountdown, formatDistance } from '../format';
import { Notifications } from '../alarms/Notifications';
import { MapToolbar } from '../map/MapToolbar';
import { SurfaceProgress } from '../map/SurfaceProgress';
import { PreviewBadge } from './PreviewBadge';
import styles from './MapView.module.css';

/** Controls on the map keep focus; elsewhere a press moves focus off panels and fields. */
const MAP_CONTROLS = 'button, input, select, textarea, a, [role="menu"], [role="dialog"]';

/**
 * A press on the map itself blurs the focused element, so the arrow keys orbit the camera again
 * after a list or a field had focus (S8b-18). Fields commit on blur.
 */
function blurOnMapPress(e: { target: EventTarget | null }): void {
  const t = e.target;
  if (t instanceof HTMLElement && t.closest(MAP_CONTROLS)) return;
  const active = document.activeElement;
  if (active instanceof HTMLElement && active !== document.body) active.blur();
}

/**
 * Hosts the 3D map, filling its grid cell, with the map toolbar.
 *
 * While the sensors view has the screen (S16e-9 in planning/sprint-16e.md) the map stays mounted under it, out of reach of pointer, keys
 * and screen readers, and its renderer draws nothing: so it comes back at once and as it was left, and the game's clock,
 * which its frame loop runs, goes on. It is see-through and not `hidden`, so that it keeps its size and its labels their places.
 */
export function MapView({ hidden = false }: { hidden?: boolean }) {
  return (
    <main
      className={styles['map']}
      id="map-view"
      aria-label="System map"
      aria-hidden={hidden || undefined}
      inert={hidden}
      onPointerDown={blurOnMapPress}
    >
      <Scene
        formatDistance={formatDistance}
        formatCountdown={formatCountdown}
        formatCloseDistance={formatCloseDistance}
        formatCloseSpeed={formatCloseSpeed}
      />
      {!hidden && (
        <>
          <MapToolbar />
          <SurfaceProgress />
          <PreviewBadge />
          <Notifications />
        </>
      )}
    </main>
  );
}
