import { Scene } from '../../render/Scene';
import { formatCountdown, formatDistance } from '../format';
import { Notifications } from '../alarms/Notifications';
import { MapToolbar } from '../map/MapToolbar';
import { PreviewBadge } from './PreviewBadge';
import { useMapKeys } from '../useMapKeys';
import styles from './MapView.module.css';

/** Hosts the 3D map, filling its grid cell, with the map toolbar and keyboard shortcuts. */
export function MapView() {
  useMapKeys();
  return (
    <main className={styles['map']} aria-label="System map">
      <Scene formatDistance={formatDistance} formatCountdown={formatCountdown} />
      <MapToolbar />
      <PreviewBadge />
      <Notifications />
    </main>
  );
}
