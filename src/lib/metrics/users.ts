import type { Goal, Population, PopulationUser } from '@/models/population'
import { CHART_PALETTE } from '@/theme/tokens'
import type { FunnelStep } from '@/lib/metrics/engagement'
import {
  DAY_MS,
  NOW_MS,
  dayRange,
  daysAgo,
  dayStart,
  isoDay,
  topWithOther,
  weekKey,
  preset,
  withinDays,
  withinWindow,
  type Range,
  type RangeDays,
  type Slice,
  type TimePoint,
} from '@/lib/metrics/window'

/** §7.2 — Users & Growth (A-11). Analytics only; account management is
 * Settings (A-15/A-10). Every function here is pure over the population. */

/** Users with at least one session on a given day. */
function activeUserIdsByDay(p: Population): Map<string, Set<string>> {
  const byDay = new Map<string, Set<string>>()
  for (const s of p.sessions) {
    const day = isoDay(dayStart(s.startedAt))
    let set = byDay.get(day)
    if (!set) byDay.set(day, (set = new Set()))
    set.add(s.userId)
  }
  return byDay
}

/** Distinct users active in the trailing `days` window. */
export function activeUsers(p: Population, range: Range): number {
  const ids = new Set<string>()
  for (const s of p.sessions) if (withinDays(s.startedAt, range)) ids.add(s.userId)
  return ids.size
}

export const dau = (p: Population): number => activeUsersOnDay(p, 0)
export const wau = (p: Population): number => activeUsers(p, preset(7))
export const mau = (p: Population): number => activeUsers(p, preset(30))

/** Distinct users active on the day `n` days back from the fixture's now. */
export function activeUsersOnDay(p: Population, n: number): number {
  const target = isoDay(daysAgo(n))
  const ids = new Set<string>()
  for (const s of p.sessions) if (isoDay(dayStart(s.startedAt)) === target) ids.add(s.userId)
  return ids.size
}

/**
 * Daily active users across the window — the series behind the DAU chart.
 *
 * `back` shifts to an earlier window of the same length. The chart draws
 * `back: 1` underneath as a dashed baseline: a trend line alone says what
 * happened, the baseline says whether it beats last period, which is the
 * question anyone actually has. The returned dates are the *current*
 * window's, so both series share one x-axis rather than being plotted
 * against dates that do not line up.
 */
export function dauSeries(p: Population, range: Range, back = 0): TimePoint[] {
  const byDay = activeUserIdsByDay(p)
  const current = dayRange(range)
  const source = dayRange(range, back)
  return source.map((date, i) => ({
    date: current[i],
    value: byDay.get(date)?.size ?? 0,
  }))
}

/**
 * Rolling `window`-day distinct actives, one point per day.
 *
 * Exists so the "Active users" tile can spark the measure it displays. That
 * tile shows `wau` — 7-day distinct actives — but sparked `dauSeries`, a
 * daily count over 30 days: a different measure over a different window, so
 * the trend under the number described something else entirely. Distinct
 * users over a rolling week is not the sum of seven daily counts (a user
 * active on three days counts once), so it has to be computed, not derived.
 */
export function rollingActiveSeries(
  p: Population,
  days: RangeDays,
  window = 7,
): TimePoint[] {
  const byDay = activeUserIdsByDay(p)
  return dayRange(preset(days)).map((date) => {
    const ids = new Set<string>()
    const end = Date.parse(`${date}T00:00:00.000Z`)
    for (let back = 0; back < window; back++) {
      for (const id of byDay.get(isoDay(end - back * DAY_MS)) ?? []) ids.add(id)
    }
    return { date, value: ids.size }
  })
}

/**
 * Stickiness — DAU/MAU. Reported as a percentage because that is how the
 * ratio is universally read; a bare 0.14 invites being mistaken for a count.
 */
export function stickiness(p: Population): number {
  const m = mau(p)
  if (m === 0) return 0
  return (activeUsersOnDay(p, 0) / m) * 100
}

export function newSignups(p: Population, range: Range, back = 0): number {
  return p.users.filter((u) => withinWindow(`${u.signupDate}T00:00:00.000Z`, range, back)).length
}

/** Distinct users active in the window `back` periods ago. */
export function activeUsersIn(p: Population, range: Range, back: number): number {
  const ids = new Set<string>()
  for (const s of p.sessions) if (withinWindow(s.startedAt, range, back)) ids.add(s.userId)
  return ids.size
}

export function signupSeries(p: Population, range: Range): TimePoint[] {
  const counts = new Map<string, number>()
  for (const u of p.users) counts.set(u.signupDate, (counts.get(u.signupDate) ?? 0) + 1)
  return dayRange(range).map((date) => ({ date, value: counts.get(date) ?? 0 }))
}

/**
 * New vs returning, per day. "New" means the user signed up that same day —
 * so the two series sum to that day's active users and can be stacked
 * honestly rather than overlapping.
 */
export function newVsReturning(
  p: Population,
  range: Range,
): { date: string; newUsers: number; returning: number }[] {
  const signupById = new Map(p.users.map((u) => [u.id, u.signupDate]))
  const byDay = new Map<string, { newUsers: Set<string>; returning: Set<string> }>()
  for (const s of p.sessions) {
    const day = isoDay(dayStart(s.startedAt))
    let bucket = byDay.get(day)
    if (!bucket) byDay.set(day, (bucket = { newUsers: new Set(), returning: new Set() }))
    if (signupById.get(s.userId) === day) bucket.newUsers.add(s.userId)
    else bucket.returning.add(s.userId)
  }
  return dayRange(range).map((date) => {
    const b = byDay.get(date)
    return { date, newUsers: b?.newUsers.size ?? 0, returning: b?.returning.size ?? 0 }
  })
}

/** A week that has not started is `null`. A week in progress is reported
 * with `partial: true` — its number is real but still climbing. */
export type CohortCell = { pct: number; partial: boolean }

export type CohortRow = {
  cohort: string
  size: number
  weeks: (CohortCell | null)[]
}

/**
 * Weekly retention cohorts, by signup week.
 *
 * Three states, not two, because two is what makes retention grids lie:
 *
 * - **not started** → `null`, rendered as a dash.
 * - **in progress** → a real number flagged `partial`. A week that began
 *   yesterday genuinely has near-zero retention *so far*; printed as a plain
 *   "0%" beside completed weeks it reads as total churn, which is the single
 *   most misread cell on any cohort grid.
 * - **complete** → a plain number.
 */
export function retentionCohorts(p: Population, weeks = 6): CohortRow[] {
  const sessionsByUser = new Map<string, number[]>()
  for (const s of p.sessions) {
    const list = sessionsByUser.get(s.userId) ?? []
    list.push(dayStart(s.startedAt))
    sessionsByUser.set(s.userId, list)
  }

  const byCohort = new Map<string, PopulationUser[]>()
  for (const u of p.users) {
    const key = weekKey(u.signupDate)
    byCohort.set(key, [...(byCohort.get(key) ?? []), u])
  }

  return [...byCohort.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .slice(0, 8)
    .map(([cohort, members]) => {
      const cohortStart = new Date(`${cohort}T00:00:00.000Z`).getTime()
      const row: (CohortCell | null)[] = []
      for (let w = 0; w < weeks; w++) {
        const from = cohortStart + w * 7 * DAY_MS
        const to = from + 7 * DAY_MS
        if (from > NOW_MS || members.length === 0) {
          row.push(null) // week hasn't started — not zero retention
          continue
        }
        const active = members.filter((u) =>
          (sessionsByUser.get(u.id) ?? []).some((t) => t >= from && t < to),
        ).length
        row.push({ pct: (active / members.length) * 100, partial: to > NOW_MS })
      }
      return { cohort, size: members.length, weeks: row }
    })
}

/**
 * The weighted average retention curve across all cohorts — the baseline a
 * single cohort is judged against. Without it a 47% week-3 cell means
 * nothing: good or bad depends entirely on what the other cohorts did.
 *
 * Weighted by cohort size, and only over cohorts whose week has actually
 * completed, so a partial week cannot drag the average down.
 */
export function cohortAverage(rows: CohortRow[], weeks = 6): (number | null)[] {
  const out: (number | null)[] = []
  for (let w = 0; w < weeks; w++) {
    let users = 0
    let retained = 0
    for (const row of rows) {
      const cell = row.weeks[w]
      if (!cell || cell.partial) continue
      users += row.size
      retained += (cell.pct / 100) * row.size
    }
    out.push(users === 0 ? null : (retained / users) * 100)
  }
  return out
}

/** Ranked country table. A ranked list, not a world map — the map is
 * decoration that reads worse at every size and hides the long tail. */
export function byCountry(p: Population): Slice[] {
  const counts = new Map<string, number>()
  for (const u of p.users) counts.set(u.country, (counts.get(u.country) ?? 0) + 1)
  return [...counts.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
}

const PLATFORM_LABEL: Record<string, string> = { ios: 'iOS', android: 'Android', web: 'Web' }
/** Declaration order is the colour order — see `Slice.colorIndex`. */
const PLATFORM_ORDER = Object.keys(PLATFORM_LABEL)

export function byPlatform(p: Population): Slice[] {
  const counts = new Map<string, number>()
  for (const u of p.users) counts.set(u.platform, (counts.get(u.platform) ?? 0) + 1)
  return [...counts.entries()]
    .map(([k, value]) => ({
      label: PLATFORM_LABEL[k] ?? k,
      value,
      colorIndex: PLATFORM_ORDER.indexOf(k),
    }))
    .sort((a, b) => b.value - a.value)
}

/** Labels copied from `app-web`'s `goalLabels`, so the console names a goal
 * the way the app that asked the question names it. */
const GOAL_LABEL: Record<Goal, string> = {
  lose: 'Lose weight',
  gain: 'Build muscle',
  maintain: 'Maintain',
  recomp: 'Body recomposition',
}

/**
 * What people said they were here for.
 *
 * Every goal is listed even at zero: this is a fixed four-option question,
 * not an open field, so an option nobody picked is a finding rather than an
 * absence — and a list that silently loses a row reads as if the app never
 * offered it.
 */
export function byGoal(p: Population): Slice[] {
  const counts = new Map<Goal, number>(
    (Object.keys(GOAL_LABEL) as Goal[]).map((g) => [g, 0]),
  )
  for (const u of p.users) counts.set(u.goal, (counts.get(u.goal) ?? 0) + 1)
  const order = Object.keys(GOAL_LABEL) as Goal[]
  return [...counts.entries()]
    .map(([k, value]) => ({ label: GOAL_LABEL[k], value, colorIndex: order.indexOf(k) }))
    .sort((a, b) => b.value - a.value)
}

/** Platform mix per signup cohort week — shows whether the channel mix is
 * shifting, which a single all-time split cannot. */
export function platformByCohort(p: Population): { cohort: string; slices: Slice[] }[] {
  const byWeek = new Map<string, Map<string, number>>()
  for (const u of p.users) {
    const k = weekKey(u.signupDate)
    const inner = byWeek.get(k) ?? new Map<string, number>()
    inner.set(u.platform, (inner.get(u.platform) ?? 0) + 1)
    byWeek.set(k, inner)
  }
  return [...byWeek.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .slice(0, 8)
    .reverse()
    .map(([cohort, inner]) => ({
      cohort,
      // Capped at the palette's four identity hues, not five: past that
      // there is no colour left to give, and `topWithOther` folding into a
      // labelled neutral is the intended answer.
      slices: topWithOther(
        [...inner.entries()].map(([k, value]) => ({
          label: PLATFORM_LABEL[k] ?? k,
          value,
          colorIndex: PLATFORM_ORDER.indexOf(k),
        })),
        CHART_PALETTE.length,
      ),
    }))
}

/**
 * Activation — whether a signup ever became a user.
 *
 * The console measured arrival (signups, DAU) and it measured what people do
 * once they are in (sessions, features), but nothing joined the two: 320
 * signups against 1,271 sessions, and no panel said how many of those
 * signups ever opened the app, let alone did the thing the product is for.
 *
 * The stages are strictly nested — each is a subset of the one above — so
 * this is a genuine funnel rather than five unrelated counts drawn as one.
 * A save is the activation event because it is the product's intent signal:
 * a hack you mean to order, a recipe you mean to cook. A view is browsing.
 *
 * **Only genuine drop-off belongs in the funnel.** An earlier draft added
 * "saved within 7 days" and "within 24 hours" as further stages, and the
 * chart duly labelled the last one "77.8% lost — biggest drop". Nobody was
 * lost there: those people did save, just later. A time bound on an event is
 * not a step after it, and rendering it as one invents a cliff. The timing
 * story is real and important, so it lives in `timeToFirstSave` and is shown
 * beside the funnel rather than inside it.
 */
export function activationFunnel(p: Population): FunnelStep[] {
  const openedIds = new Set(p.sessions.map((s) => s.userId))
  const savedIds = new Set(p.events.filter((e) => e.kind === 'save').map((e) => e.userId))

  /**
   * Each stage is the PREVIOUS stage's set, filtered — so nesting holds by
   * construction rather than by the counts happening to descend.
   *
   * That distinction caught a real error here. An earlier version had
   * "Came back another day" between opening and saving, and its counts fell
   * tidily (307 → 281 → 270), which looks exactly like a funnel. It was not
   * one: 15 of those 270 savers only ever had a single active day, so they
   * sat in the last stage without being in the one above it. Returning and
   * saving are parallel outcomes, not sequential steps, and a monotonic
   * count is not evidence of nesting.
   */
  const total = p.users.length
  let cohort = p.users.map((u) => u.id)
  const stages: { step: string; label: string; reached: number }[] = []
  for (const stage of [
    { step: 'signed_up', label: 'Signed up', keep: () => true },
    { step: 'opened', label: 'Opened the app', keep: (id: string) => openedIds.has(id) },
    { step: 'saved', label: 'Saved something', keep: (id: string) => savedIds.has(id) },
  ]) {
    cohort = cohort.filter(stage.keep)
    stages.push({ step: stage.step, label: stage.label, reached: cohort.length })
  }

  return stages.map((s, i) => {
    const prev = i === 0 ? null : stages[i - 1].reached
    return {
      ...s,
      reachedPct: total === 0 ? 0 : (s.reached / total) * 100,
      dropOffPct: prev === null || prev === 0 ? null : ((prev - s.reached) / prev) * 100,
    }
  })
}

/**
 * Median days from signup to the first save, and how many never get there.
 *
 * The funnel says how many activate; this says how long it takes, which is
 * the number you can actually move. Median rather than mean — the tail of
 * people who save two months in would drag a mean somewhere nobody lives.
 */
export function timeToFirstSave(p: Population): {
  medianDays: number
  neverSaved: number
  /** Share of ALL signups who saved inside each window — the latency story
   * the funnel deliberately does not tell, because a time bound is not a
   * stage and drawing it as one reads as a cliff people fell off. */
  withinDays: { days: number; pct: number }[]
} {
  const firstSaveBy = new Map<string, number>()
  for (const e of p.events) {
    if (e.kind !== 'save') continue
    const t = Date.parse(e.at)
    const prev = firstSaveBy.get(e.userId)
    if (prev === undefined || t < prev) firstSaveBy.set(e.userId, t)
  }
  const days: number[] = []
  let neverSaved = 0
  for (const u of p.users) {
    const f = firstSaveBy.get(u.id)
    if (f === undefined) {
      neverSaved++
      continue
    }
    days.push((f - Date.parse(`${u.signupDate}T00:00:00.000Z`)) / DAY_MS)
  }
  days.sort((a, b) => a - b)
  const total = p.users.length
  const withinDays = [1, 7, 30].map((d) => ({
    days: d,
    pct: total === 0 ? 0 : (days.filter((x) => x <= d).length / total) * 100,
  }))
  if (days.length === 0) return { medianDays: 0, neverSaved, withinDays }
  const mid = Math.floor(days.length / 2)
  return {
    medianDays: days.length % 2 === 0 ? (days[mid - 1] + days[mid]) / 2 : days[mid],
    neverSaved,
    withinDays,
  }
}

/**
 * Share of each onboarding cohort that ever saved something.
 *
 * Joins the two things the console measures separately — how far people get
 * through onboarding (Engagement's funnel) and whether they ever activate
 * (the activation funnel) — into the question neither answers alone: does
 * finishing the questionnaire actually predict using the product?
 *
 * Three buckets rather than the eight raw steps. The per-step counts run as
 * low as 13 users, where one person moves the rate by eight points, and
 * eight near-identical bars hide the shape that three make obvious.
 */
export function activationByOnboarding(p: Population): Slice[] {
  const savers = new Set(p.events.filter((e) => e.kind === 'save').map((e) => e.userId))
  const buckets: { label: string; match: (u: PopulationUser) => boolean }[] = [
    { label: 'Never started', match: (u) => u.onboardingStep === 'not_started' },
    {
      label: 'Started, dropped out',
      match: (u) => u.onboardingStep !== 'not_started' && u.onboardingStep !== 'completed',
    },
    { label: 'Completed onboarding', match: (u) => u.onboardingStep === 'completed' },
  ]
  return buckets.map(({ label, match }) => {
    const cohort = p.users.filter(match)
    const activated = cohort.filter((u) => savers.has(u.id)).length
    return {
      label,
      value: cohort.length === 0 ? 0 : (activated / cohort.length) * 100,
    }
  })
}
