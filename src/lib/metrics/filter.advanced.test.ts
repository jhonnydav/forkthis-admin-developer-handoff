import { describe, expect, it } from 'vitest'
import { population } from '@/data/population'
import { EMPTY_FILTERS, filterPopulation, usageLevelOf } from '@/lib/metrics/filter'
import { newSignups } from '@/lib/metrics/users'
import { isoDay, preset, windowStart } from '@/lib/metrics/window'

describe('advanced audience filters', () => {
  it('goal narrows users to one goal', () => {
    const p = filterPopulation(population, { ...EMPTY_FILTERS, goal: 'lose' })
    expect(p.users.length).toBeGreaterThan(0)
    expect(p.users.every((u) => u.goal === 'lose')).toBe(true)
  })

  it('new and returning are the people who joined inside, and before, the window', () => {
    const range = preset(30)
    const base = { ...EMPTY_FILTERS, range }
    const fresh = filterPopulation(population, { ...base, cohort: 'new' }).users.length
    const old = filterPopulation(population, { ...base, cohort: 'existing' }).users.length
    expect(fresh).toBe(newSignups(population, range))
    const before = population.users.filter((u) => u.signupDate < isoDay(windowStart(range))).length
    expect(old).toBe(before)
  })

  it('usage bands partition people by visits in the range', () => {
    const range = preset(30)
    const base = { ...EMPTY_FILTERS, range }
    const counts = (['heavy', 'regular', 'light', 'none'] as const).map(
      (usage) => filterPopulation(population, { ...base, usage }).users.length,
    )
    expect(counts.reduce((a, b) => a + b, 0)).toBe(population.users.length)
    expect(counts.every((n) => n > 0)).toBe(true)
  })

  it('bands: 0 none, 1 light, 2–4 regular, 5+ heavy', () => {
    expect([0, 1, 2, 4, 5, 20].map(usageLevelOf)).toEqual([
      'none', 'light', 'regular', 'regular', 'heavy', 'heavy',
    ])
  })
})
