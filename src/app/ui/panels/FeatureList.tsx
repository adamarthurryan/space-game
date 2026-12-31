import { useEffect, useState } from 'react';
import type { Deposit } from '../../../model/system/body';
import { surfaceKey, type SurfaceInput } from '../../../model/surface/input';
import type { SurfaceSurvey } from '../../../model/surface/sites';
import { runJob } from '../../store/jobs';
import styles from './DepositList.module.css';
import { featureLine, siteLine } from './featureText';

/**
 * A generated world's surface features, and the one that holds each deposit (S16d-4 in planning/sprint-16d.md): the
 * inspector's Features section, in the developer setting only. The job worker works them out, as it takes some
 * tenths of a second.
 */
export function FeatureList({
  input,
  deposits,
  name,
}: {
  input: SurfaceInput;
  deposits: readonly Deposit[];
  name: string;
}) {
  const key = surfaceKey(input);
  const [found, setFound] = useState<{ key: string; survey: SurfaceSurvey | null } | null>(null);
  useEffect(() => {
    const abort = new AbortController();
    runJob('survey', input, { signal: abort.signal }).then(
      (survey) => setFound({ key, survey }),
      () => {
        if (!abort.signal.aborted) setFound({ key, survey: null });
      },
    );
    return () => abort.abort();
    // The key stands for the input, which is made anew at each drawing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (found?.key !== key) return <p className={styles['note']}>Working out…</p>;
  if (!found.survey) return <p className={styles['note']}>These couldn’t be worked out.</p>;
  const { features, sites } = found.survey;
  return (
    <>
      {sites.length > 0 && (
        <ul className={styles['list']} aria-label={`Where the deposits of ${name} lie`}>
          {sites.map((s) => (
            <li key={s.deposit} className={styles['deposit']}>
              {siteLine(deposits[s.deposit]!, s, features)}
            </li>
          ))}
        </ul>
      )}
      <ul className={styles['list']} aria-label={`Features of ${name}`}>
        {features.map((f) => (
          <li key={f.id} className={styles['deposit']} title={`From: ${f.from}`}>
            {featureLine(f)}
          </li>
        ))}
      </ul>
    </>
  );
}
