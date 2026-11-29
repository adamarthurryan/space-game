import { Popover } from '../layout/Popover';
import { TEXTURE_CREDITS } from './credits';
import styles from './AboutMenu.module.css';

/**
 * The ≡ menu (S8b-1 in planning/sprint-8b.md): for now only About, with the texture credits.
 * Saves join it in sprint 10.
 */
export function AboutMenu({ buttonClassName }: { buttonClassName?: string | undefined }) {
  return (
    <Popover
      label="≡"
      ariaLabel="Menu"
      title="Menu"
      buttonClassName={buttonClassName}
      panelClassName={styles['panel']}
    >
      {() => (
        <section aria-label="About">
          <h2 className={styles['heading']}>About</h2>
          <p className={styles['text']}>An orbital mechanics sandbox.</p>
          <h3 className={styles['subheading']}>Texture credits</h3>
          <ul className={styles['list']}>
            {TEXTURE_CREDITS.map((c) => (
              <li key={c.source}>
                <a href={c.url} target="_blank" rel="noreferrer">
                  {c.source}
                </a>
                {' — '}
                {c.licenceUrl ? (
                  <a href={c.licenceUrl} target="_blank" rel="noreferrer">
                    {c.licence}
                  </a>
                ) : (
                  c.licence
                )}
                <div className={styles['covers']}>{c.covers}</div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Popover>
  );
}
