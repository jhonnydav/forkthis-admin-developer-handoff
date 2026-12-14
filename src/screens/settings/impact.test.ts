import { describe, expect, it } from 'vitest'
import { blankItemFor } from '@/lib/blankItem'
import type { ContentItem, ContentStatus } from '@/models/content'
import { blockedImpact, impactMessage } from '@/screens/settings/impact'

/** A recipe complete on both layers except protein (0), with a status. */
function recipe(status: ContentStatus, patch: { protein?: number; image?: string } = {}): ContentItem {
  const item = blankItemFor('recipe', 'maria.chen')
  if (item.kind !== 'recipe') throw new Error('unreachable')
  return {
    ...item,
    status,
    payload: {
      ...item.payload,
      title: 'Soup',
      description: 'Warm',
      image: patch.image ?? '/img/soup',
      calories: 300,
      protein: patch.protein ?? 0,
      time: '10 min',
      difficulty: 'Easy',
      ingredients: ['Lentils'],
      steps: ['Simmer'],
    },
  }
}

/** A restaurant missing its structural fields — blocked under any rules. */
function brokenRestaurant(status: ContentStatus): ContentItem {
  return { ...blankItemFor('restaurant', 'maria.chen'), status }
}

const STORED = ['title', 'description', 'image', 'calories']

describe('blockedImpact', () => {
  it('tightening counts the items that would newly be blocked', () => {
    const items = [recipe('in_review'), recipe('in_review'), recipe('approved'), recipe('in_review', { protein: 20 })]
    const impact = blockedImpact(items, STORED, [...STORED, 'protein'])
    expect(impact.now).toEqual({ inReview: 0, approved: 0, draft: 0 })
    expect(impact.next).toEqual({ inReview: 2, approved: 1, draft: 0 })
    expect(impact.delta).toBe(3)
    expect(impactMessage(impact)).toEqual({
      tone: 'attention',
      text: 'With these rules, 2 items waiting in review and 1 approved item would be missing required fields (3 more than now).',
    })
  })

  it('loosening counts the items that would stop being blocked', () => {
    const items = [recipe('in_review', { image: '' }), recipe('approved', { image: '' }), recipe('approved', { image: '' })]
    const impact = blockedImpact(items, STORED, ['title', 'description', 'calories'])
    expect(impact.now).toEqual({ inReview: 1, approved: 2, draft: 0 })
    expect(impact.next).toEqual({ inReview: 0, approved: 0, draft: 0 })
    expect(impact.delta).toBe(-3)
    expect(impactMessage(impact)).toEqual({ tone: 'neutral', text: '3 fewer items would be blocked.' })
  })

  it('says so when no waiting or approved item changes', () => {
    const items = [recipe('in_review', { protein: 20 }), recipe('published')]
    const impact = blockedImpact(items, STORED, [...STORED, 'protein'])
    expect(impact.delta).toBe(0)
    expect(impactMessage(impact)).toEqual({
      tone: 'neutral',
      text: 'No items currently waiting in review or approved are affected.',
    })
  })

  it('leaves restaurants out of every count, even structurally incomplete ones', () => {
    const items = [brokenRestaurant('in_review'), brokenRestaurant('approved'), brokenRestaurant('draft')]
    const impact = blockedImpact(items, STORED, [])
    expect(impact.now).toEqual({ inReview: 0, approved: 0, draft: 0 })
    expect(impact.next).toEqual({ inReview: 0, approved: 0, draft: 0 })
  })

  it('counts drafts separately and keeps them out of the delta and the message', () => {
    const items = [recipe('draft'), recipe('draft'), recipe('in_review')]
    const impact = blockedImpact(items, STORED, [...STORED, 'protein'])
    expect(impact.next).toEqual({ inReview: 1, approved: 0, draft: 2 })
    expect(impact.delta).toBe(1)
    expect(impactMessage(impact).text).toBe(
      'With these rules, 1 item waiting in review and 0 approved items would be missing required fields (1 more than now).',
    )
  })

  it('reports a swap of blocked items even when the totals stay level', () => {
    // A: no image but has protein — blocked now, fine once image is dropped.
    // B: has image but protein 0 — fine now, blocked once protein is required.
    const items = [recipe('in_review', { image: '', protein: 20 }), recipe('in_review')]
    const impact = blockedImpact(items, STORED, ['title', 'description', 'calories', 'protein'])
    expect(impact.delta).toBe(0)
    expect(impact).toMatchObject({ newlyBlocked: 1, unblocked: 1 })
    expect(impactMessage(impact)).toEqual({
      tone: 'attention',
      text: 'With these rules, 1 item waiting in review or approved would become blocked and 1 item would no longer be blocked.',
    })
  })

  it('singular loosening', () => {
    const impact = blockedImpact([recipe('approved', { image: '' })], STORED, ['title'])
    expect(impactMessage(impact).text).toBe('1 fewer item would be blocked.')
  })
})
