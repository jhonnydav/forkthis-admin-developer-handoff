import { beforeEach, describe, expect, it } from 'vitest'
import {
  resetContentStoreForTests,
  canRoleDispatch,
  dispatchContent,
  getContentItems,
  IllegalTransitionError,
  MissingReasonError,
} from '@/state/contentStore'
import type { ContentItem } from '@/models/content'

function draftItem(overrides: Partial<ContentItem> = {}): ContentItem {
  return {
    kind: 'recipe',
    id: 'content_recipe_test',
    status: 'draft',
    author: 'maria.chen',
    createdAt: '2026-08-01T00:00:00.000Z',
    updatedAt: '2026-08-01T00:00:00.000Z',
    payload: {
      id: 'test',
      title: 'Test Recipe',
      description: '',
      image: '',
      time: '10 min',
      calories: 100,
      protein: 10,
      carbs: 10,
      fat: 10,
      difficulty: 'Easy',
      ingredients: [],
      steps: [],
      filterTags: [],
      category: 'lunch',
    },
    ...overrides,
  } as ContentItem
}

beforeEach(() => {
  resetContentStoreForTests([])
})

describe('lifecycle transitions', () => {
  it('draft -> in_review on submit', () => {
    resetContentStoreForTests([draftItem()])
    dispatchContent({ type: 'submit', id: 'content_recipe_test' })
    expect(getContentItems()[0].status).toBe('in_review')
  })

  it('in_review -> approved on approve', () => {
    resetContentStoreForTests([draftItem({ status: 'in_review' })])
    dispatchContent({ type: 'approve', id: 'content_recipe_test' })
    expect(getContentItems()[0].status).toBe('approved')
  })

  it('approved -> published on publish', () => {
    resetContentStoreForTests([draftItem({ status: 'approved' })])
    dispatchContent({ type: 'publish', id: 'content_recipe_test' })
    expect(getContentItems()[0].status).toBe('published')
  })

  it('published -> unpublished on unpublish, and back to published', () => {
    resetContentStoreForTests([draftItem({ status: 'published' })])
    dispatchContent({ type: 'unpublish', id: 'content_recipe_test' })
    expect(getContentItems()[0].status).toBe('unpublished')
    dispatchContent({ type: 'publish', id: 'content_recipe_test' })
    expect(getContentItems()[0].status).toBe('published')
  })

  it('rejects in_review -> draft with a reason, and clears it on resubmit', () => {
    resetContentStoreForTests([draftItem({ status: 'in_review' })])
    dispatchContent({ type: 'reject', id: 'content_recipe_test', reason: 'Needs sourcing' })
    expect(getContentItems()[0].status).toBe('draft')
    expect(getContentItems()[0].rejectionReason).toBe('Needs sourcing')

    dispatchContent({ type: 'submit', id: 'content_recipe_test' })
    expect(getContentItems()[0].status).toBe('in_review')
    expect(getContentItems()[0].rejectionReason).toBeUndefined()
  })

  it('refuses a reject with an empty or whitespace-only reason', () => {
    resetContentStoreForTests([draftItem({ status: 'in_review' })])
    expect(() =>
      dispatchContent({ type: 'reject', id: 'content_recipe_test', reason: '' }),
    ).toThrow(MissingReasonError)
    expect(() =>
      dispatchContent({ type: 'reject', id: 'content_recipe_test', reason: '   ' }),
    ).toThrow(MissingReasonError)
    // State is unchanged after a refused reject.
    expect(getContentItems()[0].status).toBe('in_review')
  })

  it.each([
    ['draft', 'approved'],
    ['draft', 'published'],
    ['draft', 'unpublished'],
    ['in_review', 'published'],
    ['in_review', 'unpublished'],
    ['approved', 'draft'],
    ['approved', 'in_review'],
    ['approved', 'unpublished'],
    ['published', 'draft'],
    ['published', 'in_review'],
    ['published', 'approved'],
    ['unpublished', 'draft'],
    ['unpublished', 'in_review'],
    ['unpublished', 'approved'],
  ] as const)('refuses the illegal transition %s -> %s', (from, to) => {
    resetContentStoreForTests([draftItem({ status: from })])
    const actionByTarget = {
      draft: () => dispatchContent({ type: 'reject', id: 'content_recipe_test', reason: 'x' }),
      in_review: () => dispatchContent({ type: 'submit', id: 'content_recipe_test' }),
      approved: () => dispatchContent({ type: 'approve', id: 'content_recipe_test' }),
      published: () => dispatchContent({ type: 'publish', id: 'content_recipe_test' }),
      unpublished: () => dispatchContent({ type: 'unpublish', id: 'content_recipe_test' }),
    } as const
    expect(() => actionByTarget[to]()).toThrow(IllegalTransitionError)
    expect(getContentItems()[0].status).toBe(from)
  })
})

describe('role gating (FR-45)', () => {
  it('editor may submit and save, never approve/reject/publish/unpublish', () => {
    expect(canRoleDispatch('editor', 'submit')).toBe(true)
    expect(canRoleDispatch('editor', 'save')).toBe(true)
    expect(canRoleDispatch('editor', 'approve')).toBe(false)
    expect(canRoleDispatch('editor', 'reject')).toBe(false)
    expect(canRoleDispatch('editor', 'publish')).toBe(false)
    expect(canRoleDispatch('editor', 'unpublish')).toBe(false)
    expect(canRoleDispatch('editor', 'bulkSetStatus')).toBe(false)
    /* Delete is a second route past the approval gate: an editor cannot
     * publish, so an editor must not be able to remove what an admin did. */
    expect(canRoleDispatch('editor', 'delete')).toBe(false)
  })

  it('admin may dispatch every action', () => {
    const actions = ['submit', 'approve', 'reject', 'publish', 'unpublish', 'save', 'delete', 'bulkSetStatus'] as const
    for (const action of actions) expect(canRoleDispatch('admin', action)).toBe(true)
  })
})

describe('delete', () => {
  it('removes a draft', () => {
    resetContentStoreForTests([draftItem()])
    dispatchContent({ type: 'delete', id: 'content_recipe_test' })
    expect(getContentItems()).toHaveLength(0)
  })

  it('refuses to delete live content, whatever the role', () => {
    // Deletion has no inverse and does not go through the transition table,
    // so without this it is a way to take an item off the catalogue that an
    // admin had to approve. Unpublish first.
    resetContentStoreForTests([{ ...draftItem(), status: 'published' }])
    expect(() => dispatchContent({ type: 'delete', id: 'content_recipe_test' })).toThrow(
      IllegalTransitionError,
    )
    expect(getContentItems()).toHaveLength(1)
  })
})

describe('persistence', () => {
  it('persists across a simulated reload (re-reading localStorage)', () => {
    resetContentStoreForTests([draftItem()])
    dispatchContent({ type: 'submit', id: 'content_recipe_test' })
    const stored = JSON.parse(localStorage.getItem('forkthis-admin:content')!)
    expect(stored[0].status).toBe('in_review')
  })
})
