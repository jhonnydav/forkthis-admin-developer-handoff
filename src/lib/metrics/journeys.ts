import type { Population } from '@/models/population'
import { APP_PAGES, PAGE_LABEL, type AppPage } from '@/models/pages'
import type { FunnelStep } from '@/lib/metrics/engagement'
import type { Stay } from '@/lib/metrics/pages'
import { firstVisits, utmLabel, utmOf } from '@/lib/metrics/acquisition'
import { withinWindow, type Range, type Slice } from '@/lib/metrics/window'

/**
 * Journeys — what a visit looks like from the first screen to the last.
 *
 * A visit is the ordered list of pages someone moved through. From that we can
 * say where visits start, where they end (the drop-off), how deep they go, and
 * which routes are most common. Pure functions over the page-visit data, read
 * through the same filtered population as every other page.
 */

export type Journey = {
  sessionId: string
  userId: string
  at: string
  /** Pages in order, one per stay. */
  pages: AppPage[]
  /** Seconds spent on each stay, in the same order as `pages`. */
  spent: number[]
  seconds: number
}

/** Group stays into visits. The page-visit data lists a visit's stays in order. */
export function journeysOf(stays: Stay[]): Journey[] {
  const bySession = new Map<string, Journey>()
  for (const stay of stays) {
    const journey = bySession.get(stay.sessionId) ?? { sessionId: stay.sessionId, userId: stay.userId, at: stay.at, pages: [], spent: [], seconds: 0 }
    journey.pages.push(stay.page)
    journey.spent.push(stay.seconds)
    journey.seconds += stay.seconds
    bySession.set(stay.sessionId, journey)
  }
  return [...bySession.values()]
}

/** Consecutive repeats of one page are one stretch of the route. */
const route = (pages: AppPage[]): AppPage[] => pages.filter((page, i) => i === 0 || page !== pages[i - 1])

export type PageFlowRow = {
  page: AppPage
  label: string
  /** Visits that opened this page at least once. */
  visits: number
  people: number
  /** Share of all visits that opened it. */
  reachPct: number
  /** Visits that began here, as a share of all visits. */
  entryPct: number
  /** Of the visits that opened it, the share that ended on it. High means people leave from here. */
  exitPct: number
  /** Average seconds on the page, per visit that opened it. */
  avgSeconds: number
}

export function pageFlow(js: Journey[]): PageFlowRow[] {
  const total = js.length
  return APP_PAGES.map((page): PageFlowRow => {
    const containing = js.filter((j) => j.pages.includes(page))
    const people = new Set(containing.map((j) => j.userId)).size
    const entries = js.filter((j) => j.pages[0] === page).length
    const exits = containing.filter((j) => j.pages[j.pages.length - 1] === page).length
    return {
      page, label: PAGE_LABEL[page], visits: containing.length, people,
      reachPct: total === 0 ? 0 : (containing.length / total) * 100,
      entryPct: total === 0 ? 0 : (entries / total) * 100,
      exitPct: containing.length === 0 ? 0 : (exits / containing.length) * 100,
      avgSeconds: containing.length === 0 ? 0 : containing.reduce((sum, j) => sum + j.pages.reduce((t, pg, i) => (pg === page ? t + j.spent[i] : t), 0), 0) / containing.length,
    }
  }).sort((a, b) => b.visits - a.visits)
}

/** Share of visits that never left the first page. Null with no visits. */
export function bounceRate(js: Journey[]): number | null {
  return js.length === 0 ? null : (js.filter((j) => route(j.pages).length === 1).length / js.length) * 100
}

/** How many screens a visit covers: 1, 2, 3, 4, 5 or more. */
export function depthSlices(js: Journey[]): Slice[] {
  const buckets = [1, 2, 3, 4, 5].map((n) => ({ label: n === 5 ? '5 or more screens' : n === 1 ? '1 screen' : `${n} screens`, value: js.filter((j) => (n === 5 ? j.pages.length >= 5 : j.pages.length === n)).length }))
  return buckets
}

/** How long a visit lasts. */
export function lengthSlices(js: Journey[]): Slice[] {
  const bands: [string, (s: number) => boolean][] = [
    ['Under a minute', (s) => s < 60], ['1 to 3 minutes', (s) => s >= 60 && s < 180],
    ['3 to 10 minutes', (s) => s >= 180 && s < 600], ['Over 10 minutes', (s) => s >= 600],
  ]
  return bands.map(([label, test]) => ({ label, value: js.filter((j) => test(j.seconds)).length }))
}

export type PathRow = { pages: AppPage[]; label: string; visits: number; pct: number; avgSeconds: number }

/** The most common first steps of a visit. Shorter visits are kept as they are. */
export function topPaths(js: Journey[], steps = 3, limit = 6): PathRow[] {
  const groups = new Map<string, { pages: AppPage[]; visits: number; seconds: number }>()
  for (const j of js) {
    const pages = route(j.pages).slice(0, steps)
    const key = pages.join('>')
    const group = groups.get(key) ?? { pages, visits: 0, seconds: 0 }
    group.visits++
    group.seconds += j.seconds
    groups.set(key, group)
  }
  return [...groups.values()]
    .sort((a, b) => b.visits - a.visits)
    .slice(0, limit)
    .map((g) => ({ pages: g.pages, label: g.pages.map((page) => PAGE_LABEL[page].split(' (')[0]).join(' → '), visits: g.visits, pct: js.length === 0 ? 0 : (g.visits / js.length) * 100, avgSeconds: g.seconds / g.visits }))
}

/**
 * From opening the app to saving a dish, one visit at a time. Each stage keeps
 * only the visits that made it through the one before, so the columns can only
 * shrink.
 */
export function visitFunnel(p: Population, js: Journey[]): FunnelStep[] {
  const seen = new Set<string>()
  const saved = new Set<string>()
  for (const e of p.events) {
    if (!e.contentId || !/^(content_recipe_|content_hack_)/.test(e.contentId)) continue
    if (e.kind === 'view') seen.add(e.sessionId)
    if (e.kind === 'save') saved.add(e.sessionId)
  }
  let cohort = js
  const stages: { step: string; label: string; reached: number }[] = []
  for (const stage of [
    { step: 'visit', label: 'Opened the app', keep: () => true },
    { step: 'browse', label: 'Browsed hacks or recipes', keep: (j: Journey) => j.pages.includes('hackthis') || j.pages.includes('cookthis') },
    { step: 'view', label: 'Opened a dish', keep: (j: Journey) => seen.has(j.sessionId) },
    { step: 'save', label: 'Saved a dish', keep: (j: Journey) => saved.has(j.sessionId) },
  ]) {
    cohort = cohort.filter(stage.keep)
    stages.push({ step: stage.step, label: stage.label, reached: cohort.length })
  }
  const total = stages[0].reached
  return stages.map((s, i) => {
    const prev = i === 0 ? null : stages[i - 1].reached
    return { ...s, reachedPct: total === 0 ? 0 : (s.reached / total) * 100, dropOffPct: prev === null || prev === 0 ? null : ((prev - s.reached) / prev) * 100 }
  })
}

export type PersonRow = {
  id: string
  platform: string
  country: string
  source: string
  visits: number
  seconds: number
  /** The page they spend the most time on. */
  favourite: AppPage | null
  lastSeen: string
}

/** The people with the most visits in the window, and what each one does. */
export function mostActivePeople(p: Population, stays: Stay[], range: Range, limit = 8): PersonRow[] {
  const users = new Map(p.users.map((u) => [u.id, u]))
  const first = firstVisits(p)
  const visits = new Map<string, { count: number; seconds: number; last: string; byPage: Map<AppPage, number> }>()
  for (const s of p.sessions) {
    if (!withinWindow(s.startedAt, range, 0)) continue
    const row = visits.get(s.userId) ?? { count: 0, seconds: 0, last: '', byPage: new Map() }
    row.count++
    row.seconds += s.durationSeconds
    if (s.startedAt > row.last) row.last = s.startedAt
    visits.set(s.userId, row)
  }
  for (const stay of stays) {
    const row = visits.get(stay.userId)
    if (row) row.byPage.set(stay.page, (row.byPage.get(stay.page) ?? 0) + stay.seconds)
  }
  return [...visits.entries()]
    .filter(([id]) => users.has(id))
    .sort((a, b) => b[1].count - a[1].count || b[1].seconds - a[1].seconds || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([id, row]) => {
      const user = users.get(id)!
      const entry = first.get(id)
      const top = [...row.byPage.entries()].sort((a, b) => b[1] - a[1])[0]
      return { id, platform: user.platform, country: user.country, source: entry ? utmLabel('source', utmOf(id, entry.entryPoint).source) : '—', visits: row.count, seconds: row.seconds, favourite: top ? top[0] : null, lastSeen: row.last }
    })
}
