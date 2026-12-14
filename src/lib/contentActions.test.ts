import { describe, expect, it } from 'vitest'
import { initialContentItems } from '@/lib/hydrate'
import { contentSummary } from '@/lib/contentActions'
import type { ContentItem } from '@/models/content'

const items = initialContentItems()
const recipe = items.find(item => item.kind === 'recipe')!
const withStatus = (id: string, status: ContentItem['status']) => ({ ...recipe, id, status, payload: recipe.payload }) as ContentItem

describe('content summary', () => {
  it('counts both kinds and reports review and draft totals', () => {
    const summary = contentSummary([withStatus('a', 'published'), withStatus('b', 'in_review'), withStatus('c', 'draft')])
    expect(summary.recipes).toEqual({ total: 3, live: 1 })
    expect(summary.inReview).toBe(1)
    expect(summary.drafts).toBe(1)
  })
})
