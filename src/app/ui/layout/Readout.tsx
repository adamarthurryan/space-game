import type { ReactNode } from 'react';
import styles from './Readout.module.css';

/**
 * Units that follow a number in a readout (S10-26 in planning/archive/sprint-10.md). Longest first, so
 * `km/s` isn't read as `km`; `°` follows the number with no space.
 */
const UNIT =
  /(\d) ?(km³\/s²|m\/s²|km\/s|m\/s|m³|km|AU|kg|MN|mbar|bar|yr|mo|min|t|m|s|h|d|K|°)(?![\p{L}\p{N}/²³])/gu;

/**
 * A readout's text with each unit after a number wrapped in the unit class, so units read in the
 * dim text colour: "7.84 km/s", "1253 t / 1253 t", "6327 km · 3659.7 m/s · in 27 min". The text
 * is unchanged (its `textContent` is the same string).
 */
export function withUnits(text: string): ReactNode {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(UNIT)) {
    // The digit stays with the number; the space and the unit go into the span.
    const start = m.index + m[1]!.length;
    out.push(text.slice(last, start));
    out.push(
      <span key={start} className={styles['unit']}>
        {text.slice(start, m.index + m[0].length)}
      </span>,
    );
    last = m.index + m[0].length;
  }
  if (out.length === 0) return text;
  out.push(text.slice(last));
  return out;
}

/** Text with each `⊕` (Earth masses) drawn at the letters' size (step 16b of sprint 16c). */
export function withEarths(text: string): ReactNode {
  const parts = text.split('⊕');
  if (parts.length === 1) return text;
  return parts.flatMap((part, k) =>
    k === 0
      ? [part]
      : [
          <span key={k} className={styles['earth']}>
            ⊕
          </span>,
          part,
        ],
  );
}
