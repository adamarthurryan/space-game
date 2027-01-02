import { calendarFromJd, jdFromSimTime } from '../../../foundation/math/time';
import type { Camera } from '../../../foundation/content/telescopes';
import { cameraOf, mosaicOf, SENSOR_GRID, type View } from '../../../model/sensing';
import { partOf } from '../../render/sensor/sensorFrame';
import { SensorScene } from '../../render/sensor/SensorScene';
import {
  inTheWay,
  limitsOf,
  sensorShipOf,
  sightOf,
  targetOf,
  useSensors,
} from '../../store/useSensors';
import { chosenOf, drawnView, settingsOf, viewOf, type Region } from '../../store/useSensors';
import { useView } from '../../store/useView';
import { useSimTime, useWorld } from '../../store/useWorld';
import { Notifications } from '../alarms/Notifications';
import { withUnits } from '../layout/Readout';
import { SurfaceProgress } from '../map/SurfaceProgress';
import { formatDate } from '../format';
import { useFormat } from '../useFormat';
import { HeatLegend } from './HeatLegend';
import {
  finestDetail,
  formatSkyAngle,
  formatSpan,
  mosaicText,
  NO_SHIPS,
  shownScale,
  progressText,
  spanAt,
  stackText,
} from './sensorText';
import styles from './SensorView.module.css';

/**
 * The sensors view's picture, in the map's place (S16e-9 in planning/sprint-16e.md): what the chosen ship's telescope sees of its
 * target, now (`render/sensor/`). Over it are the caption, the outlines of the frames it takes, the maps' progress and the alarms, which the map shows
 * too.
 */
export function SensorView() {
  const state = useSensors();
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version);
  const t = useSimTime();
  const previewing = useView((s) => s.preview !== null);
  const f = useFormat();
  const ship = sensorShipOf(state, world);
  const target = targetOf(state);
  const sight = ship !== null && target !== null ? sightOf(world, ship, target) : null;
  const before = sight && inTheWay(world, ship!, target!);
  const { telescope, sensor } = chosenOf(state);
  const finest = finestDetail(telescope, sensor, settingsOf(state).filter);
  const drawn = limitsOf(state) !== null;
  const camera = cameraOf(telescope, sensor);
  const view = drawnView(state);
  const mosaic = drawn && mosaicText(telescope, sensor, view, state.aspect);
  const scale = shownScale(state);
  const marked = camera && settingsOf(state).exposure === 'auto' ? viewOf(state).region : null;
  const { taking } = state;
  const under = taking && taking.ended === null ? progressText(taking, t) : null;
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
          {mosaic && <p data-testid="sensor-mosaic">{mosaic}</p>}
          {drawn && camera && taking && (
            <p data-testid="sensor-exposure">
              {under
                ? under.text
                : `Exposure of ${stackText(taking.stack)}, ended ${formatDate(calendarFromJd(jdFromSimTime(world.system.epochJd, taking.ended!)))}`}
            </p>
          )}
          {drawn && camera && under && (
            <div
              className={styles['track']}
              role="progressbar"
              aria-label="Exposure"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.floor(100 * under.share)}
              aria-valuetext={under.text}
            >
              <div style={{ width: `${100 * under.share}%` }} />
            </div>
          )}
          {before !== null && <p>{world.system.bodies[before]!.name} is in the way.</p>}
          {previewing && <p>The preview is on the map. This is now.</p>}
        </div>
      )}
      {drawn && <SensorScene system={world.system} />}
      {drawn && camera && <Frames camera={camera} field={view.field} aspect={state.aspect} />}
      {drawn && marked && <Marked region={marked} view={view} aspect={state.aspect} />}
      {!drawn && (
        <div className={styles['placeholder']} data-testid="sensor-placeholder">
          {ship === null ? (
            <p>{NO_SHIPS}. Choose one under Fleets, or go back to the map (M).</p>
          ) : (
            <p>{world.ships[ship]!.name} is nowhere to look from.</p>
          )}
        </div>
      )}
      {drawn && scale && <HeatLegend scale={scale} />}
      <SurfaceProgress />
      <Notifications />
    </main>
  );
}

/** The part of the picture that the automatic exposure goes by (sprint 16e's step 14c), outlined over it. */
function Marked({ region, view, aspect }: { region: Region; view: View; aspect: number }) {
  const width = aspect * SENSOR_GRID;
  const part = partOf(region, view, width);
  if (!part) return null;
  const { left, right, low, high } = part;
  return (
    <div
      className={styles['marked']}
      data-testid="sensor-region"
      aria-hidden="true"
      style={{
        left: `${(100 * left) / width}%`,
        width: `${(100 * (right - left)) / width}%`,
        bottom: `${(100 * low) / SENSOR_GRID}%`,
        height: `${(100 * (high - low)) / SENSOR_GRID}%`,
      }}
    />
  );
}

/** The outline of each of the camera's frames that the picture is put together from, over it; none where one takes it all in. */
function Frames({ camera, field, aspect }: { camera: Camera; field: number; aspect: number }) {
  const { columns, rows } = mosaicOf(camera, field, aspect);
  if (columns * rows === 1) return null;
  const { width, height } = camera.field;
  const lines = [
    ...Array.from({ length: columns + 1 }, (_, k) => `M${k} 0V${rows}`),
    ...Array.from({ length: rows + 1 }, (_, k) => `M0 ${k}H${columns}`),
  ].join('');
  return (
    <svg
      className={styles['frames']}
      data-testid="sensor-frames"
      aria-hidden="true"
      viewBox={`0 0 ${columns} ${rows}`}
      preserveAspectRatio="none"
      style={{
        height: `${(100 * rows * height) / field}%`,
        aspectRatio: (columns * width) / (rows * height),
      }}
    >
      <path d={lines} />
      <path d={lines} />
    </svg>
  );
}
