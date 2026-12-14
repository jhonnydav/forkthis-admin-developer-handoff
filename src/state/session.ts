import { useSyncExternalStore } from 'react'
import { localWorkspaceAllowed } from '@/lib/handoffMode'
import type { Role } from '@/models/content'

const STORAGE_KEY = 'forkthis-admin:role'

let role: Role | null = readInitial()
const listeners = new Set<() => void>()

function readInitial(): Role | null {
  if (!localWorkspaceAllowed() && import.meta.env.MODE !== 'test') return null
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    // A role saved by the old switcher must not strand anyone in the editor
    // view they can no longer leave: any signed-in session is the one view.
    return stored === 'admin' || stored === 'editor' ? 'admin' : null
  } catch {
    return null
  }
}

export function getRole(): Role | null {
  return role
}

export function setRole(next: Role): void {
  if (!localWorkspaceAllowed() && import.meta.env.MODE !== 'test') return
  role = next
  try {
    localStorage.setItem(STORAGE_KEY, next)
  } catch {
    /* ignore — session still works for this tab via the in-memory value */
  }
  for (const listener of listeners) listener()
}

export function signOut(): void {
  role = null
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* ignore */
  }
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useRole(): Role | null {
  return useSyncExternalStore(subscribe, getRole)
}
