import { useLayoutEffect, type RefObject } from 'react';

/** The attribute that marks the scroll pane whose sections' titles stick (S12-7): `Inspector`. */
export const STICKY_PANE_ATTR = 'data-sticky-pane';

/**
 * Numbers the sections inside `ref` for their sticky titles (S12-7 in planning/archive/sprint-12.md):
 * each `section[data-section-id]` gets `--section-index` and `--section-count` (and the same as
 * `data-section-index` / `data-section-count`, which a title's click reads), so the CSS stacks
 * the stuck headers with no scroll listener. Sections come and go with the selection and the
 * world (Stack, Burn, Alarms), often from a child's own render, so a mutation observer renumbers
 * them whenever the panel's elements change.
 */
export function useStickySections(ref: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const number = () => {
      const sections = [...root.querySelectorAll<HTMLElement>('section[data-section-id]')];
      const n = String(sections.length);
      sections.forEach((s, i) => {
        const index = String(i);
        if (s.dataset['sectionIndex'] === index && s.dataset['sectionCount'] === n) return;
        s.dataset['sectionIndex'] = index;
        s.dataset['sectionCount'] = n;
        s.style.setProperty('--section-index', index);
        s.style.setProperty('--section-count', n);
      });
    };
    number();
    const observer = new MutationObserver(number);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [ref]);
}
