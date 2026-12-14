import { useSyncExternalStore } from 'react'

export type StudioFlag = {
  categories: string[]
  scope: 'preset' | 'global'
  notes: string
  prompt?: string
  seed?: number
  preset?: string
  imageRef?: string
  packaging?: string
  createdAt?: string
  resolvedAt?: string
}
export type StudioReview = {
  approvedAssetId?: string
  flagged?: boolean
  inReview?: boolean
  flag?: StudioFlag
}
type Reviews = Record<string, StudioReview>
const KEY = 'forkthis-admin:studio-reviews:v1'
function restore(): Reviews {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return value && typeof value === 'object' && !Array.isArray(value) ? value as Reviews : {}
  } catch { return {} }
}
let reviews = restore()
const listeners = new Set<() => void>()
const subscribe = (cb: () => void) => {
  listeners.add(cb)
  return () => { listeners.delete(cb) }
}
const snapshot = () => reviews
export function useStudioReviews() {
  return useSyncExternalStore(subscribe, snapshot)
}
export function markStudioReview(id: string, patch: Partial<StudioReview>) {
  reviews = { ...reviews, [id]: { ...reviews[id], ...patch } }
  try { localStorage.setItem(KEY, JSON.stringify(reviews)) } catch { /* Session-only fallback. */ }
  listeners.forEach(cb => cb())
}
