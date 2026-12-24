import type { Alarm } from '../../../model/sim/alarms';
import { useView } from '../../store/useView';
import { useSimTime, useWorld } from '../../store/useWorld';
import styles from './AlarmList.module.css';
import { alarmSummary, nextFireText, scopeText } from './alarmText';

/**
 * One alarm in a list (S6-21, S6-22): what it is, when it next fires, an enabled checkbox, Edit
 * and Delete. `scope` adds who it covers; `note` marks a fleet alarm in a ship's list.
 */
export function AlarmRow({
  alarm,
  scope = false,
  note,
}: {
  alarm: Alarm;
  scope?: boolean;
  note?: string | undefined;
}) {
  const world = useWorld((s) => s.world);
  const now = useSimTime();
  const acts = useWorld.getState();
  const summary = alarmSummary(world, alarm);
  return (
    <li className={styles['row']} aria-label={summary} data-alarm={alarm.id}>
      <input
        type="checkbox"
        aria-label="Enabled"
        title="Enabled"
        checked={alarm.enabled}
        onChange={(e) => acts.editAlarm(alarm.id, { enabled: e.target.checked })}
      />
      <span className={styles['text']}>
        {scope && <span className={styles['scope']}>{scopeText(world, alarm)} · </span>}
        {summary}
        {alarm.isDefault && <span className={styles['note']}> · default</span>}
        {note && <span className={styles['note']}> · {note}</span>}
        <span className={styles['next']}>{nextFireText(world, alarm.id, now)}</span>
      </span>
      <button
        type="button"
        className={styles['small']}
        onClick={(e) =>
          useView.getState().openAlarmForm({
            x: e.clientX,
            y: e.clientY,
            scope: alarm.scope,
            editId: alarm.id,
          })
        }
      >
        Edit
      </button>
      <button
        type="button"
        className={styles['small']}
        aria-label={`Delete alarm: ${summary}`}
        onClick={() => acts.deleteAlarm(alarm.id)}
      >
        ×
      </button>
    </li>
  );
}
