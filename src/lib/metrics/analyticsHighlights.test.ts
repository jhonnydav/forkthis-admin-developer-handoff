import { describe, expect, it } from 'vitest'
import { contentLeaders, largestVisitDrop, registeredThrough } from '@/lib/metrics/analyticsHighlights'
import { population } from '@/data/population'
import { preset, withinWindow } from '@/lib/metrics/window'
import type { Population } from '@/models/population'
import type { ContentItem } from '@/models/content'
import { contentReach } from '@/lib/metrics/acquisition'

const range = preset(30)
describe('analytics highlights', () => {
  it('counts unique accounts through the end date without excluding older signups', () => {
    const [user] = population.users
    const users = [
      { ...user, signupDate: '2026-01-15', id: 'old' },
      { ...user, signupDate: '2026-08-20', id: 'recent' },
      { ...user, signupDate: '2026-08-31', id: 'recent' },
      { ...user, signupDate: '2026-09-01', id: 'later' },
    ]
    expect(registeredThrough({ ...population, users }, { kind: 'custom', from: '2026-08-01', to: '2026-08-31' })).toBe(2)
  })

  it('reports the previous-stage denominator behind the largest comparable drop', () => {
    const stages = [
      { label: 'Opened the app', reached: 100 },
      { label: 'Browsed hacks or recipes', reached: 60 },
      { label: 'Opened a dish', reached: 4 },
      { label: 'Saved a dish', reached: 0 },
    ].map(s => ({ ...s, step: s.label, reachedPct: s.reached, dropOffPct: null }))
    expect(largestVisitDrop(stages)).toEqual({ from: 'Browsed hacks or recipes', to: 'Opened a dish', lost: 56, eligible: 60, pct: 56 / 60 * 100 })
    expect(largestVisitDrop(stages.slice(-2))).toBeNull()
  })

  it('does not report fake leaders when there are no visits', () => {
    expect(contentLeaders({ ...population, events: [] }, [], range)).toEqual({ recipe: null, hack: null, restaurant: null, dishOpens: 0 })
  })

  it('counts only events for in-scope dishes and aggregates restaurant usage across hacks', () => {
    const make = (kind: 'recipe' | 'hack', key: string, restaurant?: string) =>
      ({ kind, id: `content_${kind}_${key}`, title: key, payload: { name: key, title: key, restaurant } } as unknown as ContentItem)
    const recipe = make('recipe', 'recipeA')
    const hackA = make('hack', 'hackA', 'Red Bird')
    const hackB = make('hack', 'hackB', 'Red Bird')
    const hackC = make('hack', 'hackC', 'Blue Bird')
    const out = make('recipe', 'excluded')
    const at = population.events.find(e => withinWindow(e.at, range, 0))!.at
    const events: Population['events'] = [recipe, hackA, hackA, hackB, hackB, hackC, hackC, hackC, out].map((item, i) =>
      ({ id: `event-${i}`, sessionId: 'session', userId: 'user', kind: 'view', at, contentId: item.id }))
    const pop = {...population, events}
    const items = [recipe, hackA, hackB, hackC]
    const data = contentLeaders(pop, items, range)
    expect(data).toMatchObject({ recipe: { id: recipe.id, views: 1 }, hack: { id: hackC.id, views: 3 }, restaurant: { name: 'Red Bird', views: 4 }, dishOpens: 8 })
    expect(contentReach(pop, range, new Set(items.map(i => i.id))).map(row => row.views)).toEqual([1, 7])
  })
})
