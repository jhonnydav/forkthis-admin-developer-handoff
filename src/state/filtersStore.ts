import { useSyncExternalStore } from 'react'
import {
  AUDIENCE_KEYS,
  CATALOGUE_KEYS,
  EMPTY_FILTERS,
  isRangeDays,
  type FilterKey,
  type GlobalFilters,
} from '@/lib/metrics/filter'
import { DEFAULT_RANGE, type Range } from '@/lib/metrics/window'

/**
 * Analytics filters, shared across the three analytics sections.
 *
 * A module store rather than per-screen `useState`, because the filters were
 * previously lived as independent page state: setting 90 days on People and
 * clicking to Overview silently put you back on 30. A filter that resets
 * when you navigate is worse than no filter — you believe you are comparing
 * like with like when you are not.
 *
 * The store is the source of truth and the URL is a mirror, written on every
 * change so a filtered view can be linked or reloaded. Reading the URL
 * happens once, on first mount (`hydrateFromSearch`), which is what makes a
 * pasted link work without the URL then fighting the store on every
 * subsequent navigation.
 */

let filters: GlobalFilters = { ...EMPTY_FILTERS }
let hydrated = false
const listeners = new Set<() => void>()

function notify(): void {
  for (const l of listeners) l()
}

export function getFilters(): GlobalFilters {
  return filters
}

export function setFilters(patch: Partial<GlobalFilters>): void {
  filters = { ...filters, ...patch }
  notify()
}

export function setRange(range: Range): void {
  setFilters({ range })
}

/** Clicking the same segment twice clears it — a filter you set by clicking
 * should be clearable the same way, without hunting for the chip. */
export function toggleFilter(key: FilterKey, value: string): void {
  setFilters({ [key]: filters[key] === value ? null : value } as Partial<GlobalFilters>)
}

/** Set without toggling — for a menu, where re-picking the same value should
 * not silently clear it. */
export function setFilter(key: FilterKey, value: string | null): void {
  setFilters({ [key]: value } as Partial<GlobalFilters>)
}

export function clearFilter(key: keyof GlobalFilters): void {
  if (key === 'range') return
  setFilters({ [key]: null } as Partial<GlobalFilters>)
}

/** Clear every cut a page can see; the range is a view setting, not a cut,
 * and survives. */
export function clearCuts(keys: FilterKey[] = [...AUDIENCE_KEYS, ...CATALOGUE_KEYS]): void {
  setFilters(Object.fromEntries(keys.map((k) => [k, null])) as Partial<GlobalFilters>)
}

/** Serialise for the URL — only non-default values, so a clean view has a
 * clean address. */
const PARAM_OF: Record<FilterKey, string> = {
  platform: 'platform',
  country: 'country',
  entryPoint: 'entry',
  onboarding: 'onboarding',
  goal: 'goal',
  cohort: 'cohort',
  // Not `usage`: the media library owns that query param (used / unused).
  usage: 'visits',
  kind: 'kind',
  status: 'status',
  author: 'author',
  category: 'category',
  diet: 'diet',
}

/** Every query key this store owns, so a consumer can clear exactly its own
 * params and leave a page's params (view, sort, q) alone. */
export const FILTER_PARAM_KEYS = ['range', ...Object.values(PARAM_OF)]

export function toSearchParams(f: GlobalFilters): URLSearchParams {
  const params = new URLSearchParams()
  // A preset serialises as its day count; a custom window as `from..to`, so
  // both are readable in the address bar and either can be pasted.
  if (f.range.kind === 'custom') params.set('range', `${f.range.from}..${f.range.to}`)
  else if (
    DEFAULT_RANGE.kind !== 'preset' || f.range.days !== DEFAULT_RANGE.days
  )
    params.set('range', String(f.range.days))
  for (const key of [...AUDIENCE_KEYS, ...CATALOGUE_KEYS]) {
    const value = f[key]
    if (value) params.set(PARAM_OF[key], String(value))
  }
  return params
}

/** `30` or `2026-08-01..2026-08-14`; anything else falls back to the
 * default rather than rendering an empty window. */
export function parseRange(raw: string | null): Range {
  if (!raw) return DEFAULT_RANGE
  if (raw.includes('..')) {
    const [from, to] = raw.split('..')
    const ok = /^\d{4}-\d{2}-\d{2}$/
    if (ok.test(from) && ok.test(to) && from <= to) return { kind: 'custom', from, to }
    return DEFAULT_RANGE
  }
  const days = Number(raw)
  return isRangeDays(days) ? { kind: 'preset', days } : DEFAULT_RANGE
}

/** Read a pasted or reloaded URL, once. */
export function hydrateFromSearch(search: string): void {
  if (hydrated) return
  hydrated = true
  const params = new URLSearchParams(search)
  const next = { ...EMPTY_FILTERS, range: parseRange(params.get('range')) }
  for (const key of [...AUDIENCE_KEYS, ...CATALOGUE_KEYS]) {
    const value = params.get(PARAM_OF[key])
    if (value) (next as Record<string, unknown>)[key] = value
  }
  filters = next
  notify()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useFilters(): GlobalFilters {
  return useSyncExternalStore(subscribe, getFilters)
}

/** Test-only: restore a clean, deterministic slate between tests. */
export function resetFiltersForTests(seed: GlobalFilters = { ...EMPTY_FILTERS }): void {
  filters = seed
  hydrated = false
  notify()
}
