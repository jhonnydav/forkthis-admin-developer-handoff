
export const DAY_MS = 86_400_000

/**
 * Shared time helpers for every analytics section (§5).
 *
 * "Now" is derived from the fixture, never `Date.now()`. Wall-clock time
 * would make every number drift as the days pass — a "30-day active users"
 * figure would quietly decay toward zero and the metric tests would start
 * failing on a date nobody chose.
 *
 * It is anchored to the fixture's **last day with sessions**, not to its
 * `generatedAt`. Those are not the same day: the generator stamps
 * `generatedAt` at the moment it runs, which is some hours into a day that
 * has no data in it yet. Anchoring there made "today" an empty day, so DAU
 * read 0 and stickiness read 0.0% — and the value depended on what time of
 * day someone happened to re-run the generator. Anchoring to the data makes
 * day 0 the last complete day, which is what every one of these windows
 * actually means.
 */
/**
 * The anchor is a constant, not a scan of the fixture.
 *
 * Deriving it meant importing `data/population.ts` here — and this module
 * is imported by `FilterBar`, which the *eager* content screens render. It
 * put the ~670KB fixture straight into the entry chunk, defeating the whole
 * reason the analytics routes are code-split. `window.test.ts` asserts this
 * date still matches the fixture's real last session day, so regenerating
 * the population fails a test rather than silently shifting every window.
 */
export const LAST_DAY_WITH_SESSIONS = '2026-09-04'

/** End of that day, so same-day events all fall inside the window. */
export const NOW_MS = Date.parse(`${LAST_DAY_WITH_SESSIONS}T00:00:00.000Z`) + DAY_MS - 1
export const NOW = new Date(NOW_MS)

export type RangeDays = 7 | 14 | 30 | 90

/**
 * The active window: either one of the presets, or an explicit pair of
 * inclusive ISO dates.
 *
 * Every metric takes a `Range` rather than a day count, which is what lets
 * a custom window work everywhere at once. The alternative — a day count
 * plus an offset — cannot express "1–14 August" without the caller doing
 * arithmetic against a "now" it should not know about.
 */
export type Range =
  | { kind: 'preset'; days: RangeDays }
  | { kind: 'custom'; from: string; to: string }

export const RANGE_LABEL: Record<RangeDays, string> = {
  7: '7 days',
  14: '14 days',
  30: '30 days',
  90: '90 days',
}

export const RANGES: RangeDays[] = [7, 14, 30, 90]

export const preset = (days: RangeDays): Range => ({ kind: 'preset', days })

export const DEFAULT_RANGE: Range = preset(30)

/** ISO date (YYYY-MM-DD) for a timestamp. */
export const isoDay = (ms: number): string => new Date(ms).toISOString().slice(0, 10)

/** Start-of-day ms for an ISO datetime string. */
export const dayStart = (iso: string): number => {
  const d = new Date(iso)
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
}

export const daysAgo = (n: number): number => NOW_MS - n * DAY_MS

/**
 * Window length in whole days. A custom range is inclusive of both ends, so
 * 1–7 August is seven days, not six.
 */
export function rangeLength(r: Range): number {
  if (r.kind === 'preset') return r.days
  const from = dayStart(`${r.from}T00:00:00.000Z`)
  const to = dayStart(`${r.to}T00:00:00.000Z`)
  return Math.max(1, Math.round((to - from) / DAY_MS) + 1)
}

/**
 * The window's last day, as a start-of-day timestamp.
 *
 * Clamped to the fixture's own last day: a custom range running into the
 * future would otherwise draw a tail of empty days that reads as a collapse
 * in usage rather than as time that has not happened yet.
 */
export function rangeEndDay(r: Range): number {
  if (r.kind === 'preset') return dayStart(isoDay(NOW_MS))
  const to = dayStart(`${r.to}T00:00:00.000Z`)
  return Math.min(to, dayStart(isoDay(NOW_MS)))
}

export const rangeLabel = (r: Range): string =>
  r.kind === 'preset' ? RANGE_LABEL[r.days] : `${r.from} → ${r.to}`

/** Every day in the window, oldest first — so a chart has a continuous axis
 * even on days where nothing happened. Gaps in a time series read as "no
 * data collected", which is a different claim from "nothing happened". */
export function dayRange(r: Range, back = 0): string[] {
  const length = rangeLength(r)
  const end = rangeEndDay(r) - back * length * DAY_MS
  const out: string[] = []
  for (let i = length - 1; i >= 0; i--) out.push(isoDay(end - i * DAY_MS))
  return out
}

/**
 * Start of the window, aligned to midnight UTC of its earliest day.
 *
 * Day alignment is not cosmetic. A rolling `now - 30 * 24h` cutoff includes
 * part of a 31st calendar day, so a headline total computed that way does
 * not equal the sum of the 30 daily bars drawn underneath it — the total and
 * its own chart disagree. Every window in every section starts here.
 */
export const windowStart = (r: Range): number =>
  rangeEndDay(r) - (rangeLength(r) - 1) * DAY_MS

/**
 * Bounded at both ends. A lower bound alone would count records dated after
 * the window — the fixture carries signups on the day after its last
 * session — which makes a headline total disagree with the daily series
 * beneath it, since `dayRange` stops at the window's last day.
 */
export const withinDays = (iso: string, r: Range): boolean => withinWindow(iso, r, 0)

/**
 * The same-length window `back` periods earlier — `back: 1` is "the previous
 * 30 days" for a 30-day view. Deltas on the stat tiles are computed against
 * this rather than against nothing: a bare number tells you the level, not
 * whether it is moving, and "up 12%" is the part anyone acts on.
 */
export function withinWindow(iso: string, r: Range, back = 0): boolean {
  const t = new Date(iso).getTime()
  const length = rangeLength(r)
  const endDay = rangeEndDay(r) - back * length * DAY_MS
  const end = endDay + DAY_MS - 1
  const start = endDay - (length - 1) * DAY_MS
  return t >= start && t <= end
}

/** The ISO week key (Monday-anchored) a date falls in — retention cohorts. */
export function weekKey(iso: string): string {
  const d = new Date(iso)
  const day = (d.getUTCDay() + 6) % 7 // Monday = 0
  const monday = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day)
  return isoDay(monday)
}

export type TimePoint = { date: string; value: number }
export type Slice = {
  label: string
  value: number
  /**
   * Position in the category's own canonical order, used for colour.
   *
   * Without this, a chart colours slice `i` by its index in a rank-sorted
   * array — so re-ranking (a date-range change, a filter) repaints the
   * survivors and "iOS is orange" stops being true mid-session. Colour has to
   * follow the entity, and for these fixed enumerations the entity's position
   * in its own declaration order is the stable key.
   *
   * Metrics over a fixed option set (platform, goal, entry point) set it.
   * Metrics over open sets (country, author, search term) leave it undefined
   * and fall back to display order, which is correct for them: there is no
   * enumeration to be stable against, and they are single-hue anyway.
   */
  colorIndex?: number
}

/**
 * Rank descending and keep the top `n`, folding the remainder into "Other".
 *
 * Categorical palettes are never cycled, so anything past the palette's four
 * identity hues has to fold rather than wrap. The "Other" row is given a
 * `colorIndex` past the palette deliberately: `seriesColor` answers that with
 * the neutral residual, which is what "Other" should look like — it is the
 * absence of an identity, not another one.
 */
export function topWithOther(slices: Slice[], n: number): Slice[] {
  const sorted = [...slices].sort((a, b) => b.value - a.value)
  if (sorted.length <= n) return sorted
  const head = sorted.slice(0, n)
  const rest = sorted.slice(n).reduce((sum, s) => sum + s.value, 0)
  return rest > 0 ? [...head, { label: 'Other', value: rest, colorIndex: n }] : head
}

/** Percentage change from `previous` to `current`, or null when there is no
 * baseline. Returning null rather than 0 keeps "no prior data" visually
 * distinct from "no change" — they mean different things. */
export function delta(current: number, previous: number): number | null {
  if (previous === 0) return null
  return ((current - previous) / previous) * 100
}
