import { useSyncExternalStore } from 'react'

/** Stores report failed writes here, so the console can say that changes are
 * only held in this tab instead of claiming they were saved. */
let failing = false
const listeners = new Set<() => void>()

export function reportWrite(ok: boolean): void {
  if (failing === !ok) return
  failing = !ok
  listeners.forEach((listener) => listener())
}

export function useStorageFailing(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => failing,
  )
}
