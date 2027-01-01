import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import styles from './SensorPanel.module.css';

export interface Option<T extends string> {
  id: T;
  label: string;
  /** More of it, at the right of a list's row. */
  detail?: ReactNode;
  title?: string | undefined;
  /** Why it can't be chosen. */
  refusal?: string | null;
}

/**
 * One of several (the ARIA radio group): a row of buttons, or a list. Tab goes to the chosen one and the arrows change the choice,
 * passing over those that can't be chosen. Buttons and not radio inputs, as inputs keep every key and M, S and the
 * clock's keys should work here.
 */
export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
  list = false,
}: {
  label: string;
  options: readonly Option<T>[];
  value: T;
  onChange(id: T): void;
  list?: boolean;
}) {
  const refs = useRef(new Map<T, HTMLButtonElement>());
  const onKeyDown = (e: KeyboardEvent) => {
    const step =
      e.key === 'ArrowDown' || e.key === 'ArrowRight'
        ? 1
        : e.key === 'ArrowUp' || e.key === 'ArrowLeft'
          ? -1
          : 0;
    if (step === 0) return;
    e.preventDefault();
    const open = options.filter((o) => !o.refusal);
    const at = open.findIndex((o) => o.id === value);
    const next = open[(at + step + open.length) % open.length];
    if (!next) return;
    onChange(next.id);
    refs.current.get(next.id)?.focus();
  };
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={styles[list ? 'list' : 'choice']}
      onKeyDown={onKeyDown}
    >
      {options.map((o) => (
        <button
          key={o.id}
          ref={(el) => {
            if (el) refs.current.set(o.id, el);
            else refs.current.delete(o.id);
          }}
          type="button"
          role="radio"
          aria-checked={o.id === value}
          tabIndex={o.id === value ? 0 : -1}
          disabled={!!o.refusal}
          title={o.refusal ?? o.title}
          data-option={o.id}
          onClick={() => onChange(o.id)}
        >
          <span>{o.label}</span>
          {o.detail !== undefined && <span className={styles['detail']}>{o.detail}</span>}
        </button>
      ))}
    </div>
  );
}
