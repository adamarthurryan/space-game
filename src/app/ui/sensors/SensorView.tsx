import type { Telescope } from '../../../foundation/content/telescopes';
import { SensorScene } from '../../render/sensor/SensorScene';
import {
  inTheWay,
  limitsOf,
  sensorShipOf,
  sightOf,
  targetOf,
  useSensors,
} from '../../store/useSensors';
import { chosenOf, settingsOf, shownView } from '../../store/useSensors';
import { useView } from '../../store/useView';
import { useSimTime, useWorld } from '../../store/useWorld';
import { Notifications } from '../alarms/Notifications';
import { withUnits } from '../layout/Readout';
import { SurfaceProgress } from '../map/SurfaceProgress';
import { useFormat } from '../useFormat';
import { finestDetail, formatSkyAngle, formatSpan, NO_SHIPS, spanAt } from './sensorText';
import styles from './SensorView.module.css';

/**
 * The sensors view's picture, in the map's place (S16e-9 in planning/sprint-16e.md): what the chosen ship's telescope sees of its
 * target, now (`render/sensor/`). Over it are the caption, the telescope's real field, the maps' progress and the alarms, which the map shows
 * too.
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
  const before = sight && inTheWay(world, ship!, target!);
  const { telescope, sensor } = chosenOf(state);
  const finest = finestDetail(telescope, sensor, settingsOf(state).filter);
  const somewhere = limitsOf(state) !== null;
  /** The sensors whose pictures are drawn so far: the thermal one comes in the next step. */
  const drawn = somewhere && sensor.id !== 'thermal';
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
              wide · finest detail{' '}
              {withUnits(formatSpan(spanAt(finest, sight.distance), f.distance))}
            </p>
          )}
          {before !== null && <p>{world.system.bodies[before]!.name} is in the way.</p>}
          {previewing && <p>The preview is on the map. This is now.</p>}
        </div>
      )}
      {drawn && <SensorScene system={world.system} />}
      {drawn && sensor.id !== 'eye' && (
        <RealField telescope={telescope} field={shownView(state).field} />
      )}
      {!drawn && (
        <div className={styles['placeholder']} data-testid="sensor-placeholder">
          {ship === null ? (
            <p>{NO_SHIPS}. Choose one under Fleets, or go back to the map (M).</p>
          ) : !somewhere ? (
            <p>{world.ships[ship]!.name} is nowhere to look from.</p>
          ) : (
            <>
              <p className={styles['notice']}>Not built yet</p>
              <p>
                The {sensor.name.toLowerCase()} sensor draws no picture so far. Its settings at the
                right work and are remembered. The eye and the CCD show one.
              </p>
            </>
          )}
        </div>
      )}
      <SurfaceProgress />
      <Notifications />
    </main>
  );
}

/** What the telescope's own camera takes in (S16e-21), where that is less than the picture shows: drawn over it, and no limit. The eye hasn't that one. */
function RealField({ telescope, field }: { telescope: Telescope; field: number }) {
  const { width, height } = telescope.field;
  if (height >= field) return null;
  return (
    <div
      className={styles['field']}
      data-testid="sensor-field"
      style={{ height: `${(100 * height) / field}%`, aspectRatio: width / height }}
    >
      <span>Real field</span>
    </div>
  );
}
