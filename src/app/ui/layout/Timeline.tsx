import { calendarFromJd, jdFromSimTime } from '../../../foundation/math/time';
import { WARP_STEPS, warpStep } from '../../../model/sim/clock';
import { useSimTime, useWorld } from '../../store/useWorld';
import { formatDate, formatWarp } from '../format';
import { ShowMenu } from '../timeline/ShowMenu';
import { TimelineStrip } from '../timeline/TimelineStrip';
import { WarpToButtons } from '../timeline/WarpToButtons';
import { DropOnMenu } from './DropOnMenu';
import styles from './Timeline.module.css';

/** Time controls, warp-to, the event strip and preview (sprint 5), and the date. */
export function Timeline() {
  // Subscribing to the version re-renders the controls after every clock action.
  useWorld((s) => s.version);
  const world = useWorld((s) => s.world);
  const { toggleX1, warpUp, warpDown } = useWorld.getState();
  const clock = world.clock;
  const t = useSimTime();

  const date = formatDate(calendarFromJd(jdFromSimTime(world.system.epochJd, t)));
  const atMin = clock.warpIndex <= 0;
  const atMax = clock.warpIndex >= WARP_STEPS.length - 1;
  // The ×1 button (S10-4): drops to ×1, or at ×1 goes back to the last warp (×10 if none).
  const atX1 = clock.warpIndex === 0 && !clock.warpTo;
  const resumeTo = formatWarp(WARP_STEPS[clock.resumeWarpIndex > 0 ? clock.resumeWarpIndex : 1]!);
  const x1Label = atX1 ? `Resume ${resumeTo}` : 'Drop to ×1';

  return (
    <footer className={styles['timeline']}>
      <div className={styles['controls']} role="group" aria-label="Time controls">
        <button
          type="button"
          className={styles['button']}
          aria-label="Slower"
          title={atMin ? 'Already at the slowest warp, ×1' : 'Slower (,)'}
          disabled={atMin}
          onClick={warpDown}
        >
          ◀◀
        </button>
        <button
          type="button"
          className={styles['button']}
          aria-label={x1Label}
          title={`${x1Label} (Space)`}
          onClick={toggleX1}
        >
          {atX1 ? '▶' : '×1'}
        </button>
        <button
          type="button"
          className={styles['button']}
          aria-label="Faster"
          title={atMax ? 'Already at the fastest warp' : 'Faster (.)'}
          disabled={atMax}
          onClick={warpUp}
        >
          ▶▶
        </button>
      </div>
      <output className={`${styles['readout']} ${styles['warp']}`} aria-label="Warp rate">
        {formatWarp(warpStep(clock))}
      </output>
      <DropOnMenu />
      <WarpToButtons />
      <ShowMenu />
      <TimelineStrip />
      <output className={styles['readout']} aria-label="Date">
        {date}
      </output>
    </footer>
  );
}
