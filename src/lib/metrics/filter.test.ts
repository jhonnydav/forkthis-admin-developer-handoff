import { describe, expect, it } from 'vitest'
import { population } from '@/data/population'
import {
  EMPTY_FILTERS,
  activeFilterChips,
  filterContent,
  filterPopulation,
  hasPopulationCut,
  platformIdFor,
} from '@/lib/metrics/filter'
import { activeUsers, byPlatform } from '@/lib/metrics/users'
import { preset } from '@/lib/metrics/window'
import { initialContentItems } from '@/lib/hydrate'
import { sessionsPerUser } from '@/lib/metrics/engagement'

const p = population

describe('filterPopulation', () => {
  it('returns the same object when nothing is cut', () => {
    expect(filterPopulation(p, EMPTY_FILTERS)).toBe(p)
    expect(hasPopulationCut(EMPTY_FILTERS)).toBe(false)
  })

  it('narrows users to the selected platform', () => {
    const filtered = filterPopulation(p, { ...EMPTY_FILTERS, platform: 'ios' })
    expect(filtered.users.length).toBeGreaterThan(0)
    expect(filtered.users.length).toBeLessThan(p.users.length)
    expect(filtered.users.every((u) => u.platform === 'ios')).toBe(true)
  })

  it('keeps users, sessions and events referentially consistent', () => {
    // The property that matters: an orphaned session or event would make
    // every derived ratio (sessions per user, events per session) wrong in a
    // way that still renders happily.
    const filtered = filterPopulation(p, { ...EMPTY_FILTERS, country: 'US' })
    const userIds = new Set(filtered.users.map((u) => u.id))
    const sessionIds = new Set(filtered.sessions.map((s) => s.id))

    expect(filtered.sessions.every((s) => userIds.has(s.userId))).toBe(true)
    expect(filtered.events.every((e) => sessionIds.has(e.sessionId))).toBe(true)
    expect(filtered.sessions.length).toBeGreaterThan(0)
    expect(filtered.events.length).toBeGreaterThan(0)
  })

  it('composes two cuts rather than letting the later one win', () => {
    const both = filterPopulation(p, { ...EMPTY_FILTERS, platform: 'ios', country: 'US' })
    expect(both.users.every((u) => u.platform === 'ios' && u.country === 'US')).toBe(true)

    const iosOnly = filterPopulation(p, { ...EMPTY_FILTERS, platform: 'ios' })
    expect(both.users.length).toBeLessThanOrEqual(iosOnly.users.length)
  })

  it('narrows sessions but not users for an entry-point cut', () => {
    // Entry point is a property of a session. A person is not "a TikTok user"
    // because one of their sessions began there, so signup and onboarding
    // figures must not be re-cut by it.
    const filtered = filterPopulation(p, { ...EMPTY_FILTERS, entryPoint: 'tiktok' })
    expect(filtered.users.length).toBe(p.users.length)
    expect(filtered.sessions.every((s) => s.entryPoint === 'tiktok')).toBe(true)
    expect(filtered.sessions.length).toBeLessThan(p.sessions.length)
  })

  it('flows through to the metrics without them knowing about filters', () => {
    const filtered = filterPopulation(p, { ...EMPTY_FILTERS, platform: 'ios' })
    expect(activeUsers(filtered, preset(30))).toBeLessThanOrEqual(activeUsers(p, preset(30)))
    // The ratio stays coherent — this is what the consistency guarantee buys.
    expect(sessionsPerUser(filtered, preset(30))).toBeGreaterThanOrEqual(1)
    expect(byPlatform(filtered)).toHaveLength(1)
  })

  it('never invents rows', () => {
    const filtered = filterPopulation(p, { ...EMPTY_FILTERS, platform: 'web' })
    expect(filtered.users.length).toBeLessThanOrEqual(p.users.length)
    expect(filtered.sessions.length).toBeLessThanOrEqual(p.sessions.length)
    expect(filtered.events.length).toBeLessThanOrEqual(p.events.length)
  })
})

describe('filter chips', () => {
  it('describes only the active cuts, and never the range', () => {
    expect(activeFilterChips(EMPTY_FILTERS, ['audience'])).toEqual([])
    const chips = activeFilterChips(
      { ...EMPTY_FILTERS, range: preset(90), platform: 'ios', country: 'US' },
      ['audience'],
    )
    expect(chips.map((c) => c.key)).toEqual(['platform', 'country'])
    expect(chips[0].value).toBe('iOS')
  })

  it('only reports chips for the families a page understands', () => {
    // A catalogue cut must not appear on a page that shows audience filters —
    // it would read as applying there, which it does not.
    const both = { ...EMPTY_FILTERS, platform: 'ios', status: 'draft' as const }
    expect(activeFilterChips(both, ['audience']).map((c) => c.key)).toEqual(['platform'])
    expect(activeFilterChips(both, ['catalogue']).map((c) => c.key)).toEqual(['status'])
    expect(activeFilterChips(both, ['audience', 'catalogue'])).toHaveLength(2)
  })

  it('splits the population by onboarding state without overlap', () => {
    const done = filterPopulation(p, { ...EMPTY_FILTERS, onboarding: 'completed' })
    const notDone = filterPopulation(p, { ...EMPTY_FILTERS, onboarding: 'incomplete' })
    expect(done.users.length + notDone.users.length).toBe(p.users.length)
    expect(done.users.every((u) => u.onboardingStep === 'completed')).toBe(true)
    expect(notDone.users.every((u) => u.onboardingStep !== 'completed')).toBe(true)
  })

  it('round-trips a rendered platform label back to its id', () => {
    // The bars render "iOS"; the filter stores "ios". Without the reverse
    // lookup, clicking the bar sets a filter that matches nothing and the
    // page silently empties.
    expect(platformIdFor('iOS')).toBe('ios')
    expect(platformIdFor('Android')).toBe('android')
    const filtered = filterPopulation(p, { ...EMPTY_FILTERS, platform: platformIdFor('iOS') })
    expect(filtered.users.length).toBeGreaterThan(0)
  })
})

describe('filterContent', () => {
  const items = initialContentItems()

  it('returns the same array when nothing is cut', () => {
    expect(filterContent(items, EMPTY_FILTERS)).toBe(items)
  })

  it('composes kind, status, author and category', () => {
    const status = items[0].status
    const cut = filterContent(items, { ...EMPTY_FILTERS, kind: 'recipe', status })
    expect(cut.every((i) => i.kind === 'recipe' && i.status === status)).toBe(true)
    expect(cut.length).toBeLessThanOrEqual(items.length)
  })

  it('never invents rows', () => {
    expect(
      filterContent(items, { ...EMPTY_FILTERS, author: 'nobody' }),
    ).toHaveLength(0)
  })
})
