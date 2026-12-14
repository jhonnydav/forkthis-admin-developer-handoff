import type { Population } from '@/models/population'
import type { Tracking } from '@/models/tracking'
import { APP_PAGES, PAGE_LABEL, type AppPage, type PageViews } from '@/models/pages'
import { MIN_GROUP } from '@/lib/metrics/tracking'
import { dayRange, dayStart, isoDay, withinWindow, type Range, type Slice, type TimePoint } from '@/lib/metrics/window'
import { valueLabel } from '@/lib/metrics/filter'

/**
 * Page use — which parts of the app people visit, and where their time goes.
 *
 * Pure functions over the sample page-visit dataset (`models/pages.ts`), read
 * through the same filtered population as every other page, so an audience cut
 * applied anywhere narrows these too. A "stay" is one stretch on one page
 * inside a visit; a visit has several.
 */

/** A stay joined to the person and time of the visit it belongs to. */
export type Stay = { userId: string; sessionId: string; at: string; page: AppPage; seconds: number }

/** Stays inside the window, for the people the filtered population contains. */
export function staysIn(p: Population, v: PageViews, range: Range, back = 0): Stay[] {
  const visits = new Map<string, { userId: string; at: string }>()
  for (const s of p.sessions) if (withinWindow(s.startedAt, range, back)) visits.set(s.id, { userId: s.userId, at: s.startedAt })
  const stays: Stay[] = []
  for (const [sessionId, page, seconds] of v.visits) {
    const visit = visits.get(sessionId)
    if (visit) stays.push({ userId: visit.userId, sessionId, at: visit.at, page, seconds })
  }
  return stays
}

const median = (values: number[]): number => {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

export type PageRow = {
  page: AppPage
  label: string
  stays: number
  people: number
  /** Seconds, the median of one stay — not the mean, which a few idle tabs inflate. */
  medianSeconds: number
  totalSeconds: number
  /** Share of all time spent in the app, 0–100. */
  timeShare: number
}

/** One row per page, most-visited first. */
export function pageSummary(stays: Stay[]): PageRow[] {
  const total = stays.reduce((sum, s) => sum + s.seconds, 0)
  return APP_PAGES.map((page) => {
    const own = stays.filter((s) => s.page === page)
    const totalSeconds = own.reduce((sum, s) => sum + s.seconds, 0)
    return {
      page,
      label: PAGE_LABEL[page],
      stays: own.length,
      people: new Set(own.map((s) => s.userId)).size,
      medianSeconds: median(own.map((s) => s.seconds)),
      totalSeconds,
      timeShare: total === 0 ? 0 : (totalSeconds / total) * 100,
    }
  }).sort((a, b) => b.stays - a.stays)
}

/** Seconds spent per page as slices, for a donut of where the time goes. */
export function timeSlices(stays: Stay[]): Slice[] {
  return pageSummary(stays)
    .filter((row) => row.totalSeconds > 0)
    .sort((a, b) => b.totalSeconds - a.totalSeconds)
    .map((row, i) => ({ label: row.label, value: row.totalSeconds, colorIndex: i }))
}

export type Reach = { hack: Set<string>; cook: Set<string>; active: Set<string> }

/** Who opened HackThis, who opened CookThis, and everyone who visited at all. */
export function reachOf(stays: Stay[]): Reach {
  const hack = new Set<string>()
  const cook = new Set<string>()
  const active = new Set<string>()
  for (const s of stays) {
    active.add(s.userId)
    if (s.page === 'hackthis') hack.add(s.userId)
    if (s.page === 'cookthis') cook.add(s.userId)
  }
  return { hack, cook, active }
}

/** Active people split by which of the two main pages they used. */
export function areaAudience(reach: Reach): Slice[] {
  let hackOnly = 0
  let cookOnly = 0
  let both = 0
  let neither = 0
  for (const id of reach.active) {
    const h = reach.hack.has(id)
    const c = reach.cook.has(id)
    if (h && c) both++
    else if (h) hackOnly++
    else if (c) cookOnly++
    else neither++
  }
  return [
    { label: 'Only HackThis', value: hackOnly, colorIndex: 0 },
    { label: 'Only CookThis', value: cookOnly, colorIndex: 1 },
    { label: 'Both', value: both, colorIndex: 2 },
    { label: 'Neither', value: neither, colorIndex: 3 },
  ].filter((s) => s.value > 0)
}

export type ReachRow = { label: string; people: number; hackPct: number; cookPct: number }

/**
 * For each group, the share of its active people who used HackThis and the
 * share who used CookThis. Groups smaller than `MIN_GROUP` are left out: a
 * percentage of four people is noise that reads like a finding.
 */
export function reachBy(p: Population, reach: Reach, by: 'goal' | 'platform'): ReachRow[] {
  const groups = new Map<string, string[]>()
  for (const u of p.users) {
    if (!reach.active.has(u.id)) continue
    const key = valueLabel(by, u[by])
    groups.set(key, [...(groups.get(key) ?? []), u.id])
  }
  return [...groups.entries()]
    .filter(([, ids]) => ids.length >= MIN_GROUP)
    .map(([label, ids]) => ({
      label,
      people: ids.length,
      hackPct: (ids.filter((id) => reach.hack.has(id)).length / ids.length) * 100,
      cookPct: (ids.filter((id) => reach.cook.has(id)).length / ids.length) * 100,
    }))
    .sort((a, b) => b.people - a.people)
}

export type ConversionRow = { label: string; viewers: number; loggers: number; pct: number | null }

/**
 * Of the people who opened a page, how many then logged a meal from that kind
 * of food in the same window. This is the "which one is being logged" answer:
 * viewing alone says people are curious, logging says they are acting.
 */
export function viewToLog(reach: Reach, t: Tracking, p: Population, range: Range): ConversionRow[] {
  const ids = new Set(p.users.map((u) => u.id))
  const hackLoggers = new Set<string>()
  const recipeLoggers = new Set<string>()
  for (const l of t.logs) {
    if (l.kind !== 'meal' || !ids.has(l.userId) || !withinWindow(l.at, range, 0)) continue
    if (l.source === 'hack') hackLoggers.add(l.userId)
    if (l.source === 'recipe') recipeLoggers.add(l.userId)
  }
  const row = (label: string, viewers: Set<string>, loggedSet: Set<string>): ConversionRow => {
    const loggers = [...viewers].filter((id) => loggedSet.has(id)).length
    return { label, viewers: viewers.size, loggers, pct: viewers.size < MIN_GROUP ? null : (loggers / viewers.size) * 100 }
  }
  return [
    row('Opened HackThis, logged a fast hack', reach.hack, hackLoggers),
    row('Opened CookThis, logged a recipe', reach.cook, recipeLoggers),
  ]
}

/** Stays per day on each of the two main pages. */
export function areaSeries(stays: Stay[], range: Range): { hack: TimePoint[]; cook: TimePoint[] } {
  const hack = new Map<string, number>()
  const cook = new Map<string, number>()
  for (const s of stays) {
    const day = isoDay(dayStart(s.at))
    if (s.page === 'hackthis') hack.set(day, (hack.get(day) ?? 0) + 1)
    if (s.page === 'cookthis') cook.set(day, (cook.get(day) ?? 0) + 1)
  }
  const days = dayRange(range)
  return {
    hack: days.map((date) => ({ date, value: hack.get(date) ?? 0 })),
    cook: days.map((date) => ({ date, value: cook.get(date) ?? 0 })),
  }
}

/** Narrow the dataset to the visits a filtered population still contains. */
export function pageViewsFor(v: PageViews, p: Population): PageViews {
  const ids = new Set(p.sessions.map((s) => s.id))
  return { ...v, visits: v.visits.filter(([sessionId]) => ids.has(sessionId)) }
}
