import type { Population } from '@/models/population'
import type { ContentItem, ContentStatus } from '@/models/content'
import { categoryFor } from '@/lib/contentDisplay'
import {
  DEFAULT_RANGE,
  RANGES,
  windowStart,
  withinWindow,
  type Range,
  type RangeDays,
} from '@/lib/metrics/window'

/**
 * Global filters, shared by every main page.
 *
 * Two families, because the console has two subjects and a filter only ever
 * means something to one of them:
 *
 * - **Audience** — platform, country, entry point, onboarding state. These
 *   cut the synthetic population, so they shape the analytics pages.
 * - **Catalogue** — kind, status, author, category. These cut the real
 *   content, so they shape Content Management, Review Queue and Content
 *   Performance.
 *
 * The state is one object regardless, so a cut set on one page is still set
 * on the next. Each page renders only the families that apply to it — a
 * filter offered where it does nothing is worse than one that is absent,
 * because the reader assumes it worked.
 */
export type FilterFamily = 'audience' | 'catalogue'

export type GlobalFilters = {
  range: Range
  // Audience
  platform: string | null
  country: string | null
  entryPoint: string | null
  onboarding: 'completed' | 'incomplete' | null
  /** What they said they were here for (the sign-up goal). */
  goal: string | null
  /** Joined inside the date range, or before it. */
  cohort: 'new' | 'existing' | null
  /** How often they visited inside the date range — a metric cut. */
  usage: UsageLevel | null
  // Catalogue
  kind: string | null
  status: ContentStatus | null
  author: string | null
  category: string | null
  /** A diet tag on the item (vegan, high protein, …). */
  diet: string | null
}

export const EMPTY_FILTERS: GlobalFilters = {
  range: DEFAULT_RANGE,
  platform: null,
  country: null,
  entryPoint: null,
  onboarding: null,
  goal: null,
  cohort: null,
  usage: null,
  kind: null,
  status: null,
  author: null,
  category: null,
  diet: null,
}

export type FilterKey = Exclude<keyof GlobalFilters, 'range'>

export const AUDIENCE_KEYS: FilterKey[] = [
  'platform',
  'country',
  'entryPoint',
  'goal',
  'cohort',
  'usage',
  'onboarding',
]
export const CATALOGUE_KEYS: FilterKey[] = ['kind', 'status', 'author', 'category', 'diet']

export const FAMILY_OF: Record<FilterKey, FilterFamily> = {
  platform: 'audience',
  country: 'audience',
  entryPoint: 'audience',
  onboarding: 'audience',
  goal: 'audience',
  cohort: 'audience',
  usage: 'audience',
  kind: 'catalogue',
  status: 'catalogue',
  author: 'catalogue',
  category: 'catalogue',
  diet: 'catalogue',
}

export const FILTER_LABEL: Record<FilterKey, string> = {
  platform: 'Platform',
  country: 'Country',
  entryPoint: 'Entry point',
  onboarding: 'Set-up',
  goal: 'Goal',
  cohort: 'New or returning',
  usage: 'How often they visit',
  kind: 'Type',
  status: 'Status',
  author: 'Author',
  category: 'Category',
  diet: 'Diet',
}

const PLATFORM_LABELS: Record<string, string> = { ios: 'iOS', android: 'Android', web: 'Web' }
const ENTRY_LABELS: Record<string, string> = {
  organic: 'Organic',
  tiktok: 'TikTok',
  instagram: 'Instagram',
  search: 'Search',
  direct: 'Direct',
}
const ONBOARDING_LABELS: Record<string, string> = {
  completed: 'Completed',
  incomplete: 'Did not finish',
}
const GOAL_LABELS: Record<string, string> = {
  lose: 'Lose weight',
  gain: 'Build muscle',
  maintain: 'Maintain',
  recomp: 'Body recomposition',
}
const COHORT_LABELS: Record<string, string> = {
  new: 'New (joined in this period)',
  existing: 'Returning (joined earlier)',
}

/**
 * Visit-frequency bands, over the active date range.
 *
 * Thresholds are working assumptions, written once so changing them is a
 * one-line edit. A person with no visits in the range is `none`: they are
 * still counted as signed up, they just were not around.
 */
export type UsageLevel = 'heavy' | 'regular' | 'light' | 'none'
export const USAGE_BANDS = { heavy: 5, regular: 2 } as const
const USAGE_LABELS: Record<UsageLevel, string> = {
  heavy: `Heavy (${USAGE_BANDS.heavy}+ visits)`,
  regular: `Regular (${USAGE_BANDS.regular}–${USAGE_BANDS.heavy - 1} visits)`,
  light: 'Light (1 visit)',
  none: 'Not seen (0 visits)',
}
export const USAGE_LEVELS = Object.keys(USAGE_LABELS) as UsageLevel[]
export const usageLevelOf = (visits: number): UsageLevel =>
  visits >= USAGE_BANDS.heavy ? 'heavy' : visits >= USAGE_BANDS.regular ? 'regular' : visits >= 1 ? 'light' : 'none'

export const GOAL_OPTIONS = Object.entries(GOAL_LABELS).map(([value, label]) => ({ value, label }))
export const COHORT_OPTIONS = Object.entries(COHORT_LABELS).map(([value, label]) => ({ value, label }))
export const USAGE_OPTIONS = USAGE_LEVELS.map((value) => ({ value, label: USAGE_LABELS[value] }))

const KIND_LABELS: Record<string, string> = {
  recipe: 'Recipes',
  hack: 'Fast hacks',
  restaurant: 'Restaurants',
}

export const platformLabel = (id: string): string => PLATFORM_LABELS[id] ?? id
export const entryLabel = (id: string): string => ENTRY_LABELS[id] ?? id

/** How a stored id is written on a chip. */
export function valueLabel(key: FilterKey, value: string): string {
  switch (key) {
    case 'platform':
      return PLATFORM_LABELS[value] ?? value
    case 'entryPoint':
      return ENTRY_LABELS[value] ?? value
    case 'onboarding':
      return ONBOARDING_LABELS[value] ?? value
    case 'goal':
      return GOAL_LABELS[value] ?? value
    case 'cohort':
      return value === 'new' ? 'New' : value === 'existing' ? 'Returning' : value
    case 'usage':
      return USAGE_LABELS[value as UsageLevel]?.split(' (')[0] ?? value
    case 'kind':
      return KIND_LABELS[value] ?? value
    case 'status':
      return value.replace('_', ' ')
    default:
      return value
  }
}

/** Rendered label back to stored id — the bars show "iOS", the filter stores
 * "ios", and without this a click sets a filter matching nothing. */
export const platformIdFor = (label: string): string =>
  Object.entries(PLATFORM_LABELS).find(([, v]) => v === label)?.[0] ?? label.toLowerCase()
export const entryIdFor = (label: string): string =>
  Object.entries(ENTRY_LABELS).find(([, v]) => v === label)?.[0] ?? label.toLowerCase()

export const hasPopulationCut = (f: GlobalFilters): boolean =>
  AUDIENCE_KEYS.some((k) => f[k] !== null)

export const hasCatalogueCut = (f: GlobalFilters): boolean =>
  CATALOGUE_KEYS.some((k) => f[k] !== null)

/** Active chips, restricted to the families the current page understands. */
export function activeFilterChips(
  f: GlobalFilters,
  families: FilterFamily[],
): { key: FilterKey; label: string; value: string }[] {
  return ([...AUDIENCE_KEYS, ...CATALOGUE_KEYS] as FilterKey[])
    .filter((k) => families.includes(FAMILY_OF[k]) && f[k] !== null)
    .map((k) => ({
      key: k,
      label: FILTER_LABEL[k],
      value: valueLabel(k, String(f[k])),
    }))
}

export const isRangeDays = (v: number): v is RangeDays =>
  (RANGES as number[]).includes(v)

/**
 * Narrow the population to the active audience cuts.
 *
 * The three collections stay referentially consistent: filtering users drops
 * their sessions, and dropping sessions drops their events. Without that a
 * "sessions per user" figure would divide surviving sessions by a filtered
 * user count and quietly report nonsense.
 *
 * `entryPoint` is a property of a *session*, not a user, so it narrows
 * sessions and events but deliberately leaves `users` intact — a person is
 * not "a TikTok user" because one of their sessions began there.
 */
export function filterPopulation(p: Population, f: GlobalFilters): Population {
  if (!hasPopulationCut(f)) return p

  /** Visits per person inside the date range, only when a usage cut needs it. */
  const visits = new Map<string, number>()
  if (f.usage !== null) {
    for (const sn of p.sessions) {
      if (withinWindow(sn.startedAt, f.range)) visits.set(sn.userId, (visits.get(sn.userId) ?? 0) + 1)
    }
  }

  const users = p.users.filter(
    (u) =>
      (f.platform === null || u.platform === f.platform) &&
      (f.country === null || u.country === f.country) &&
      (f.goal === null || u.goal === f.goal) &&
      (f.cohort === null || cohortMatches(u.signupDate, f)) &&
      (f.usage === null || usageLevelOf(visits.get(u.id) ?? 0) === f.usage) &&
      (f.onboarding === null ||
        (f.onboarding === 'completed'
          ? u.onboardingStep === 'completed'
          : u.onboardingStep !== 'completed')),
  )
  const userIds = new Set(users.map((u) => u.id))

  const sessions = p.sessions.filter(
    (s) => userIds.has(s.userId) && (f.entryPoint === null || s.entryPoint === f.entryPoint),
  )
  const sessionIds = new Set(sessions.map((s) => s.id))
  const events = p.events.filter((e) => sessionIds.has(e.sessionId))

  return { ...p, users, sessions, events }
}

/** New = signed up inside the range; existing = signed up before it. Someone
 * who signs up after a custom window ends is neither. */
function cohortMatches(signupDate: string, f: GlobalFilters): boolean {
  const t = Date.parse(`${signupDate}T00:00:00.000Z`)
  const joinedIn = withinWindow(`${signupDate}T00:00:00.000Z`, f.range)
  return f.cohort === 'new' ? joinedIn : !joinedIn && t < windowStart(f.range)
}

/** Narrow the catalogue to the active content cuts. */
export function filterContent(items: ContentItem[], f: GlobalFilters): ContentItem[] {
  if (!hasCatalogueCut(f)) return items
  return items.filter(
    (i) =>
      (f.kind === null || i.kind === f.kind) &&
      (f.status === null || i.status === f.status) &&
      (f.author === null || i.author === f.author) &&
      (f.category === null || categoryFor(i) === f.category) &&
      (f.diet === null || (i.kind !== 'restaurant' && (i.payload.filterTags ?? []).includes(f.diet))),
  )
}
