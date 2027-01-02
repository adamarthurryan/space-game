import { useRef } from 'react';
import { FILTERS, filtersOf, SENSORS, TELESCOPES } from '../../../foundation/content/telescopes';
import {
  cameraOf,
  lasts,
  lightTime,
  repeats,
  zoomBy,
  type HeatReading,
  type HeatScale,
  type Stretch,
} from '../../../model/sensing';
import {
  chosenOf,
  limitsOf,
  sensorShipOf,
  settingsOf,
  shownView,
  sightOf,
  targetOf,
  useSensors,
  viewOf,
} from '../../store/useSensors';
import { useSimTime, useWorld } from '../../store/useWorld';
import { QuantityField } from '../fields/QuantityField';
import inspector from '../layout/Inspector.module.css';
import { withUnits } from '../layout/Readout';
import { Section } from '../layout/Section';
import { useStickySections } from '../layout/useStickySections';
import { Rows } from '../panels/Rows';
import { formatTemperature } from '../format';
import { useFormat } from '../useFormat';
import { Choice } from './Choice';
import { Histogram } from './Histogram';
import {
  apertureText,
  autoText,
  BALANCES,
  bandText,
  CURVES,
  darkFiltersText,
  exposureRefusal,
  eyepieceRows,
  eyeRows,
  fieldRefusal,
  filterHint,
  FIRST_EXPOSURE,
  firstScale,
  firstStretch,
  formatElectrons,
  formatExposure,
  formatSkyAngle,
  formatSpan,
  HEAT_HINT,
  heatRows,
  NO_SHIPS,
  parseElectrons,
  PUPIL_HINT,
  repeatHint,
  parseExposure,
  parseSkyAngle,
  parseTemperature,
  scaleRefusal,
  SENSOR_HINT,
  sensorRefusal,
  spanAt,
  stackText,
  stepDarkFilters,
  stepExposure,
  stretchRefusal,
  telescopeFacts,
  zoomRefusal,
} from './sensorText';
import styles from './SensorPanel.module.css';

const SENSOR_ORDER = ['eye', 'ccd', 'thermal'] as const;
const AUTO_OR_SET = [
  { id: 'auto', label: 'Auto' },
  { id: 'set', label: 'Set' },
] as const;
/** Steps of the wheel that a press of − or + makes: some 1.7 times. */
const PRESS = 3;

/**
 * The sensors view's controls, in the inspector's place (S16e-9 to S16e-23 in planning/sprint-16e.md): the ship's telescopes, the
 * sensor and its filter, then that sensor's own settings, all remembered by ship, telescope and sensor. Its words and rules are in
 * the pure `sensorText.ts`.
 */
export function SensorPanel() {
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version);
  const ship = useSensors((s) => sensorShipOf(s, world));
  const pane = useRef<HTMLElement>(null);
  useStickySections(pane);
  return (
    <aside
      ref={pane}
      className={inspector['inspector']}
      aria-label="Telescope"
      id="sensor-panel"
      data-sticky-pane=""
    >
      <h2 className={inspector['heading']}>Telescope</h2>
      <div className={inspector['panel']}>
        {ship === null ? (
          <p className={inspector['empty']}>{NO_SHIPS}</p>
        ) : (
          <Controls ship={ship} />
        )}
      </div>
    </aside>
  );
}

function Controls({ ship }: { ship: string }) {
  const state = useSensors();
  const world = useWorld((s) => s.world);
  // The distance, and so the limits of zoom, change as the clock runs.
  useSimTime();
  const f = useFormat();
  const {
    setTelescope,
    setSensor,
    change,
    glideTo,
    frameTarget,
    setRegion,
    exposeAnew,
    reading,
    eye,
  } = state;
  const { telescope, sensor } = chosenOf(state);
  const settings = settingsOf(state);
  const target = targetOf(state)!;
  const name = world.system.bodies[target]!.name;
  const sight = sightOf(world, ship, target);
  const limits = limitsOf(state);
  const view = shownView(state);
  const { region } = viewOf(state);
  const { exposure, stretch } = settings;
  const counts = sensor.id !== 'eye';
  const thermal = sensor.id === 'thermal';
  const { shortest = 0, readout = 0 } = cameraOf(telescope, sensor) ?? {};
  const stack = reading?.stack;
  const filters = filtersOf(telescope, sensor);
  // A field starts afresh, its half-typed text gone, when it comes to stand for another sensor's setting.
  const key = `${ship}/${telescope.id}/${sensor.id}/${target}`;

  const zoom = (nearer: boolean) =>
    limits && glideTo(zoomBy(view, nearer ? PRESS : -PRESS, limits));
  const zoomButton = (nearer: boolean) => {
    const refusal = limits ? zoomRefusal(view, limits, nearer, { telescope, sensor }) : NO_SHIPS;
    return (
      <button
        type="button"
        aria-label={nearer ? 'Zoom in' : 'Zoom out'}
        title={refusal ?? (nearer ? 'Zoom in' : 'Zoom out')}
        disabled={refusal !== null}
        onClick={() => zoom(nearer)}
      >
        {nearer ? '+' : '−'}
      </button>
    );
  };
  const setSeconds = (seconds: number) =>
    exposure !== 'auto' && change({ exposure: { ...exposure, seconds } });
  const exposureButton = (longer: boolean, seconds: number) => {
    const next = stepExposure(seconds, longer, shortest);
    const label = longer ? 'Longer' : 'Shorter';
    const end = longer ? next <= seconds : next >= seconds;
    return (
      <button
        type="button"
        aria-label={label}
        title={end ? `${label} can't be set` : `${label}: ${formatExposure(next)}`}
        disabled={end}
        onClick={() => setSeconds(next)}
      >
        {longer ? '+' : '−'}
      </button>
    );
  };
  const darkButton = (more: boolean) => {
    const next = exposure === 'auto' ? null : stepDarkFilters(exposure, more);
    const label = more ? 'One dark filter more' : 'One dark filter fewer';
    return (
      <button
        type="button"
        aria-label={label}
        title={label}
        disabled={next === null}
        onClick={() => next && change({ exposure: next })}
      >
        {more ? '+' : '−'}
      </button>
    );
  };
  const setPoints = (next: Stretch): string | null => {
    const refusal = stretchRefusal(next, sensor.fullWell);
    if (!refusal) change({ stretch: next });
    return refusal;
  };

  return (
    <section aria-label={`Telescopes of ${world.ships[ship]!.name}`}>
      <h3 className={styles['name']}>{world.ships[ship]!.name}</h3>
      <p className={styles['subtitle']}>
        ◎ {name}
        {sight && <> · {withUnits(f.distance(sight.distance))}</>}
      </p>

      <Section id="sensors.telescope" title="Telescopes" defaultOpen>
        <Choice
          list
          label="Telescope"
          value={telescope.id}
          onChange={setTelescope}
          options={TELESCOPES.map((t) => ({
            id: t.id,
            label: t.name,
            detail: apertureText(t),
            title: t.sensors.map((s) => SENSORS[s].name).join(', '),
          }))}
        />
      </Section>

      <Section id="sensors.sensor" title="Sensor" defaultOpen>
        <Choice
          label="Sensor"
          value={sensor.id}
          onChange={setSensor}
          options={SENSOR_ORDER.map((id) => ({
            id,
            label: SENSORS[id].name,
            refusal: sensorRefusal(telescope, SENSORS[id]),
          }))}
        />
        <p className={styles['hint']}>{SENSOR_HINT[sensor.id]}</p>
        {sensor.id === 'ccd' && (
          <>
            <h5 className={styles['label']}>Filter</h5>
            <Choice
              label="Filter"
              value={settings.filter}
              onChange={(filter) => change({ filter })}
              options={filters.map((id) => ({
                id,
                label: FILTERS[id].name,
                title: filterHint(sensor, id),
              }))}
            />
            <p className={styles['hint']}>{filterHint(sensor, settings.filter)}</p>
          </>
        )}
        {sensor.id === 'eye' && eye && <Rows rows={eyeRows(eye)} label="The eye now" />}
        {sensor.id === 'thermal' && (
          <Rows rows={[['Band', bandText(sensor, FILTERS[settings.filter])]]} />
        )}
      </Section>

      <Section id="sensors.zoom" title="Zoom" defaultOpen>
        <div className={styles['stepped']}>
          {zoomButton(false)}
          <QuantityField
            key={key}
            label="Height of the view"
            value={view.field}
            format={formatSkyAngle}
            parse={parseSkyAngle}
            invalidText="An angle: 1.5°, 20′ or 3″"
            onCommit={(field) => {
              const refusal = limits && fieldRefusal(field, limits);
              if (limits && !refusal) glideTo(zoomBy({ ...view, field }, 0, limits));
              return refusal;
            }}
          />
          {zoomButton(true)}
        </div>
        <Rows
          rows={[
            ...(sensor.id === 'eye' ? eyepieceRows(telescope, view) : []),
            ...(sight
              ? [
                  [`At ${name}`, formatSpan(spanAt(view.field, sight.distance), f.distance)] as [
                    string,
                    string,
                  ],
                ]
              : []),
          ]}
        />
        {sensor.id === 'eye' && <p className={styles['hint']}>{PUPIL_HINT}</p>}
        <button
          type="button"
          className={styles['button']}
          title="Centre it, over some 60% of the height if the telescope allows"
          onClick={frameTarget}
        >
          Frame {name}
        </button>
      </Section>

      {counts && (
        <Section id="sensors.exposure" title="Integration" defaultOpen>
          <Choice
            label="Integration"
            value={exposure === 'auto' ? 'auto' : 'set'}
            options={AUTO_OR_SET}
            onChange={(id) =>
              change({
                exposure:
                  id === 'auto'
                    ? 'auto'
                    : stack
                      ? { ...stack.exposure, seconds: lightTime(stack) }
                      : { seconds: Math.max(FIRST_EXPOSURE, shortest) },
              })
            }
          />
          {exposure === 'auto' ? (
            <>
              <p className={styles['hint']}>{autoText(reading, region !== null)}</p>
              {region ? (
                <button
                  type="button"
                  className={styles['button']}
                  title="No part of it is marked any more"
                  onClick={() => setRegion(null)}
                >
                  Go by the whole picture
                </button>
              ) : (
                <p className={styles['hint']}>Click on the picture to mark the part it goes by.</p>
              )}
            </>
          ) : (
            <div className={styles['stepped']}>
              {exposureButton(false, exposure.seconds)}
              <QuantityField
                key={key}
                label="Time"
                value={exposure.seconds}
                format={formatExposure}
                parse={parseExposure}
                invalidText="A time: 250 µs, 1/50 s, 2 min 30 s"
                nudge={{ step: exposure.seconds * 0.1 }}
                onCommit={(seconds) => {
                  const refusal = exposureRefusal(seconds, shortest);
                  if (!refusal) setSeconds(Math.max(seconds, shortest));
                  return refusal;
                }}
              />
              {exposureButton(true, exposure.seconds)}
            </div>
          )}
          <h5 className={styles['label']}>Subframes</h5>
          <Choice
            label="Subframes"
            value={settings.subframe === 'auto' ? 'auto' : 'set'}
            options={AUTO_OR_SET}
            onChange={(id) =>
              change({
                subframe:
                  id === 'auto'
                    ? 'auto'
                    : (stack?.exposure.seconds ?? Math.max(FIRST_EXPOSURE, shortest)),
              })
            }
          />
          {settings.subframe !== 'auto' && (
            <QuantityField
              key={`${key}/subframe`}
              label="Length of each"
              value={settings.subframe}
              format={formatExposure}
              parse={parseExposure}
              invalidText="A time: 250 µs, 1/50 s, 2 min 30 s"
              nudge={{ step: settings.subframe * 0.1 }}
              onCommit={(seconds) => {
                const refusal = exposureRefusal(seconds, shortest);
                if (!refusal) change({ subframe: Math.max(seconds, shortest) });
                return refusal;
              }}
            />
          )}
          <p className={styles['hint']}>
            {stack
              ? stackText(stack)
              : 'As long as the brightest part takes to be just under full, and a minute at the most'}
          </p>
          <label className={styles['check']} title={repeatHint(readout)}>
            <input
              type="checkbox"
              checked={settings.repeat ?? (stack ? repeats(null, stack, shortest) : false)}
              onChange={(e) => change({ repeat: e.target.checked })}
            />
            Repeat
          </label>
          <button
            type="button"
            className={styles['button']}
            title={stack ? `Takes ${formatExposure(lasts(stack))} of game time` : undefined}
            onClick={exposeAnew}
          >
            Expose again
          </button>
          <h5 className={styles['label']}>Dark filters</h5>
          <div className={styles['stepped']}>
            {exposure !== 'auto' && darkButton(false)}
            <p className={styles['hint']}>
              {darkFiltersText(
                exposure === 'auto' ? (reading?.exposure ?? { seconds: 0 }) : exposure,
              )}
            </p>
            {exposure !== 'auto' && darkButton(true)}
          </div>
        </Section>
      )}

      {counts && (
        <Section id="sensors.stretch" title="Display" defaultOpen>
          {thermal ? (
            <TemperatureScale
              scale={settings.scale}
              heat={reading?.heat}
              fieldKey={key}
              onChange={(scale) => change({ scale })}
            />
          ) : (
            <>
              <Choice
                label="Stretch"
                value={stretch === 'auto' ? 'auto' : 'set'}
                options={AUTO_OR_SET}
                onChange={(id) =>
                  change({
                    stretch:
                      id === 'auto' ? 'auto' : firstStretch(sensor, reading?.stretch ?? null),
                  })
                }
              />
              {stretch === 'auto' ? (
                <p className={styles['hint']}>
                  Black at the darkest pixel, white at the brightest
                  {reading?.auto && (region || reading.auto.burns) ? ' that Auto exposes for' : ''}
                </p>
              ) : (
                <>
                  <div className={styles['points']}>
                    {(['black', 'white'] as const).map((point) => (
                      <QuantityField
                        key={`${key}/${point}`}
                        label={point === 'black' ? 'Black' : 'White'}
                        value={stretch[point]}
                        format={formatElectrons}
                        parse={parseElectrons}
                        invalidText="A count of electrons"
                        nudge={{ step: Math.max(1, Math.round(stretch.white * 0.05)) }}
                        onCommit={(n) => setPoints({ ...stretch, [point]: n })}
                      />
                    ))}
                  </div>
                  <Choice
                    label="Curve"
                    value={stretch.curve}
                    options={CURVES}
                    onChange={(curve) => change({ stretch: { ...stretch, curve } })}
                  />
                </>
              )}
            </>
          )}
          <h5 className={styles['label']}>Histogram</h5>
          {reading ? (
            <Histogram histograms={reading.histograms} stretch={thermal ? null : reading.stretch} />
          ) : (
            <p className={styles['hint']}>None until there is a picture</p>
          )}
          {settings.filter === 'colour' && (
            <>
              <h5 className={styles['label']}>Colour balance</h5>
              <Choice
                label="Colour balance"
                list
                value={settings.balance}
                options={BALANCES}
                onChange={(balance) => change({ balance })}
              />
              <p className={styles['hint']}>
                {BALANCES.find((b) => b.id === settings.balance)!.title}
              </p>
            </>
          )}
        </Section>
      )}

      <Section id="sensors.facts" title="Facts" defaultOpen>
        <Rows
          rows={telescopeFacts(
            telescope,
            sensor,
            settings.filter,
            sight && { name, distance: sight.distance },
            f.distance,
          )}
          label="Facts"
        />
      </Section>
    </section>
  );
}

/** The thermal sensor's place of a stretch: which temperatures its colours go between, and those of the target. */
function TemperatureScale({
  scale,
  heat,
  fieldKey,
  onChange,
}: {
  scale: 'auto' | HeatScale;
  heat: HeatReading | undefined;
  fieldKey: string;
  onChange: (scale: 'auto' | HeatScale) => void;
}) {
  const setEnd = (next: HeatScale): string | null => {
    const refusal = scaleRefusal(next);
    if (!refusal) onChange(next);
    return refusal;
  };
  return (
    <>
      <Choice
        label="Temperature scale"
        value={scale === 'auto' ? 'auto' : 'set'}
        options={AUTO_OR_SET}
        onChange={(id) => onChange(id === 'auto' ? 'auto' : firstScale(heat))}
      />
      {scale === 'auto' ? (
        <p className={styles['hint']}>Colours from the coldest of the target to its hottest</p>
      ) : (
        <div className={styles['points']}>
          {(['from', 'to'] as const).map((end) => (
            <QuantityField
              key={`${fieldKey}/${end}`}
              label={end === 'from' ? 'From' : 'To'}
              value={scale[end]}
              format={formatTemperature}
              parse={parseTemperature}
              invalidText="A temperature: 288 K"
              nudge={{ step: 5 }}
              onCommit={(kelvin) => setEnd({ ...scale, [end]: kelvin })}
            />
          ))}
        </div>
      )}
      {heat && <Rows rows={heatRows(heat)} label="Temperatures" />}
      <p className={styles['hint']}>{HEAT_HINT}</p>
    </>
  );
}
