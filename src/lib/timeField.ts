/**
 * Recipe `time` is a free string in the data ("35 min"), and one seed recipe
 * says "5 min + overnight". The editor offers a minutes input for the common
 * shape and falls back to raw text for anything else, so no stored value is
 * ever rewritten just by opening the form.
 */

const MINUTES = /^\s*(\d+)\s*min\s*$/i

/** True when the minutes input can show this value and write it back as-is. */
export function isMinutesValue(value: string): boolean {
  return value.trim() === '' || MINUTES.test(value)
}

/** The number part of a minutes value, as the input's text; '' otherwise. */
export function minutesOf(value: string): string {
  return MINUTES.exec(value)?.[1] ?? ''
}

/** What the minutes input stores: `"<n> min"`, or '' when nothing is typed. */
export function formatMinutes(input: string): string {
  const digits = input.replace(/\D/g, '')
  return digits ? `${Number(digits)} min` : ''
}
