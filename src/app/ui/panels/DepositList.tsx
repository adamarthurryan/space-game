import type { Deposit } from '../../../model/system/body';
import { depositLine } from './depositText';
import styles from './DepositList.module.css';

/**
 * A body's deposits, one line each (S16-30, S16-31 in planning/sprint-16.md): shared by the
 * inspector's Deposits section (developer setting only, decision 646) and the system browser's
 * detail pane. A line's tooltip is the rule's id.
 */
export function DepositList({ deposits, label }: { deposits: readonly Deposit[]; label: string }) {
  return (
    <ul className={styles['list']} aria-label={label}>
      {deposits.map((d, k) => (
        <li key={k} className={styles['deposit']} data-grade={d.grade} title={`Rule: ${d.rule}`}>
          {depositLine(d)}
        </li>
      ))}
    </ul>
  );
}
