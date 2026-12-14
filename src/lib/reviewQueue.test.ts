import { describe, expect, it } from 'vitest'
import { ageDays, nextAfterDecision, queuePosition, reviewOrder } from '@/lib/reviewQueue'
import { initialContentItems } from '@/lib/hydrate'
import type { ContentItem, ContentStatus } from '@/models/content'

const base = initialContentItems().find((i) => i.kind === 'recipe')! as ContentItem

const item = (id: string, createdAt: string, status: ContentStatus = 'in_review'): ContentItem =>
  ({ ...base, id, status, createdAt }) as ContentItem

const ids = (items: ContentItem[]) => items.map((i) => i.id)

describe('ageDays', () => {
  const now = new Date('2026-09-14T12:00:00.000Z').getTime()

  it('counts whole days since createdAt, rounding down', () => {
    expect(ageDays('2026-09-14T00:00:00.000Z', now)).toBe(0)
    expect(ageDays('2026-09-13T11:00:00.000Z', now)).toBe(1)
    expect(ageDays('2026-09-10T13:00:00.000Z', now)).toBe(3)
  })

  it('defaults to the current time', () => {
    const twoDaysAgo = new Date(Date.now() - 2 * 86_400_000 - 1000).toISOString()
    expect(ageDays(twoDaysAgo)).toBe(2)
  })
})

describe('reviewOrder', () => {
  it('keeps only in_review items, oldest first', () => {
    const items = [
      item('c', '2026-09-03T00:00:00.000Z'),
      item('a', '2026-09-01T00:00:00.000Z'),
      item('draft', '2026-08-01T00:00:00.000Z', 'draft'),
      item('b', '2026-09-02T00:00:00.000Z'),
    ]
    expect(ids(reviewOrder(items))).toEqual(['a', 'b', 'c'])
  })

  it('breaks a createdAt tie by id', () => {
    const same = '2026-09-01T00:00:00.000Z'
    expect(ids(reviewOrder([item('z', same), item('m', same), item('a', same)]))).toEqual(['a', 'm', 'z'])
  })

  it('does not mutate its input', () => {
    const items = [item('b', '2026-09-02T00:00:00.000Z'), item('a', '2026-09-01T00:00:00.000Z')]
    reviewOrder(items)
    expect(ids(items)).toEqual(['b', 'a'])
  })
})

describe('queuePosition', () => {
  const items = [
    item('a', '2026-09-01T00:00:00.000Z'),
    item('b', '2026-09-02T00:00:00.000Z'),
    item('c', '2026-09-03T00:00:00.000Z'),
    item('pub', '2026-08-01T00:00:00.000Z', 'published'),
  ]

  it('has no previous at the start', () => {
    expect(queuePosition(items, 'a')).toEqual({ index: 0, total: 3, prev: undefined, next: 'b' })
  })

  it('has both neighbours in the middle', () => {
    expect(queuePosition(items, 'b')).toEqual({ index: 1, total: 3, prev: 'a', next: 'c' })
  })

  it('has no next at the end', () => {
    expect(queuePosition(items, 'c')).toEqual({ index: 2, total: 3, prev: 'b', next: undefined })
  })

  it('is null for an item that is not in the queue', () => {
    expect(queuePosition(items, 'pub')).toBeNull()
    expect(queuePosition(items, 'nope')).toBeNull()
  })
})

describe('nextAfterDecision', () => {
  const items = [
    item('a', '2026-09-01T00:00:00.000Z'),
    item('b', '2026-09-02T00:00:00.000Z'),
    item('c', '2026-09-03T00:00:00.000Z'),
  ]

  it('moves to the following item from the middle', () => {
    expect(nextAfterDecision(items, 'b')).toBe('c')
  })

  it('wraps to the first remaining item when the decided one was last', () => {
    expect(nextAfterDecision(items, 'c')).toBe('a')
  })

  it('is null when the decided item was the only one', () => {
    expect(nextAfterDecision([item('only', '2026-09-01T00:00:00.000Z')], 'only')).toBeNull()
    expect(nextAfterDecision([], 'only')).toBeNull()
  })

  it('offers the head of the queue when the decided item had already left it', () => {
    const moved = [...items, item('gone', '2026-08-01T00:00:00.000Z', 'approved')]
    expect(nextAfterDecision(moved, 'gone')).toBe('a')
  })
})
