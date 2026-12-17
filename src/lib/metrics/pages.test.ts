import { describe, expect, it } from 'vitest'
import { population } from '@/data/population'
import { tracking } from '@/data/tracking'
import { pageViews } from '@/data/pages'
import { APP_PAGES } from '@/models/pages'
import { EMPTY_FILTERS, filterPopulation } from '@/lib/metrics/filter'
import { areaAudience, areaSeries, pageSummary, pageViewsFor, reachBy, reachOf, staysIn, timeSlices, viewToLog, type Stay } from '@/lib/metrics/pages'
import { trackingFor } from '@/lib/metrics/tracking'
import { preset } from '@/lib/metrics/window'

const range = preset(90)
const stays = staysIn(population, pageViews, range)

describe('the page-visit sample data', () => {
  it('refers only to visits that exist and known pages', () => {
    const sessions = new Set(population.sessions.map((s) => s.id))
    for (const [sessionId, page, seconds] of pageViews.visits) {
      expect(sessions.has(sessionId)).toBe(true)
      expect(APP_PAGES).toContain(page)
      expect(seconds).toBeGreaterThan(0)
    }
  })

  it('splits every visit so the seconds add up to its recorded duration', () => {
    const bySession = new Map<string, number>()
    for (const [sessionId, , seconds] of pageViews.visits) bySession.set(sessionId, (bySession.get(sessionId) ?? 0) + seconds)
    for (const s of population.sessions) expect(bySession.get(s.id)).toBe(s.durationSeconds)
  })
})

describe('page metrics', () => {
  it('ranks pages and shares of time that total 100%', () => {
    const rows = pageSummary(stays)
    expect(rows.map((r) => r.stays)).toEqual([...rows.map((r) => r.stays)].sort((a, b) => b - a))
    expect(rows.reduce((sum, r) => sum + r.timeShare, 0)).toBeCloseTo(100, 5)
    expect(timeSlices(stays).reduce((sum, s) => sum + s.value, 0)).toBe(stays.reduce((sum, s) => sum + s.seconds, 0))
  })

  it('counts distinct people across repeat visits without treating overlapping pages as a pie', () => {
    const view = (userId: string, sessionId: string, page: Stay['page']): Stay =>
      ({ userId, sessionId, page, at: '2026-09-01T10:00:00Z', seconds: 9 })
    const visits = [
      view('a', 'a1', 'hackthis'), view('a', 'a1', 'hackthis'), view('a', 'a2', 'hackthis'),
      view('b', 'b1', 'hackthis'), view('a', 'a2', 'cookthis'), view('c', 'c1', 'home'),
    ]
    const rows = pageSummary(visits)
    expect(rows.find(row => row.page === 'hackthis')).toMatchObject({ stays: 4, people: 2 })
    expect(rows.find(row => row.page === 'cookthis')).toMatchObject({ stays: 1, people: 1 })
    expect(rows.find(row => row.page === 'saved')).toMatchObject({ stays: 0, people: 0 })
    expect(reachOf(visits).active.size).toBe(3)
    expect(rows.reduce((sum, row) => sum + row.people, 0)).toBe(4)
  })

  it('splits active people into only-hack, only-cook, both and neither without losing anyone', () => {
    const reach = reachOf(stays)
    expect(areaAudience(reach).reduce((sum, s) => sum + s.value, 0)).toBe(reach.active.size)
    expect(reach.active.size).toBeGreaterThan(0)
  })

  it('reports reach by goal and platform, hiding groups too small to read', () => {
    const reach = reachOf(stays)
    for (const by of ['goal', 'platform'] as const) {
      for (const row of reachBy(population, reach, by)) {
        expect(row.people).toBeGreaterThanOrEqual(5)
        expect(row.hackPct).toBeLessThanOrEqual(100)
        expect(row.cookPct).toBeLessThanOrEqual(100)
      }
    }
  })

  it('counts viewers who then logged that kind of meal, never more than viewed', () => {
    const rows = viewToLog(reachOf(stays), tracking, population, range)
    expect(rows).toHaveLength(2)
    for (const row of rows) expect(row.loggers).toBeLessThanOrEqual(row.viewers)
  })

  it('draws one point per day for each area', () => {
    const series = areaSeries(stays, preset(30))
    expect(series.hack).toHaveLength(30)
    expect(series.cook).toHaveLength(30)
  })

  it('follows an audience filter', () => {
    const ios = filterPopulation(population, { ...EMPTY_FILTERS, platform: 'ios' })
    const narrowed = staysIn(ios, pageViewsFor(pageViews, ios), range)
    expect(narrowed.length).toBeLessThan(stays.length)
    expect(narrowed.length).toBeGreaterThan(0)
    expect(trackingFor(tracking, ios).logs.length).toBeLessThanOrEqual(tracking.logs.length)
  })
})
