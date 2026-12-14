import type { MealCategory } from '@/data/seed'
import { KNOWN_POLICY_FIELDS, POLICY_FIELDS } from '@/lib/contentValidation'
import type { Settings } from '@/state/settingsStore'

/** The only settings this screen edits. Everything else in the store stays
 * out of the draft and out of the save patch. */
export type Draft = {
  requiredForPublish: string[]
  defaultCategory: MealCategory
  imageHouseStyle: string
}

export const draftFrom = (s: Settings): Draft => ({
  requiredForPublish: s.requiredForPublish,
  defaultCategory: s.defaultCategory,
  imageHouseStyle: s.imageHouseStyle,
})

/** Order-insensitive: the list is a set of rules, not a sequence. */
export function sameRules(a: string[], b: string[]): boolean {
  const A = new Set(a)
  const B = new Set(b)
  return A.size === B.size && [...A].every((k) => B.has(k))
}

/** Whitespace around the house style is not a change: Save trims it. */
export const isDirty = (d: Draft, s: Settings): boolean =>
  !sameRules(d.requiredForPublish, s.requiredForPublish) ||
  d.defaultCategory !== s.defaultCategory ||
  d.imageHouseStyle.trim() !== s.imageHouseStyle.trim()

/** Known keys in `POLICY_FIELDS` order, then unknown keys as they were —
 * kept until someone removes them, never silently dropped. */
export function canonicalRules(list: string[]): string[] {
  const set = new Set(list)
  return [...KNOWN_POLICY_FIELDS.filter((k) => set.has(k)), ...[...set].filter((k) => !POLICY_FIELDS[k])]
}

export const patchFrom = (d: Draft): Draft => ({
  requiredForPublish: canonicalRules(d.requiredForPublish),
  defaultCategory: d.defaultCategory,
  imageHouseStyle: d.imageHouseStyle.trim(),
})
