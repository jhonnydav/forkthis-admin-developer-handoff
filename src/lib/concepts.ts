import { useSyncExternalStore } from 'react'

/**
 * Images made from an idea before there is a saved dish. They are private: no
 * picker offers them until they are linked to a dish and checked against it.
 * The creator's own wording is kept so that check has something to read.
 */
export type Concept = { assetId: string; wording: string }

const KEY = 'forkthis-admin:concepts'
const listeners = new Set<() => void>()
let cache: { raw: string; list: Concept[] } = { raw: '', list: [] }

export function getConcepts(): Concept[] {
  let raw = ''
  try { raw = localStorage.getItem(KEY) ?? '' } catch { return cache.list }
  if (raw !== cache.raw) {
    try { cache = { raw, list: raw ? JSON.parse(raw) as Concept[] : [] } } catch { cache = { raw, list: [] } }
  }
  return cache.list
}

function write(list: Concept[]): void {
  localStorage.setItem(KEY, JSON.stringify(list))
  listeners.forEach(listener => listener())
}

export const keepConcept = (assetId: string, wording: string): void => write([{ assetId, wording }, ...getConcepts().filter(entry => entry.assetId !== assetId)])
export const releaseConcept = (assetId: string): void => write(getConcepts().filter(entry => entry.assetId !== assetId))

export const useConcepts = (): Concept[] => useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener) } }, getConcepts)
