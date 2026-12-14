import { describe, expect, it } from 'vitest'
import { initialContentItems } from '@/lib/hydrate'
import {
  LEGAL_TRANSITIONS,
  legalTargetsFor,
  partitionByTransition,
  type ContentItem,
  type ContentStatus,
} from '@/models/content'

const at = (status: ContentStatus): ContentItem =>
  ({ ...initialContentItems()[0], status }) as ContentItem

describe('legalTargetsFor', () => {
  it('offers nothing for an empty selection', () => {
    expect(legalTargetsFor([])).toEqual([])
  })

  it('never offers a status no selected item can reach', () => {
    // The bug this exists to prevent: the bulk toolbar offered "published"
    // unconditionally, and a draft cannot reach it. The reducer rejects the
    // move by throwing inside its map, so nothing was written at all — from
    // an event handler, with no message on screen.
    expect(legalTargetsFor([at('draft')])).not.toContain('published')
    expect(legalTargetsFor([at('draft')])).toEqual(['in_review'])
  })

  it('unions across a mixed selection', () => {
    const targets = legalTargetsFor([at('draft'), at('approved')])
    expect(new Set(targets)).toEqual(new Set(['in_review', 'published']))
  })

  it('only ever offers targets the transition table allows', () => {
    for (const status of Object.keys(LEGAL_TRANSITIONS) as ContentStatus[]) {
      for (const target of legalTargetsFor([at(status)])) {
        expect(LEGAL_TRANSITIONS[status]).toContain(target)
      }
    }
  })
})

describe('partitionByTransition', () => {
  it('separates what can move from what cannot, losing nothing', () => {
    const items = [at('draft'), at('approved'), at('published')]
    const { legal, blocked } = partitionByTransition(items, 'published')
    expect(legal.map((i) => i.status)).toEqual(['approved'])
    expect(blocked.map((i) => i.status)).toEqual(['draft', 'published'])
    expect(legal.length + blocked.length).toBe(items.length)
  })
})
