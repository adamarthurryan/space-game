import { useView } from '../../store/useView';
import { formatCountdown } from '../format';
import styles from './BodyInspector.module.css';

/** The inspector's time: the preview time while previewing, else now (S7-9). */
export function useInspectorTime(now: number): { t: number; previewing: boolean } {
  const preview = useView((s) => s.preview);
  return preview && preview.t !== now
    ? { t: preview.t, previewing: true }
    : { t: now, previewing: false };
}

/**
 * A section header, with "PREVIEW · T+3 d 4 h" when the section shows the preview time (S7-10
 * in planning/sprint-7.md).
 */
export function SectionHeading({
  title,
  previewT,
  now,
}: {
  title: string;
  /** The preview time, or null when the section shows now. */
  previewT: number | null;
  now: number;
}) {
  return (
    <h4 className={styles['section']}>
      {title}
      {previewT !== null && (
        <span className={styles['previewChip']} aria-label="Previewed">
          PREVIEW · T{previewT >= now ? '+' : '−'}
          {formatCountdown(Math.abs(previewT - now))}
        </span>
      )}
    </h4>
  );
}
