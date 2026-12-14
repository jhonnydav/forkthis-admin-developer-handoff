import type { Population } from '@/models/population'
import type { LogKind, MealSource, Tracking } from '@/models/tracking'
import {
  DAY_MS,
  NOW_MS,
  dayRange,
  isoDay,
  rangeLength,
  withinWindow,
  type Range,
  type Slice,
  type TimePoint,
} from '@/lib/metrics/window'
import { activeUsersIn } from '@/lib/metrics/users'

/**
 * Tracking — what people log, and the recipes they write.
 *
 * Everything the web app added beyond browsing (PARITY-V2 #55–#56): the six
 * log tabs and custom recipes. Like every metric here it is a pure function
 * over the generated sample data, and it reads the same filtered population
 * as the rest of the console, so a cut applied anywhere narrows these too.
 */

/** Narrow tracking to the users a filtered population still contains. */
export function trackingFor(t: Tracking, p: Population): Tracking {
  const ids = new Set(p.users.map((u) => u.id))
  return {
    ...t,
    logs: t.logs.filter((l) => ids.has(l.userId)),
    customRecipes: t.customRecipes.filter((c) => ids.has(c.userId)),
  }
}

export function loggers(t: Tracking, range: Range, back = 0): Set<string> {
  const ids = new Set<string>()
  for (const l of t.logs) if (withinWindow(l.at, range, back)) ids.add(l.userId)
  return ids
}

/**
 * Of the people who came back in the window, how many logged something.
 * Restricted to active users so it answers "do the people who show up
 * track?" and cannot exceed 100% — a logger with no session in the window
 * would be a number with no denominator behind it.
 */
export function trackingRate(p: Population, t: Tracking, range: Range, back = 0): number | null {
  const active = new Set<string>()
  for (const s of p.sessions) if (withinWindow(s.startedAt, range, back)) active.add(s.userId)
  if (active.size === 0) return null
  let n = 0
  for (const id of loggers(t, range, back)) if (active.has(id)) n++
  return (n / active.size) * 100
}

export function logCount(t: Tracking, range: Range, back = 0): number {
  return t.logs.filter((l) => withinWindow(l.at, range, back)).length
}

/** Logs per person who logged, per week — "how much do trackers track". */
export function logsPerTrackerPerWeek(t: Tracking, range: Range): number {
  const people = loggers(t, range).size
  if (people === 0) return 0
  return logCount(t, range) / people / (rangeLength(range) / 7)
}

export function logSeries(t: Tracking, range: Range, back = 0): TimePoint[] {
  const byDay = new Map<string, number>()
  for (const l of t.logs) {
    if (!withinWindow(l.at, range, back)) continue
    const day = isoDay(Date.parse(l.at))
    byDay.set(day, (byDay.get(day) ?? 0) + 1)
  }
  return dayRange(range, back).map((date) => ({ date, value: byDay.get(date) ?? 0 }))
}

/** Plain words for the six log tabs, in the order the web app lists them. */
export const LOG_KIND_LABEL: Record<LogKind, string> = {
  meal: 'Meals',
  water: 'Water',
  macros: 'Nutrient entries',
  weight: 'Weigh-ins',
  activity: 'Activity',
  medication: 'Medication',
}

export function logMix(t: Tracking, range: Range): Slice[] {
  const counts = new Map<LogKind, number>()
  for (const l of t.logs) {
    if (withinWindow(l.at, range, 0)) counts.set(l.kind, (counts.get(l.kind) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([kind, value]) => ({ label: LOG_KIND_LABEL[kind], value }))
    .sort((a, b) => b.value - a.value)
}

export const MEAL_SOURCE_LABEL: Record<MealSource, string> = {
  hack: 'A fast hack',
  recipe: 'A ForkThis recipe',
  list: 'Picked from the list',
  custom: 'Their own recipe',
}

/** Where logged meals come from — whether the catalogue is doing its job. */
export function mealSources(t: Tracking, range: Range): Slice[] {
  const counts = new Map<MealSource, number>()
  for (const l of t.logs) {
    if (l.kind !== 'meal' || !l.source || !withinWindow(l.at, range, 0)) continue
    counts.set(l.source, (counts.get(l.source) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([source, value]) => ({ label: MEAL_SOURCE_LABEL[source], value }))
    .sort((a, b) => b.value - a.value)
}

/**
 * How often people log: among people who were active in the last 14 days,
 * how many days (of those 14) they logged on. A habit is days, not totals —
 * forty logs in one afternoon is a binge, not a habit.
 */
export const FREQUENCY_WINDOW = 14
export function loggingFrequency(p: Population, t: Tracking): Slice[] {
  const from = NOW_MS - FREQUENCY_WINDOW * DAY_MS
  const active = new Set<string>()
  for (const s of p.sessions) if (Date.parse(s.startedAt) > from) active.add(s.userId)
  const daysByUser = new Map<string, Set<string>>()
  for (const l of t.logs) {
    const at = Date.parse(l.at)
    if (at <= from || !active.has(l.userId)) continue
    const set = daysByUser.get(l.userId) ?? new Set<string>()
    set.add(isoDay(at))
    daysByUser.set(l.userId, set)
  }
  const buckets = [
    { label: 'Did not log', test: (d: number) => d === 0 },
    { label: '1–3 days', test: (d: number) => d >= 1 && d <= 3 },
    { label: '4–7 days', test: (d: number) => d >= 4 && d <= 7 },
    { label: '8 or more days', test: (d: number) => d >= 8 },
  ]
  return buckets.map((b) => ({
    label: b.label,
    value: [...active].filter((id) => b.test(daysByUser.get(id)?.size ?? 0)).length,
  }))
}

/** A cuisine is shown only when at least this many different people wrote one.
 * The rule that keeps one person's recipe from being identifiable. */
export const MIN_GROUP = 5

export type CustomRecipeSummary = {
  /** Recipes written from scratch or saved from a logged meal. */
  written: number
  /** Copies of a ForkThis recipe that someone adjusted. */
  copies: number
  /** Distinct people doing either. */
  people: number
  /** Cuisines with at least `MIN_GROUP` people, counted in recipes. */
  cuisines: Slice[]
  /** People whose cuisine was too rare to show, grouped rather than named. */
  hiddenPeople: number
}

/** Aggregates only — no event here carries a title or ingredient to leak. */
export function customRecipeSummary(t: Tracking, range: Range): CustomRecipeSummary {
  const events = t.customRecipes.filter((c) => withinWindow(c.at, range, 0))
  const byCuisine = new Map<string, { recipes: number; people: Set<string> }>()
  const everyone = new Set<string>()
  let written = 0
  let copies = 0
  for (const e of events) {
    everyone.add(e.userId)
    if (e.action === 'made_my_version') copies++
    else written++
    const row = byCuisine.get(e.cuisine) ?? { recipes: 0, people: new Set<string>() }
    row.recipes++
    row.people.add(e.userId)
    byCuisine.set(e.cuisine, row)
  }
  const cuisines: Slice[] = []
  const hidden = new Set<string>()
  for (const [label, row] of byCuisine) {
    if (row.people.size >= MIN_GROUP) cuisines.push({ label, value: row.recipes })
    else for (const id of row.people) hidden.add(id)
  }
  cuisines.sort((a, b) => b.value - a.value)
  return { written, copies, people: everyone.size, cuisines, hiddenPeople: hidden.size }
}

/** Active users in the window — re-exported so a page need not import two files. */
export const activePeople = (p: Population, range: Range, back = 0): number =>
  activeUsersIn(p, range, back)

/**
 * What people use the app for, as the share of visits that included each
 * thing. A visit can include several, so these do not add to 100%. Named as
 * the web app names its areas, and "Logging" comes from the tracking data —
 * the old usage list stood in publish events for Track, which were never
 * people logging anything.
 */
export function appUsage(p: Population, t: Tracking, range: Range, back = 0): Slice[] {
  const visits = new Set(
    p.sessions.filter((s) => withinWindow(s.startedAt, range, back)).map((s) => s.id),
  )
  if (visits.size === 0) return []
  const touched = new Map<string, Set<string>>()
  const touch = (label: string, id: string) => {
    if (!visits.has(id)) return
    const set = touched.get(label) ?? new Set<string>()
    set.add(id)
    touched.set(label, set)
  }
  const BY_EVENT: Record<string, string> = {
    view: 'Browsing hacks and recipes',
    save: 'Saving items',
    search: 'Searching',
    assistant_turn: 'Asking ForkThis!',
  }
  for (const e of p.events) if (BY_EVENT[e.kind]) touch(BY_EVENT[e.kind], e.sessionId)
  for (const l of t.logs) touch('Logging food, water and more', l.sessionId)
  return [...touched.entries()]
    .map(([label, set]) => ({ label, value: (set.size / visits.size) * 100 }))
    .sort((a, b) => b.value - a.value)
}

/** This period against the one before, for the same list. */
export type UsageChange = { label: string; now: number; before: number }
export function appUsageChange(p: Population, t: Tracking, range: Range): UsageChange[] {
  const now = new Map(appUsage(p, t, range, 0).map((u) => [u.label, u.value]))
  const before = new Map(appUsage(p, t, range, 1).map((u) => [u.label, u.value]))
  return [...now.keys()]
    .map((label) => ({ label, now: now.get(label) ?? 0, before: before.get(label) ?? 0 }))
    .sort((a, b) => b.now - a.now)
}

/** Times of day, in the words people use. Hours are UTC like every other time
 * in the console, so these describe the sample data's clock, not a timezone. */
export const TIME_BLOCKS = [
  { label: 'Morning (5am–11am)', from: 5, to: 11 },
  { label: 'Midday (11am–3pm)', from: 11, to: 15 },
  { label: 'Afternoon (3pm–7pm)', from: 15, to: 19 },
  { label: 'Evening (7pm–midnight)', from: 19, to: 24 },
  { label: 'Overnight (midnight–5am)', from: 0, to: 5 },
]

/** Share of visits starting in each part of the day. */
export function timeOfDay(p: Population, range: Range): Slice[] {
  const visits = p.sessions.filter((s) => withinWindow(s.startedAt, range, 0))
  if (visits.length === 0) return []
  return TIME_BLOCKS.map((b) => ({
    label: b.label,
    value:
      (visits.filter((s) => {
        const h = new Date(s.startedAt).getUTCHours()
        return h >= b.from && h < b.to
      }).length /
        visits.length) *
      100,
  }))
}
