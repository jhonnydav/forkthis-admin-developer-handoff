import { describe, expect, it } from 'vitest'
import { restaurantSearches } from './restaurantSearches'
import type { ContentItem } from '@/models/content'
import type { Population, PopulationEvent } from '@/models/population'

const restaurant: ContentItem = {
  id: 'r1', kind: 'restaurant', status: 'published', author: 'Editor', createdAt: '', updatedAt: '',
  payload: { id: 'r1', name: 'Burger King', location: '', cuisine: '', hours: '' },
}
const search = (id: string, query: string, at = '2026-05-04T12:00:00Z'): PopulationEvent => ({
  id, query, at, kind: 'search', sessionId: 's', userId: 'u',
})
const range = { kind: 'custom', from: '2026-05-01', to: '2026-05-31' } as const

describe('restaurantSearches', () => {
  it('counts full name mentions in the selected period, ignoring case and punctuation', () => {
    const pop: Population = { seed: 1, generatedAt: '', users: [], sessions: [], events: [
      search('1', 'burger king menu'), search('2', 'BURGER-KING'), search('3', 'burger kingdom'),
      search('4', 'burger king', '2026-04-30T12:00:00Z'),
    ] }
    expect(restaurantSearches(pop, [restaurant, restaurant], range)).toEqual([{ label: 'Burger King', value: 2 }])
  })
})
