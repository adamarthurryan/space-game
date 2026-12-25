import { useState, type FormEvent } from 'react';
import { seedProblem } from '../../../generation/systems/seed';
import styles from './GameMenu.module.css';
import { randomSeed } from './saveText';

/**
 * New game ▾ → Generated system… (S13-27 in planning/sprint-13.md): a seed, a dice button for a
 * random one, and Create. A bad seed is refused with the generator's reason (S13-2).
 */
export function GeneratedForm({
  onCreate,
  onCancel,
}: {
  onCreate: (seed: string) => void;
  onCancel: () => void;
}) {
  const [seed, setSeed] = useState(() => randomSeed(Math.random));
  const problem = seedProblem(seed);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (problem === null) onCreate(seed.trim());
  };

  return (
    <form className={styles['saveAs']} aria-label="Generated system" onSubmit={submit}>
      <div className={styles['field']}>
        <label htmlFor="generated-seed">Seed</label>
        <span className={styles['row']}>
          <input
            id="generated-seed"
            type="text"
            value={seed}
            autoFocus
            spellCheck={false}
            aria-invalid={problem !== null}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => setSeed(e.target.value)}
          />
          <button
            type="button"
            className={styles['small']}
            title="A random seed"
            aria-label="Random seed"
            onClick={() => setSeed(randomSeed(Math.random))}
          >
            🎲
          </button>
        </span>
      </div>
      {problem && (
        <p className={styles['error']} role="alert">
          {problem}
        </p>
      )}
      <div className={styles['row']}>
        <button
          type="submit"
          className={styles['item']}
          disabled={problem !== null}
          title={problem ?? undefined}
        >
          Create
        </button>
        <button type="button" className={styles['item']} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
