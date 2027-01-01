import { Scene } from '../../render/Scene';
import { formatCloseDistance, formatCloseSpeed, formatCountdown, formatDistance } from '../format';
import { Notifications } from '../alarms/Notifications';
import { MapToolbar } from '../map/MapToolbar';
import { SurfaceProgress } from '../map/SurfaceProgress';
import { PreviewBadge } from './PreviewBadge';
import { useMapKeys } from '../useMapKeys';
import styles from './MapView.module.css';

/** Hosts the 3D map, filling its grid cell, with the map toolbar and keyboard shortcuts. */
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

export function MapView() {
  useMapKeys();
  return (
    <main className={styles['map']} aria-label="System map" onPointerDown={blurOnMapPress}>
      <Scene
        formatDistance={formatDistance}
        formatCountdown={formatCountdown}
        formatCloseDistance={formatCloseDistance}
        formatCloseSpeed={formatCloseSpeed}
      />
      <MapToolbar />
      <SurfaceProgress />
      <PreviewBadge />
      <Notifications />
    </main>
  );
}
