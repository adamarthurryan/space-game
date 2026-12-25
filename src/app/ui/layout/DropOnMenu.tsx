import { DROPPABLE_EVENTS, type DroppableEvent } from '../../../model/sim/clock';
import { useWorld } from '../../store/useWorld';
import { Popover } from './Popover';
import styles from './Timeline.module.css';

const LABELS: Record<DroppableEvent, string> = {
  node: 'Burn start',
  'soi-change': 'SOI change',
  impact: 'Impact',
};

/**
 * "Drop to ×1 on ▾" (S4-7, S10-2 in planning/archive/sprint-10.md): which events drop the warp to ×1 when
 * they are handled, one by one or all together.
 */
export function DropOnMenu() {
  useWorld((s) => s.version);
  const world = useWorld((s) => s.world);
  const { setDropOn } = useWorld.getState();
  const dropOn = world.clock.dropOn;
  const all = DROPPABLE_EVENTS.every((k) => dropOn[k]);
  const some = DROPPABLE_EVENTS.some((k) => dropOn[k]);

  return (
    <Popover
      label="Drop to ×1 on ▾"
      className={styles['dropOn']}
      buttonClassName={styles['button']}
      panelClassName={styles['dropMenu']}
    >
      {() => (
        <fieldset className={styles['dropFields']} aria-label="Drop to ×1 on">
          {DROPPABLE_EVENTS.map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={dropOn[k]}
                onChange={(e) => setDropOn(k, e.target.checked)}
              />
              {LABELS[k]}
            </label>
          ))}
          <label>
            <input
              type="checkbox"
              checked={all}
              ref={(el) => {
                if (el) el.indeterminate = some && !all;
              }}
              onChange={(e) => setDropOn('all', e.target.checked)}
            />
            All events
          </label>
        </fieldset>
      )}
    </Popover>
  );
}
