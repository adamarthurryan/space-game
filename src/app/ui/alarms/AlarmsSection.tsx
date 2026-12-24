import type { AlarmScope } from '../../../model/sim/alarms';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { Section } from '../layout/Section';
import styles from './AlarmList.module.css';
import { AlarmRow } from './AlarmRow';
import { fleetAlarms, shipAlarms } from './alarmText';
import { isAliveId } from '../../../model/sim/stack';

/**
 * The Alarms section of the ship and fleet inspectors (S6-21): the alarms covering it (for a
 * ship, its own, then its fleet's, marked "fleet"), and Add alarm…. Needs no activation (S6-9).
 * A collapsible section (S10-27), closed by default for a ship, with the count in its header.
 */
export function AlarmsSection({
  scope,
  defaultOpen = false,
}: {
  scope: Exclude<AlarmScope, { kind: 'global' }>;
  defaultOpen?: boolean;
}) {
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version);
  const rows =
    scope.kind === 'ship'
      ? shipAlarms(world, scope.shipId)
      : fleetAlarms(world, scope.fleetId).map((alarm) => ({ alarm, fleet: false }));
  const destroyed = scope.kind === 'ship' && !isAliveId(world, scope.shipId);
  return (
    <Section
      id={`${scope.kind}.alarms`}
      title="Alarms"
      defaultOpen={defaultOpen}
      badge={{ count: rows.length }}
    >
      {rows.length === 0 ? (
        <p className={styles['empty']}>None</p>
      ) : (
        <ul className={styles['list']} aria-label="Alarms">
          {rows.map(({ alarm, fleet }) => (
            <AlarmRow key={alarm.id} alarm={alarm} note={fleet ? 'fleet' : undefined} />
          ))}
        </ul>
      )}
      {!destroyed && (
        <button
          type="button"
          className={styles['add']}
          onClick={(e) =>
            useView.getState().openAlarmForm({
              x: e.clientX,
              y: e.clientY,
              scope,
              trigger:
                scope.kind === 'ship'
                  ? { kind: 'event-type', type: 'node' }
                  : { kind: 'event-type', type: 'soi-change' },
            })
          }
        >
          Add alarm…
        </button>
      )}
    </Section>
  );
}
