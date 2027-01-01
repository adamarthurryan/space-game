import { limitsOf, sensorShipOf, sightOf, targetOf, useSensors } from '../../store/useSensors';
import { chosenOf, settingsOf } from '../../store/useSensors';
import { useView } from '../../store/useView';
import { useSimTime, useWorld } from '../../store/useWorld';
import { Notifications } from '../alarms/Notifications';
import { withUnits } from '../layout/Readout';
import { SurfaceProgress } from '../map/SurfaceProgress';
import { useFormat } from '../useFormat';
import { finestDetail, formatSkyAngle, NO_SHIPS, spanAt } from './sensorText';
import styles from './SensorView.module.css';

/**
 * The sensors view's picture, in the map's place (S16e-9 in planning/sprint-16e.md): what the chosen ship's telescope sees of its
 * target, now. A placeholder until step 11 of the sprint draws it: what is here is the caption, the maps' progress and the alarms, which the map
 * shows too.
 */
export function SensorView() {
  const state = useSensors();
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version);
  useSimTime();
  const previewing = useView((s) => s.preview !== null);
  const f = useFormat();
  const ship = sensorShipOf(state, world);
  const target = targetOf(state);
  const sight = ship !== null && target !== null ? sightOf(world, ship, target) : null;
  const { telescope, sensor } = chosenOf(state);
  const finest = finestDetail(telescope, sensor, settingsOf(state).filter);
  const name = target === null ? '' : world.system.bodies[target]!.name;
  return (
    <main className={styles['view']} id="sensor-view" aria-label="Sensors view">
      {ship !== null && target !== null && (
        <div className={styles['caption']} data-testid="sensor-caption">
          <h2>{name}</h2>
          <p>
            from {world.ships[ship]!.name} · {telescope.name} · {sensor.name}
          </p>
          {sight && (
            <p>
              {withUnits(f.distance(sight.distance))} away · {formatSkyAngle(sight.angularDiameter)}{' '}
              wide · finest detail {withUnits(f.distance(spanAt(finest, sight.distance)))}
            </p>
          )}
          {previewing && <p>The preview is on the map. This is now.</p>}
        </div>
      )}
      <div className={styles['placeholder']} data-testid="sensor-placeholder">
        {ship === null ? (
          <p>{NO_SHIPS}. Choose one under Fleets, or go back to the map (M).</p>
        ) : limitsOf(state) === null ? (
          <p>{world.ships[ship]!.name} is nowhere to look from.</p>
        ) : (
          <>
            <p className={styles['notice']}>No picture yet</p>
            <p>
              This is a placeholder: drawing what the telescope sees comes next. The ship, the
              target and the settings at the right work and are remembered.
            </p>
          </>
        )}
      </div>
      <SurfaceProgress />
      <Notifications />
    </main>
  );
}
