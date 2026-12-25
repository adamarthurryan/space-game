import { registry } from '../../../foundation/content/registry';
import { getBody } from '../../../model/system/body';
import { resolveActiveShip, useView } from '../../store/useView';
import { useSimTime, useWorld } from '../../store/useWorld';
import { formatAngle, formatCountdown, formatDuration } from '../format';
import { useFormat } from '../useFormat';
import styles from './BodyInspector.module.css';
import { ModulesSection } from './ModulesSection';
import { alarmSchedule } from '../../../model/sim/alarms';
import { upcomingEvents } from '../../../model/sim/upcoming';
import { AlarmsSection } from '../alarms/AlarmsSection';
import { openContextMenuAt } from '../layout/contextItems';
import { PlanSection } from './PlanSection';
import { StackSection } from './StackSection';
import { DockWithButton, TargetButton, TargetSection } from './TargetSection';
import { Section, SubHeading } from '../layout/Section';
import { Rows } from './Rows';
import { shipStatus } from '../../../model/sim/shipStatus';
import { isBurning } from '../../../model/sim/stack';
import { useInspectorTime } from './useInspectorTime';
import { eventLabelIn, shipDetails } from './shipDetails';
import { ACTIVE_POINTER_TEXT } from './inspectorTabs';

/**
 * The selected ship, or the ship of the selected node (S6-9 in planning/archive/sprint-6.md), as an
 * accordion (S10-27 in planning/archive/sprint-10.md). The header stays open: name, design and status,
 * Fly / ★, Focus, Target, Dock with, and the fleet. Then the sections: Plan (the plan, the node
 * editor inline, S5b-17, Plan ▾ and the tool panel), Target, Stack (stack members only), Orbit
 * (the orbit and the upcoming events), Alarms, and Details (modules, mass and propellant,
 * engines). Plan, Target and Orbit are open by default. Updated at 10 Hz. With
 * `omitActiveSections`, Plan and Target give way to a line pointing to the ★ tab (S12-3).
 */
export function ShipInspector({
  id,
  omitActiveSections = false,
}: {
  id: string;
  /**
   * The active ship in the Selection tab (S12-3 in planning/archive/sprint-12.md): no Plan or Target,
   * which are on the ★ tab, and a line that switches to it.
   */
  omitActiveSections?: boolean;
}) {
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version);
  const now = useSimTime();
  // Time-dependent sections show the preview time while previewing (S7-9, S7-10).
  const { t, previewing } = useInspectorTime(now);
  const pt = previewing ? t : null;
  const activeShipId = useView((s) => s.activeShipId);
  const { focusOn, activate } = useView.getState();
  const f = useFormat();
  const ship = world.ships[id];
  if (!ship) return <p className={styles['empty']}>Nothing selected</p>;
  const d = shipDetails(world, id, t);
  const active = resolveActiveShip(world, activeShipId) === id;
  const fleets = Object.values(world.fleets).sort((a, b) => a.seq - b.seq);
  const upcoming = upcomingEvents(world, id).events;
  const alarmedAt = new Set(
    alarmSchedule(world)
      .filter((x) => x.shipId === id)
      .map((x) => x.occurrence),
  );
  const s = d.stats;

  const mass: [string, string][] = [
    ['Dry mass', f.shipMass(s.dryMass)],
    ['Payload', f.shipMass(s.payload)],
    ['Wet mass', f.shipMass(s.wetMass)],
    ...d.propellant.map((p): [string, string] => [
      p.name,
      `${f.shipMass(p.mass)} / ${f.shipMass(p.capacity)}`,
    ]),
    ['Δv', f.speed(s.dv)],
    ['Acceleration', `${(s.acceleration * 1000).toFixed(2)} m/s²`],
  ];
  const engines: [string, string][] = s.engines.map((e) => {
    const def = registry.byId(e.moduleId);
    const kind = def?.category === 'engine' ? ` (${def.kind})` : '';
    return [
      `${e.count} × ${def?.name ?? e.moduleId}${kind}`,
      `${(e.thrust / 1e6).toFixed(2)} MN · ${e.isp} s`,
    ];
  });

  let orbit: [string, string][] | null = null;
  if (d.orbit) {
    const o = d.orbit;
    const parent = getBody(world.system, o.parentId);
    orbit = [
      ['SOI', parent.name],
      ['Periapsis alt.', f.distance(o.periapsis - parent.radius)],
      [
        'Apoapsis alt.',
        o.apoapsis === undefined ? 'escape' : f.distance(o.apoapsis - parent.radius),
      ],
      ['Eccentricity', o.e.toFixed(4)],
      [
        o.inclinationPlane === 'equator'
          ? `Inclination (${parent.name}'s equator)`
          : 'Inclination (ecliptic)',
        formatAngle(o.i),
      ],
      ['Period', o.period === undefined ? 'escape' : formatDuration(o.period)],
      ['Distance', f.distance(o.distance)],
      ['Speed', f.speed(o.speed)],
    ];
  }

  const status = d.destroyed ? null : shipStatus(world, id);

  return (
    <section aria-label={`${d.name} details`}>
      <h3 className={styles['name']}>{d.name}</h3>
      <p className={styles['subtitle']}>
        {d.designName} ·{' '}
        {d.destroyed
          ? `destroyed: impacted ${d.destroyed.bodyName}`
          : isBurning(world, id)
            ? 'burning'
            : d.status}
      </p>
      {!d.destroyed && (
        <div className={styles['header']}>
          <button
            type="button"
            className={styles['action']}
            aria-pressed={active}
            onClick={() => activate(id)}
            title={active ? 'The active ship' : 'Make this the active ship (A)'}
          >
            {active ? `★ ${d.name}` : 'Fly (A)'}
          </button>
          <button
            type="button"
            className={styles['action']}
            title="Centre the map on this ship (F)"
            onClick={() => focusOn({ kind: 'ship', id })}
          >
            Focus
          </button>
          <TargetButton target={{ kind: 'ship', id }} />
          <DockWithButton target={{ kind: 'ship', id }} />
        </div>
      )}
      <div className={styles['field']}>
        <label className={styles['fieldLabel']} htmlFor={`fleet-of-${id}`}>
          Fleet
        </label>
        <select
          id={`fleet-of-${id}`}
          className={styles['select']}
          value={ship.fleetId ?? ''}
          onChange={(e) => useWorld.getState().assignShip(id, e.target.value || null)}
        >
          <option value="">Unassigned</option>
          {fleets.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </div>
      {!d.destroyed && omitActiveSections && (
        <p className={styles['pointer']} role="note">
          <button
            type="button"
            className={styles['link']}
            data-pointer="active-tab"
            title="Show the active ship's tab (V)"
            onClick={() => useView.getState().setInspectorTab('active')}
          >
            {ACTIVE_POINTER_TEXT}
          </button>
        </p>
      )}
      {!d.destroyed && !omitActiveSections && <PlanSection shipId={id} readOnly={!active} />}
      {!d.destroyed && !omitActiveSections && (
        <TargetSection shipId={id} t={t} now={now} previewing={previewing} editable={active} />
      )}
      {!d.destroyed && <StackSection shipId={id} />}
      {(orbit || d.impactedBy || d.notPredicted || !d.destroyed) && (
        <Section
          id="ship.orbit"
          title="Orbit"
          defaultOpen
          previewT={pt}
          now={now}
          badge={{ warning: status?.impactPredicted ? 'Impact predicted' : null }}
        >
          {orbit && <Rows rows={orbit} previewed={previewing} />}
          {(d.impactedBy || d.notPredicted) && (
            <p className={styles['empty']}>
              {d.impactedBy
                ? `Impacts ${d.impactedBy.bodyName} before then`
                : 'Not predicted this far ahead'}
            </p>
          )}
          {!d.destroyed && (
            <>
              <SubHeading title="Upcoming events" previewT={pt} now={now} />
              {d.events.length === 0 ? (
                <p className={styles['empty']}>None within the horizon</p>
              ) : (
                <ul className={styles['events']} aria-label="Upcoming events">
                  {d.events.map((e) => {
                    const ev = upcoming.find(
                      (u) =>
                        u.t === e.t &&
                        (u.kind === 'burn-end') === (e.kind === 'thrust-end') &&
                        (u.kind === 'burn-start') === (e.kind === 'thrust-start'),
                    );
                    const alarmed = alarmedAt.has(e.t);
                    return (
                      <li
                        key={`${e.kind}-${e.t}`}
                        onContextMenu={
                          ev ? (m) => openContextMenuAt(m, { kind: 'event', event: ev }) : undefined
                        }
                      >
                        {eventLabelIn(f.units)(e)} in {formatCountdown(e.t - t)}
                        {alarmed && (
                          <span role="img" aria-label="Alarm set" title="An alarm fires for this">
                            {' '}
                            ⏰
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </Section>
      )}
      <AlarmsSection scope={{ kind: 'ship', shipId: id }} />
      <Section
        id="ship.details"
        title="Details"
        badge={{ warning: status?.lowPropellant ? 'Low propellant' : null }}
      >
        <ModulesSection ship={ship} stats={s} />
        <SubHeading title="Mass and propellant" previewT={pt} now={now} />
        <Rows rows={mass} previewed={previewing} />
        <SubHeading title="Engines" />
        <Rows rows={engines} />
      </Section>
    </section>
  );
}
