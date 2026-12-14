import type { StudioReview } from '@/state/studioReviews'
import { beforeEach, describe, expect, it } from 'vitest'
import { initialContentItems } from '@/lib/hydrate'
import { publishBlockers } from '@/lib/publishReadiness'
import { restaurantNames } from '@/lib/restaurantNames'
import { waitingSince } from '@/lib/reviewQueue'
import { dispatchContent, getContentItems, IllegalTransitionError, resetContentStoreForTests } from '@/state/contentStore'
import type { ContentItem } from '@/models/content'

const items = initialContentItems()
const recipe = items.find((i) => i.kind === 'recipe')!
const place = items.find((i) => i.kind === 'restaurant')!

describe('publishing safeguards', () => {
  beforeEach(() => resetContentStoreForTests([{ ...recipe, id: 'r', status: 'unpublished' }, { ...recipe, id: 'p', status: 'published' }]))

  it('blocks a flagged image even when every field is filled', () => {
    expect(publishBlockers(recipe, [], { [recipe.id]: { flagged: true } }, []).map((b) => b.key)).toContain('image')
  })

  it('stops blocking once the flagged picture is replaced', () => {
    const review = { flagged: true, flag: { imageRef: recipe.payload.image } } as StudioReview
    const replaced = { ...recipe, payload: { ...recipe.payload, image: '/img/replacement.webp' } } as ContentItem
    expect(publishBlockers(recipe, [], { [recipe.id]: review }, []).map((b) => b.key)).toContain('image')
    expect(publishBlockers(replaced, [], { [recipe.id]: review }, []).map((b) => b.key)).not.toContain('image')
  })

  it('reopens unpublished content in place, never live content', () => {
    dispatchContent({ type: 'reopen', id: 'r' })
    expect(getContentItems().find((i) => i.id === 'r')?.status).toBe('draft')
    expect(() => dispatchContent({ type: 'reopen', id: 'p' })).toThrow(IllegalTransitionError)
  })

  it('records when an item started waiting for review', () => {
    dispatchContent({ type: 'reopen', id: 'r' })
    dispatchContent({ type: 'submit', id: 'r' })
    const sent = getContentItems().find((i) => i.id === 'r')!
    expect(waitingSince(sent)).toBe(sent.updatedAt)
  })

  it('offers a restaurant added in the console', () => {
    const added = { ...place, id: 'new', payload: { ...place.payload, name: 'Corner Kitchen' } } as ContentItem
    expect(restaurantNames([added])).toContain('Corner Kitchen')
  })
})
