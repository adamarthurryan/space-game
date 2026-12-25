import { TEXTURE_CREDITS } from './credits';
import styles from './About.module.css';

/**
 * About and the texture credits (S8b-1 in planning/archive/sprint-8b.md), shown in the game menu (S10-5
 * in planning/archive/sprint-10.md).
 */
export function About() {
  return (
    <section aria-label="About" className={styles['about']}>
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
  );
}
