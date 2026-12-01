import { useEffect, useId, useState, type ReactNode } from 'react';
import { useSettings } from '../../store/settings';
import { formatCountdown } from '../format';
import styles from './Section.module.css';

/** What a closed section still shows in its header (S10-27): a count, a warning, or both. */
export interface SectionBadge {
  /** A count (nodes, alarms, ships), shown when above zero. */
  count?: number | undefined;
  /** Why it warns: over budget, an impact, low propellant. Shown as ⚠, with this as its tooltip. */
  warning?: string | null | undefined;
}

/**
 * One collapsible section of an inspector (S10-27 in planning/sprint-10.md): a heading button
 * with ▸ / ▾ and `aria-expanded`, the PREVIEW chip while it shows the preview time (S7-10), a
 * badge that stays visible when it is closed, and any header actions while it is open. Whether it
 * is open is a setting, by `id` (`store/settings.ts`), so it is remembered across inspectors,
 * remounts and sessions; a section the player never toggled takes `defaultOpen`.
 *
 * `reveal` opens it when the value changes to something other than null (and when it mounts
 * with one): the Plan section opens for a selected node, an open tool or N's Add node ▾. The
 * opening is remembered, and the player can close it again.
 */
export function Section({
  id,
  title,
  defaultOpen = false,
  previewT = null,
  now = 0,
  badge,
  actions,
  reveal = null,
  children,
}: {
  id: string;
  title: string;
  defaultOpen?: boolean;
  /** The preview time, or null when the section shows now (or isn't time-dependent). */
  previewT?: number | null;
  now?: number;
  badge?: SectionBadge | undefined;
  /** Controls at the right of the header, shown while it is open (Plan ▾). */
  actions?: ReactNode;
  reveal?: string | null;
  children: ReactNode;
}) {
  const stored = useSettings((s) => s.sections[id]);
  // A new reveal value opens it, adjusted while rendering; the effect stores the opening.
  const [revealed, setRevealed] = useState<string | null>(null);
  const [forced, setForced] = useState(false);
  if (reveal !== revealed) {
    setRevealed(reveal);
    if (reveal !== null) setForced(true);
  }
  const open = forced || (stored ?? defaultOpen);
  useEffect(() => {
    if (forced) useSettings.getState().setSectionOpen(id, true);
  }, [forced, id]);
  const bodyId = useId();
  const count = badge?.count ?? 0;
  const warning = badge?.warning ?? null;

  return (
    <section className={styles['section']} aria-label={title} data-section-id={id}>
      <div className={styles['header']}>
        <h4 className={styles['heading']}>
          <button
            type="button"
            className={styles['toggle']}
            data-section={id}
            aria-expanded={open}
            aria-controls={open ? bodyId : undefined}
            title={open ? `Hide ${title}` : `Show ${title}`}
            onClick={() => {
              setForced(false);
              useSettings.getState().setSectionOpen(id, !open);
            }}
          >
            <span className={styles['glyph']} aria-hidden="true">
              {open ? '▾' : '▸'}
            </span>
            {title}
          </button>
          {previewT !== null && (
            <span className={styles['previewChip']} aria-label="Previewed">
              PREVIEW · T{previewT >= now ? '+' : '−'}
              {formatCountdown(Math.abs(previewT - now))}
            </span>
          )}
        </h4>
        {(count > 0 || warning) && (
          <span className={styles['badge']} data-testid={`${id}-badge`}>
            {count > 0 && (
              <span className={styles['count']} aria-label={`${title}: ${count}`}>
                {count}
              </span>
            )}
            {warning && (
              <span className={styles['warning']} role="img" aria-label={warning} title={warning}>
                ⚠
              </span>
            )}
          </span>
        )}
        {open && actions && <div className={styles['actions']}>{actions}</div>}
      </div>
      {open && (
        <div id={bodyId} className={styles['body']}>
          {children}
        </div>
      )}
    </section>
  );
}

/**
 * A heading inside a section (Upcoming events in Orbit; Modules, Mass and propellant and Engines
 * in Details), with the PREVIEW chip when it shows the preview time (S7-10).
 */
export function SubHeading({
  title,
  previewT = null,
  now = 0,
}: {
  title: string;
  previewT?: number | null;
  now?: number;
}) {
  return (
    <h5 className={styles['subheading']}>
      {title}
      {previewT !== null && (
        <span className={styles['previewChip']} aria-label="Previewed">
          PREVIEW · T{previewT >= now ? '+' : '−'}
          {formatCountdown(Math.abs(previewT - now))}
        </span>
      )}
    </h5>
  );
}
