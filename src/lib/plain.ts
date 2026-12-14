import type { Slice } from '@/lib/metrics/window'

/**
 * Plain-language sentence builders for chart takeaways.
 *
 * The rule: a sentence a client could read aloud in a meeting. No metric
 * names ("stickiness", "median"), no jargon ("cohort", "funnel"), numbers
 * rounded to what a person would say, and "about the same" rather than a
 * percentage when a change is too small to mean anything.
 */

/** "up 12%", "down 5%", "about the same" — or null with nothing to compare. */
export function changeWords(pct: number | null): string | null {
  if (pct === null) return null
  if (Math.abs(pct) < 2) return 'about the same'
  return `${pct > 0 ? 'up' : 'down'} ${Math.round(Math.abs(pct))}%`
}

/** "Active people are up 12% on the previous 30 days." */
export function trendSentence(subject: string, pct: number | null, days: number): string {
  const words = changeWords(pct)
  if (words === null) return `${subject}: nothing earlier to compare with yet.`
  return words === 'about the same'
    ? `${subject} are about the same as the previous ${days} days.`
    : `${subject} are ${words} on the previous ${days} days.`
}

/** The biggest slice, as a sentence: "Eat out is the most used, at 86%." */
export function leaderSentence(slices: Slice[], format: (n: number) => string, suffix = ''): string | null {
  const top = [...slices].sort((a, b) => b.value - a.value)[0]
  if (!top || top.value <= 0) return null
  return `${top.label} is the most common${suffix}, at ${format(top.value)}.`
}

/** "1 person", "3 people". */
export const people = (n: number): string => `${n.toLocaleString()} ${n === 1 ? 'person' : 'people'}`

/** "1 visit", "3 visits". */
export const plural = (n: number, one: string, many = `${one}s`): string =>
  `${n.toLocaleString()} ${n === 1 ? one : many}`
