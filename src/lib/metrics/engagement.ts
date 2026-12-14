import type { Population } from '@/models/population'
import {
  dayRange,
  dayStart,
  isoDay,
  withinDays,
  withinWindow,
  type Range,
  type Slice,
  type TimePoint,
} from '@/lib/metrics/window'

/** §7.3 — Engagement & Behavior (A-12). */

export function sessionCount(p: Population, range: Range, back = 0): number {
  return p.sessions.filter((s) => withinWindow(s.startedAt, range, back)).length
}

/** `back: 1` returns the previous window of the same length, re-dated onto
 * the current window so both series share one x-axis. */
export function sessionSeries(p: Population, range: Range, back = 0): TimePoint[] {
  const counts = new Map<string, number>()
  for (const s of p.sessions) {
    const day = isoDay(dayStart(s.startedAt))
    counts.set(day, (counts.get(day) ?? 0) + 1)
  }
  const current = dayRange(range)
  return dayRange(range, back).map((date, i) => ({
    date: current[i],
    value: counts.get(date) ?? 0,
  }))
}

/**
 * Median, not mean, session duration. Session length is heavily right-skewed
 * — a handful of tabs left open for half an hour drag a mean well above
 * anything a real user experiences.
 */
export function medianSessionSeconds(p: Population, range: Range, back = 0): number {
  const durations = p.sessions
    .filter((s) => withinWindow(s.startedAt, range, back))
    .map((s) => s.durationSeconds)
    .sort((a, b) => a - b)
  if (durations.length === 0) return 0
  const mid = Math.floor(durations.length / 2)
  return durations.length % 2 === 0 ? (durations[mid - 1] + durations[mid]) / 2 : durations[mid]
}

export function sessionsPerUser(p: Population, range: Range, back = 0): number {
  const inWindow = p.sessions.filter((s) => withinWindow(s.startedAt, range, back))
  const users = new Set(inWindow.map((s) => s.userId))
  if (users.size === 0) return 0
  return inWindow.length / users.size
}

/**
 * Feature usage as a share of sessions that touched each area.
 *
 * Shares are of *sessions*, and a session can touch several features, so
 * these deliberately do not sum to 100%. Presenting them as a pie would
 * imply a partition that does not exist — this is a ranked bar list.
 */
const FEATURE_BY_EVENT: Record<string, string> = {
  view: 'Eat Out / Cook',
  save: 'Saved items',
  search: 'Search',
  assistant_turn: 'Assistant',
  publish: 'Track',
}

export function featureUsage(p: Population, range: Range): Slice[] {
  const sessionsInWindow = new Set(
    p.sessions.filter((s) => withinDays(s.startedAt, range)).map((s) => s.id),
  )
  if (sessionsInWindow.size === 0) return []
  const touched = new Map<string, Set<string>>()
  for (const e of p.events) {
    if (!sessionsInWindow.has(e.sessionId)) continue
    const feature = FEATURE_BY_EVENT[e.kind]
    if (!feature) continue
    const set = touched.get(feature) ?? new Set<string>()
    set.add(e.sessionId)
    touched.set(feature, set)
  }
  return [...touched.entries()]
    .map(([label, sessions]) => ({ label, value: (sessions.size / sessionsInWindow.size) * 100 }))
    .sort((a, b) => b.value - a.value)
}

export type HeatCell = { day: number; hour: number; value: number }

/**
 * Sessions by weekday and hour — when the product is actually used.
 *
 * A question the console could not answer at all: every other view is a
 * daily total, which hides that a nutrition app is opened around meals. The
 * shape is two-dimensional and cyclical, so it wants a grid, not a line —
 * a 168-point time series would be unreadable and would lose the weekly
 * repetition that is the whole point.
 */
export function activityHeatmap(p: Population, range: Range): HeatCell[] {
  const grid = new Map<string, number>()
  for (const s of p.sessions) {
    if (!withinDays(s.startedAt, range)) continue
    const d = new Date(s.startedAt)
    // Monday-first, to match how a week is read.
    const day = (d.getUTCDay() + 6) % 7
    const key = `${day}:${d.getUTCHours()}`
    grid.set(key, (grid.get(key) ?? 0) + 1)
  }
  const out: HeatCell[] = []
  for (let day = 0; day < 7; day++) {
    for (let hour = 0; hour < 24; hour++) {
      out.push({ day, hour, value: grid.get(`${day}:${hour}`) ?? 0 })
    }
  }
  return out
}

export type FeatureShift = { label: string; from: number; to: number }

/**
 * Feature usage now versus the previous period of the same length.
 *
 * Two ranked bar lists side by side would make the reader diff two
 * orderings in their head; a slope between the two points says "this rose,
 * that fell" directly, which is the only question anyone asks of a
 * period-over-period comparison.
 */
export function featureUsageShift(p: Population, range: Range): FeatureShift[] {
  const now = new Map(featureUsage(p, range).map((f) => [f.label, f.value]))
  const before = new Map(featureUsageIn(p, range, 1).map((f) => [f.label, f.value]))
  return [...new Set([...now.keys(), ...before.keys()])]
    .map((label) => ({ label, from: before.get(label) ?? 0, to: now.get(label) ?? 0 }))
    .sort((a, b) => b.to - a.to)
}

/** `featureUsage` over an earlier window — the baseline for the slope. */
export function featureUsageIn(p: Population, range: Range, back: number): Slice[] {
  const sessionsInWindow = new Set(
    p.sessions.filter((s) => withinWindow(s.startedAt, range, back)).map((s) => s.id),
  )
  if (sessionsInWindow.size === 0) return []
  const touched = new Map<string, Set<string>>()
  for (const e of p.events) {
    if (!sessionsInWindow.has(e.sessionId)) continue
    const feature = FEATURE_BY_EVENT[e.kind]
    if (!feature) continue
    const set = touched.get(feature) ?? new Set<string>()
    set.add(e.sessionId)
    touched.set(feature, set)
  }
  return [...touched.entries()]
    .map(([label, sessions]) => ({ label, value: (sessions.size / sessionsInWindow.size) * 100 }))
    .sort((a, b) => b.value - a.value)
}

export type FunnelStep = {
  step: string
  label: string
  reached: number
  /** Share of all users who reached at least this step. */
  reachedPct: number
  /** Share of the previous step's users lost here — null for the first step. */
  dropOffPct: number | null
}

const STEP_ORDER = [
  'not_started',
  'step_1',
  'step_2',
  'step_3',
  'step_4',
  'step_5',
  'step_6',
  'completed',
] as const

const STEP_LABEL: Record<string, string> = {
  not_started: 'Landed',
  step_1: 'Goal',
  step_2: 'Body basics',
  step_3: 'Activity',
  step_4: 'Diet',
  step_5: 'Allergies',
  step_6: 'Conditions',
  completed: 'Completed',
}

/**
 * Onboarding funnel. A user recorded at `step_4` necessarily passed
 * steps 1–3, so each step counts everyone at or beyond it — counting only
 * users *stuck* at a step would draw a funnel that widens, which is
 * incoherent.
 */
export function onboardingFunnel(p: Population): FunnelStep[] {
  const total = p.users.length
  const indexOf = (s: string) => STEP_ORDER.indexOf(s as (typeof STEP_ORDER)[number])
  const out: FunnelStep[] = []
  STEP_ORDER.forEach((step, i) => {
    const reached = p.users.filter((u) => indexOf(u.onboardingStep) >= i).length
    const prev = out[out.length - 1]
    out.push({
      step,
      label: STEP_LABEL[step],
      reached,
      reachedPct: total === 0 ? 0 : (reached / total) * 100,
      dropOffPct: prev && prev.reached > 0 ? ((prev.reached - reached) / prev.reached) * 100 : null,
    })
  })
  return out
}

export const onboardingCompletionPct = (p: Population): number =>
  p.users.length === 0
    ? 0
    : (p.users.filter((u) => u.onboardingStep === 'completed').length / p.users.length) * 100

const ENTRY_LABEL: Record<string, string> = {
  organic: 'Organic',
  tiktok: 'TikTok',
  instagram: 'Instagram',
  search: 'Search',
  direct: 'Direct',
}

/** Where sessions begin — this is where the TikTok/IG link traffic shows up. */
export function entryPoints(p: Population, range: Range): Slice[] {
  const counts = new Map<string, number>()
  for (const s of p.sessions) {
    if (!withinDays(s.startedAt, range)) continue
    counts.set(s.entryPoint, (counts.get(s.entryPoint) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([k, value]) => ({ label: ENTRY_LABEL[k] ?? k, value }))
    .sort((a, b) => b.value - a.value)
}
