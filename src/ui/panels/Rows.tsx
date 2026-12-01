import { withUnits } from '../layout/Readout';
import styles from './BodyInspector.module.css';

/**
 * A list of labelled values for the inspectors: the label in the dim colour, the value a
 * readout (monospaced, tabular, its units dimmed, S10-26), in the preview tint when previewed.
 */
export function Rows({
  rows,
  previewed,
  label,
}: {
  rows: [string, string][];
  previewed?: boolean;
  label?: string;
}) {
  return (
    <dl
      className={`${styles['list']}${previewed ? ` ${styles['previewed']}` : ''}`}
      aria-label={label}
    >
      {rows.map(([k, v]) => (
        <div key={k} style={{ display: 'contents' }}>
          <dt>{k}</dt>
          <dd>{withUnits(v)}</dd>
        </div>
      ))}
    </dl>
  );
}
