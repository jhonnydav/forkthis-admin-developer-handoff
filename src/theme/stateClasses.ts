/**
 * Selection and state classes (2026-09-25): navy acts, blue selects (palette: blue, white, orange).
 * Ported from app-web's src/theme/stateClasses.ts. One home for these so a
 * chip, a segment and a tab cannot drift apart, and design-qa #12 can tell
 * selection from action.
 */
export const SELECTED_CHIP = 'border-transparent bg-selected text-on-selected'
export const CONTROL_ON = 'accent-control-on'
export const ICON_WELL = 'bg-icon-well text-icon-well-ink'
export const POSITIVE_BADGE = 'bg-positive text-positive-ink'
/** Active navigation: navy icon and label on a soft navy plate. Never a
 * line or bar beside or above it. */
export const ACTIVE_NAV = 'bg-primary-soft text-primary'
