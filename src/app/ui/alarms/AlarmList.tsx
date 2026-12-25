import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { Popover } from '../layout/Popover';
import styles from './AlarmList.module.css';
import { AlarmRow } from './AlarmRow';

/**
 * The top bar's ⏰ n (S6-22 in planning/archive/sprint-6.md): the count of enabled alarms, opening a
 * list of every alarm, with who it covers and when it next fires, and an alarm at a time.
 */
export function AlarmList({ buttonClassName }: { buttonClassName?: string | undefined }) {
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version);
  const alarms = Object.values(world.alarms).sort((a, b) => a.seq - b.seq);
  const enabled = alarms.filter((a) => a.enabled).length;
  return (
    <Popover
      label={`⏰ ${enabled}`}
      ariaLabel={`Alarms: ${enabled} enabled`}
      title="Alarms"
      buttonClassName={buttonClassName}
      panelClassName={styles['panel']}
    >
      {(close) => (
        <div role="region" aria-label="Alarm list">
          {alarms.length === 0 ? (
            <p className={styles['empty']}>No alarms</p>
          ) : (
            <ul className={styles['list']} aria-label="Alarms">
              {alarms.map((a) => (
                <AlarmRow key={a.id} alarm={a} scope />
              ))}
            </ul>
          )}
          <button
            type="button"
            className={styles['add']}
            onClick={(e) => {
              close();
              useView.getState().openAlarmForm({
                x: e.clientX - 200,
                y: e.clientY + 10,
                scope: { kind: 'global' },
                trigger: { kind: 'time', t: world.clock.t + 86_400 },
              });
            }}
          >
            Alarm at a time…
          </button>
        </div>
      )}
    </Popover>
  );
}
