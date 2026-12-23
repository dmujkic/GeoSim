const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]';

/** Keeps Tab and Shift+Tab inside a modal element: past its last control focus goes to its first, and back. */
export function trapTab(container: HTMLElement, e: KeyboardEvent): void {
  if (e.key !== 'Tab' || e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
  const controls = [...container.querySelectorAll<HTMLElement>(FOCUSABLE)];
  const first = controls[0];
  const last = controls[controls.length - 1];
  if (!first || !last) return;
  const active = document.activeElement;
  const inside = active !== null && container.contains(active);
  // Focus can also sit on the heading, which is before every control but not one itself.
  const beforeFirst = active === first || (inside && !!(first.compareDocumentPosition(active) & Node.DOCUMENT_POSITION_PRECEDING));
  if (e.shiftKey ? !inside || beforeFirst : !inside || active === last) {
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  }
}
