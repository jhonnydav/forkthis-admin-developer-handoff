import { useSyncExternalStore } from 'react'
import { initialContentItems } from '@/lib/hydrate'
import { isLegalTransition } from '@/models/content'
import type { ContentItem, ContentStatus, Role } from '@/models/content'
import { markNewQaDraft } from '@/lib/parityAuthoring'
import { syncParityDecision } from '@/lib/parityCatalogue'
import { reportWrite } from '@/state/storageHealth'

const STORAGE_KEY = 'forkthis-admin:content'

export type ContentAction =
  | { type: 'submit'; id: string }
  | { type: 'approve'; id: string }
  /** in_review -> draft, with a required reason (§6, §9). */
  | { type: 'reject'; id: string; reason: string }
  | { type: 'publish'; id: string }
  | { type: 'unpublish'; id: string }
  /** approved or unpublished -> draft, so it can be corrected in place. */
  | { type: 'reopen'; id: string }
  | { type: 'save'; item: ContentItem }
  | { type: 'delete'; id: string }
  | { type: 'bulkSetStatus'; ids: string[]; status: ContentStatus }

export class IllegalTransitionError extends Error {}
export class MissingReasonError extends Error {}

function readInitial(): ContentItem[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) return JSON.parse(stored) as ContentItem[]
  } catch {
    /* fall through to the seed */
  }
  return initialContentItems()
}

let items: ContentItem[] = readInitial()
const listeners = new Set<() => void>()

function persist(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
    reportWrite(true)
  } catch {
    reportWrite(false)
    /* localStorage unavailable — state still works for this tab session */
  }
}

function notify(): void {
  for (const listener of listeners) listener()
}

function transition(item: ContentItem, to: ContentStatus): ContentItem {
  if (!isLegalTransition(item.status, to)) {
    throw new IllegalTransitionError(`Cannot move from ${item.status} to ${to}`)
  }
  const updatedAt = new Date().toISOString()
  if (to === 'in_review') return { ...item, status: to, updatedAt, submittedAt: updatedAt, rejectionReason: undefined }
  return { ...item, status: to, updatedAt }
}

/** The single mutation entry point. Every screen dispatches through this —
 * no screen reaches into `items` directly — so the transition table and the
 * reason-on-reject rule are enforced in exactly one place. */
export function dispatchContent(action: ContentAction): void {
  switch (action.type) {
    case 'submit':
      items = items.map((it) => (it.id === action.id ? transition(it, 'in_review') : it))
      break
    case 'approve':
      items = items.map((it) => (it.id === action.id ? transition(it, 'approved') : it))
      break
    case 'reject': {
      if (!action.reason.trim()) {
        throw new MissingReasonError('A rejection reason is required')
      }
      items = items.map((it) => {
        if (it.id !== action.id) return it
        const moved = transition(it, 'draft')
        return { ...moved, rejectionReason: action.reason }
      })
      break
    }
    case 'publish':
      items = items.map((it) => (it.id === action.id ? transition(it, 'published') : it))
      break
    case 'unpublish':
      items = items.map((it) => (it.id === action.id ? transition(it, 'unpublished') : it))
      break
    case 'reopen':
      items = items.map((it) => {
        if (it.id !== action.id) return it
        if (it.status !== 'approved' && it.status !== 'unpublished') {
          throw new IllegalTransitionError(`Cannot reopen from ${it.status}`)
        }
        // Deliberately outside the transition table: reopening to correct
        // something is its own action, not a step anyone can bulk-apply.
        return { ...it, status: 'draft', updatedAt: new Date().toISOString() }
      })
      break
    case 'save': {
      const exists = items.some((it) => it.id === action.item.id)
      if (!exists && action.item.status === 'draft' && action.item.kind !== 'restaurant' && !action.item.sourceJobId) markNewQaDraft(action.item.id)
      items = exists
        ? items.map((it) => (it.id === action.item.id ? action.item : it))
        : [...items, action.item]
      break
    }
    case 'delete': {
      /**
       * Deletion is the one action with no inverse, so it carries its own
       * rule rather than borrowing the transition table: **live content
       * cannot be deleted**. Without this, delete is a way around the gate
       * the whole role split exists for — an item that took an admin to
       * publish could be taken off the catalogue without one. Unpublish
       * first, then delete.
       */
      const target = items.find((it) => it.id === action.id)
      if (target?.status === 'published') {
        throw new IllegalTransitionError('Published content must be unpublished before deletion')
      }
      items = items.filter((it) => it.id !== action.id)
      break
    }
    case 'bulkSetStatus':
      items = items.map((it) =>
        action.ids.includes(it.id) ? transition(it, action.status) : it,
      )
      break
  }
  persist()
  notify()
  if (action.type === 'publish' || action.type === 'unpublish') syncParityDecision(items, [action.id], action.type === 'publish' ? 'published' : 'unpublished')
  else if (action.type === 'bulkSetStatus') syncParityDecision(items, action.ids, action.status)
}

/** FR-45: absent, not disabled. Screens call this to decide whether to
 * render a control at all, never to disable one. */
export function canRoleDispatch(role: Role, action: ContentAction['type']): boolean {
  if (role === 'admin') return true
  /* `delete` was granted to editors while nothing in the UI called it. Once
   * it had a control, it became a second way past the approval gate: an
   * editor cannot publish, but could remove what an admin published. It is
   * admin-only, and the reducer refuses live content regardless of role. */
  return action === 'submit' || action === 'save'
}

export function getContentItems(): ContentItem[] {
  return items
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useContentItems(): ContentItem[] {
  return useSyncExternalStore(subscribe, getContentItems)
}

/** Test-only: restore a clean, deterministic slate between tests. */
export function resetContentStoreForTests(seed?: ContentItem[]): void {
  items = seed ?? initialContentItems()
  persist()
  notify()
}
