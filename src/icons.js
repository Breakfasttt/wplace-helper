/** Calquyt icon set: one stroke weight, drawn in the current text color.
 * Every icon is a 16x16 SVG string meant for `innerHTML`, hidden from screen readers
 * (the button carrying it has its own `aria-label`).
 * @since 0.97.2
 */

const svg = (paths) => `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`;

export const icons = Object.freeze({
  /** Fold / unfold (rotated by CSS when the window is collapsed) */
  chevron: svg('<path d="M4 6l4 4 4-4"/>'),
  /** Close a window */
  close: svg('<path d="M4 4l8 8M12 4l-8 8"/>'),
  /** Switch a window to fullscreen */
  maximize: svg('<rect x="3" y="3" width="10" height="10" rx="1"/>'),
  /** Switch a window back to windowed mode */
  restore: svg('<rect x="3" y="5.5" width="7.5" height="7.5" rx="1"/><path d="M5.5 5.5V3h7.5v7.5h-2.5"/>'),
  /** Put the window back at its starting place */
  recenter: svg('<path d="M8 2v3M8 11v3M2 8h3M11 8h3"/><circle cx="8" cy="8" r="2.5"/>'),
  /** Use the coordinates of the last clicked pixel */
  pin: svg('<path d="M8 14s-4.5-4.2-4.5-7.5a4.5 4.5 0 0 1 9 0C12.5 9.8 8 14 8 14z"/><circle cx="8" cy="6.5" r="1.5"/>'),
  /** Template picture placeholder */
  image: svg('<rect x="2.5" y="3" width="11" height="10" rx="1"/><circle cx="6" cy="6.5" r="1.2"/><path d="M3 12l3.5-3.5 2.5 2.5 2-2 2.5 2.5"/>'),
  /** Color shown on the calque */
  eye: svg('<path d="M2 8s2.2-4 6-4 6 4 6 4-2.2 4-6 4-6-4-6-4z"/><circle cx="8" cy="8" r="1.8"/>'),
  /** Color hidden on the calque */
  eyeOff: svg('<path d="M2 8s2.2-4 6-4 6 4 6 4-2.2 4-6 4-6-4-6-4z"/><circle cx="8" cy="8" r="1.8"/><path d="M3 13L13 3"/>'),
  /** Calque locked */
  lock: svg('<rect x="3.5" y="7" width="9" height="7" rx="1"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/>'),
  /** Calque unlocked: it can be moved */
  unlock: svg('<rect x="3.5" y="7" width="9" height="7" rx="1"/><path d="M5.5 7V5a2.5 2.5 0 0 1 4.9-.7"/>'),
  /** Measure a rectangle between two pixels */
  ruler: svg('<rect x="1.5" y="5" width="13" height="6" rx="1"/><path d="M4.5 5v2.5M7 5v1.5M9.5 5v2.5M12 5v1.5"/>'),
  /** Nudge the calque by one pixel */
  arrowUp: svg('<path d="M8 13V3M4 7l4-4 4 4"/>'),
  arrowDown: svg('<path d="M8 3v10M4 9l4 4 4-4"/>'),
  arrowLeft: svg('<path d="M13 8H3M7 4L3 8l4 4"/>'),
  arrowRight: svg('<path d="M3 8h10M9 4l4 4-4 4"/>'),
});
