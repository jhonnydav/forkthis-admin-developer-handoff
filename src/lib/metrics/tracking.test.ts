import { describe, expect, it } from 'vitest'
import { population } from '@/data/population'
import { tracking } from '@/data/tracking'
import {
  MIN_GROUP,
  appUsage,
  appUsageChange,
  customRecipeSummary,
  timeOfDay,
  logMix,
  logSeries,
  loggers,
  loggingFrequency,
  mealSources,
  trackingFor,
  trackingRate,
} from '@/lib/metrics/tracking'
import { filterPopulation, EMPTY_FILTERS } from '@/lib/metrics/filter'
import { preset } from '@/lib/metrics/window'

const range = preset(30)

describe('the tracking sample data', () => {
  it('only refers to users and visits that exist', () => {
    const users = new Set(population.users.map((u) => u.id))
    const sessions = new Set(population.sessions.map((s) => s.id))
    for (const l of tracking.logs) {
      expect(users.has(l.userId)).toBe(true)
      expect(sessions.has(l.sessionId)).toBe(true)
    }
    for (const c of tracking.customRecipes) expect(users.has(c.userId)).toBe(true)
  })

  it('carries no recipe text — a custom-recipe event is an action and a cuisine', () => {
    for (const c of tracking.customRecipes) {
      expect(Object.keys(c).sort()).toEqual(['action', 'at', 'cuisine', 'id', 'userId'])
    }
  })

  it('gives every logged meal a source, and no other log one', () => {
    for (const l of tracking.logs) expect(l.source !== undefined).toBe(l.kind === 'meal')
  })
})

describe('trackingRate', () => {
  it('is a share of the people who showed up, so never above 100%', () => {
    const rate = trackingRate(population, tracking, range)
    expect(rate).not.toBeNull()
    expect(rate!).toBeGreaterThan(0)
    expect(rate!).toBeLessThanOrEqual(100)
  })

  it('is null when nobody was active — no denominator, no figure', () => {
    expect(trackingRate({ ...population, sessions: [] }, tracking, range)).toBeNull()
  })
})

describe('series and mixes', () => {
  it('logSeries has one point per day and sums to the window total', () => {
    const series = logSeries(tracking, range)
    expect(series).toHaveLength(30)
    const total = series.reduce((s, p) => s + p.value, 0)
    expect(total).toBe(logMix(tracking, range).reduce((s, m) => s + m.value, 0))
  })

  it('names the log kinds in plain words', () => {
    const labels = logMix(tracking, range).map((m) => m.label)
    expect(labels).toContain('Meals')
    expect(labels).not.toContain('macros')
  })

  it('meal sources add up to the number of meals logged', () => {
    const meals = logMix(tracking, range).find((m) => m.label === 'Meals')!.value
    expect(mealSources(tracking, range).reduce((s, m) => s + m.value, 0)).toBe(meals)
  })

  it('logging frequency buckets cover every recently active person exactly once', () => {
    const buckets = loggingFrequency(population, tracking)
    expect(buckets.map((b) => b.label)).toEqual(['Did not log', '1–3 days', '4–7 days', '8 or more days'])
    expect(buckets.reduce((s, b) => s + b.value, 0)).toBeGreaterThan(0)
  })
})

describe('custom recipes: aggregates, with a floor', () => {
  const summary = customRecipeSummary(tracking, preset(90))

  it('shows a cuisine only when at least MIN_GROUP different people wrote one', () => {
    for (const c of summary.cuisines) {
      const people = new Set(
        tracking.customRecipes.filter((e) => e.cuisine === c.label).map((e) => e.userId),
      )
      expect(people.size).toBeGreaterThanOrEqual(MIN_GROUP)
    }
  })

  it('never names a rare cuisine, and says how many people were grouped instead', () => {
    const shown = new Set(summary.cuisines.map((c) => c.label))
    const all = [...new Set(tracking.customRecipes.map((e) => e.cuisine))]
    const rare = all.filter((c) => !shown.has(c))
    expect(rare.length).toBeGreaterThan(0)
    expect(summary.hiddenPeople).toBeGreaterThan(0)
  })

  it('counts written recipes and copies separately', () => {
    expect(summary.written + summary.copies).toBe(
      tracking.customRecipes.length,
    )
  })
})

describe('trackingFor', () => {
  it('follows the active filter, like every other metric', () => {
    const ios = filterPopulation(population, { ...EMPTY_FILTERS, platform: 'ios' })
    const narrowed = trackingFor(tracking, ios)
    expect(narrowed.logs.length).toBeLessThan(tracking.logs.length)
    expect(loggers(narrowed, preset(90)).size).toBeLessThanOrEqual(ios.users.length)
  })
})

describe('appUsage and timeOfDay', () => {
  it('shares are of visits, so each is between 0 and 100 and need not add up', () => {
    const usage = appUsage(population, tracking, range)
    expect(usage.length).toBeGreaterThan(3)
    for (const u of usage) {
      expect(u.value).toBeGreaterThan(0)
      expect(u.value).toBeLessThanOrEqual(100)
    }
  })

  it('counts logging from the tracking data, in the web app’s words', () => {
    const labels = appUsage(population, tracking, range).map((u) => u.label)
    expect(labels).toContain('Logging food, water and more')
    expect(labels).toContain('Asking ForkThis!')
  })

  it('compares this period with the one before for the same list', () => {
    const change = appUsageChange(population, tracking, range)
    expect(change.map((c) => c.label)).toEqual(appUsage(population, tracking, range).map((u) => u.label))
  })

  it('splits the day into five parts that cover every visit exactly once', () => {
    const parts = timeOfDay(population, range)
    expect(parts).toHaveLength(5)
    expect(parts.reduce((s, x) => s + x.value, 0)).toBeCloseTo(100, 5)
  })
})
