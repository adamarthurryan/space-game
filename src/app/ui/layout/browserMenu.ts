/**
 * Whether the browser's own context menu may open on a target (S12-25 in planning/archive/sprint-12.md):
 * only in text inputs, textareas and editable text, so copy and paste still work.
 */
export function allowsBrowserMenu(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target instanceof HTMLElement && target.isContentEditable) return true;
  return (
    target.closest(
      'textarea, input:not([type]), input[type="text"], input[type="search"], input[type="number"]',
    ) !== null
  );
}

/** Prevents the browser's context menu anywhere in the game but text fields (S12-25). */
export function suppressBrowserMenu(e: MouseEvent) {
  if (!allowsBrowserMenu(e.target)) e.preventDefault();
}
