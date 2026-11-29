import type { AlarmScope } from '../../sim/alarms';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import inspector from '../panels/BodyInspector.module.css';
import styles from './AlarmList.module.css';
import { AlarmRow } from './AlarmRow';
import { fleetAlarms, shipAlarms } from './alarmText';
import { isAliveId } from '../../sim/stack';

/**
 * The Alarms section of the ship and fleet inspectors (S6-21): the alarms covering it (for a
 * ship, its own, then its fleet's, marked "fleet"), and Add alarm…. Needs no activation (S6-9).
 */
export function AlarmsSection({ scope }: { scope: Exclude<AlarmScope, { kind: 'global' }> }) {
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version);
  const rows =
    scope.kind === 'ship'
      ? shipAlarms(world, scope.shipId)
      : fleetAlarms(world, scope.fleetId).map((alarm) => ({ alarm, fleet: false }));
  const destroyed = scope.kind === 'ship' && !isAliveId(world, scope.shipId);
  return (
    <>
      <h4 className={inspector['section']}>Alarms</h4>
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
    </>
  );
}
