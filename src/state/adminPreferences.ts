import { useSyncExternalStore } from 'react'
import { getRole } from '@/state/session'
import type { Role } from '@/models/content'

export type AdminPreferences = Readonly<{ displayName: string; allergens: readonly string[] }>
export const ADMIN_PREFERENCES_KEY = 'forkthis-admin:personal-settings:v1'
const DEFAULTS: AdminPreferences = { displayName: 'Alex Morgan', allergens: [] }
const clean = (text: string) => text.normalize('NFKC').trim().replace(/\s+/gu, ' ')
const hasLetter = (value: string) => /\p{L}/u.test(value)
const invalid = (value: string) => [...value].some((char) => char === '<' || char === '>' || char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)
const comparable = (value: string) => value.normalize('NFKC').toLowerCase()

function readPreferences(): AdminPreferences {
  try {
    const raw = localStorage.getItem(ADMIN_PREFERENCES_KEY)
    if (!raw) return DEFAULTS
    const entry = JSON.parse(raw) as Partial<AdminPreferences> | null
    const displayName = typeof entry?.displayName === 'string' ? clean(entry.displayName) : ''
    const allergens = Array.isArray(entry?.allergens) ? entry.allergens
      .filter((item): item is string => typeof item === 'string')
      .map(clean)
      .filter((item) => item.length <= 48 && hasLetter(item) && !invalid(item)) : []
    return {
      displayName: displayName.length >= 2 && displayName.length <= 60 && hasLetter(displayName) && !invalid(displayName)
        ? displayName : DEFAULTS.displayName,
      allergens: allergens.filter((item, index) => allergens.findIndex((value) => comparable(value) === comparable(item)) === index).slice(0, 40),
    }
  } catch {
    return DEFAULTS
  }
}

let preferences = readPreferences()
const listeners = new Set<() => void>()
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
function notify() { listeners.forEach((listener) => listener()) }
export function getAdminPreferences() { return preferences }
export function useAdminPreferences() { return useSyncExternalStore(subscribe, getAdminPreferences) }
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== ADMIN_PREFERENCES_KEY && event.key !== null) return
    preferences = readPreferences()
    notify()
  })
}

type WriteResult = { ok: true } | { ok: false; message: string }
const denied: WriteResult = { ok: false, message: 'Only an admin can change these settings.' }
function save(next: AdminPreferences): WriteResult {
  try {
    localStorage.setItem(ADMIN_PREFERENCES_KEY, JSON.stringify(next))
  } catch {
    return { ok: false, message: 'This browser couldn’t save the change. Check that local storage is available, then try again.' }
  }
  preferences = next
  notify()
  return { ok: true }
}
export function saveAdminDisplayName(role: Role | null, raw: string): WriteResult {
  if (role !== 'admin' || getRole() !== 'admin') return denied
  const name = clean(raw)
  if (name.length < 2 || name.length > 60 || !hasLetter(name) || invalid(name)) {
    return { ok: false, message: 'Enter a name with 2–60 characters, including at least one letter.' }
  }
  return name === preferences.displayName ? { ok: true } : save({ ...preferences, displayName: name })
}
export function addAdminAllergen(role: Role | null, raw: string): WriteResult {
  if (role !== 'admin' || getRole() !== 'admin') return denied
  const name = clean(raw)
  if (!name) return { ok: false, message: 'Enter an allergen name.' }
  if (name.length > 48 || !hasLetter(name) || invalid(name)) return { ok: false, message: 'Enter an allergen name with at least one letter and no more than 48 characters.' }
  if (preferences.allergens.some((item) => comparable(item) === comparable(name))) return { ok: false, message: 'That allergen is already on the list.' }
  if (preferences.allergens.length >= 40) return { ok: false, message: 'You can keep up to 40 custom allergens. Remove one before adding another.' }
  return save({ ...preferences, allergens: [...preferences.allergens, name] })
}
export function removeAdminAllergen(role: Role | null, name: string): WriteResult {
  if (role !== 'admin' || getRole() !== 'admin') return denied
  const remaining = preferences.allergens.filter((item) => item !== name)
  return remaining.length === preferences.allergens.length ? { ok: true } : save({ ...preferences, allergens: remaining })
}

export function demoPasswordError(password: string, confirmation: string): string | null {
  if (password.length < 12) return 'Use at least 12 characters.'
  if (password.length > 128) return 'Use no more than 128 characters.'
  if (!/\S/u.test(password)) return 'Enter a password that isn’t only spaces.'
  if (password !== confirmation) return 'The passwords don’t match.'
  return null
}
