import { useSyncExternalStore } from 'react'

const KEY = 'forkthis-admin:notification-reads'
/** Enough for any real backlog; stops the list growing without end. */
const MAX = 500

function restore(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []
  } catch {
    return []
  }
}

let reads = restore()
const listeners = new Set<() => void>()

function commit(next: string[]): void {
  reads = next.slice(-MAX)
  try {
    localStorage.setItem(KEY, JSON.stringify(reads))
  } catch {
    /* read marks last for this tab only */
  }
  listeners.forEach((listener) => listener())
}

export function markRead(ids: string[]): void {
  commit([...reads.filter((id) => !ids.includes(id)), ...ids])
}

export function markUnread(id: string): void {
  commit(reads.filter((other) => other !== id))
}

export function useNotificationReads(): string[] {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => reads,
  )
}

export function resetNotificationReadsForTests(): void {
  commit([])
}
