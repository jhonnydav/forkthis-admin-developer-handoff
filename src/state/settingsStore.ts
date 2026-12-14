import { useSyncExternalStore } from 'react'
import type { Role } from '@/models/content'
import type { MealCategory } from '@/data/seed'
import { reportWrite } from '@/state/storageHealth'

/**
 * §7.8 A-15 — console settings, plus the accounts A-10 manages.
 *
 * Its own store rather than a fourth domain bolted onto `contentStore`
 * (D-11). Mirrors the same shape as the other two: one dispatch surface,
 * its own localStorage key, `useSyncExternalStore`.
 */

const STORAGE_KEY = 'forkthis-admin:settings'

export type Account = {
  id: string
  name: string
  email: string
  role: Role
  active: boolean
}

export type Settings = {
  /** Typed, not a loose string: it seeds `blankItemFor`, which needs a real
   * `MealCategory`. The Settings field is a select for the same reason. */
  defaultCategory: MealCategory
  /** Fields an item must have filled before it can be published. */
  requiredForPublish: string[]
  imageHouseStyle: string
  /**
   * The image model, recorded on every generated asset.
   *
   * Deliberately not `assistantModel`: that is the chat model, and one field
   * meaning two things is how a setting starts lying. It has no editor —
   * Settings (A-15) was removed — so it stays at its default until a real
   * provider is configured, which is the same change that would set it.
   */
  imageModel: string
  assistantModel: string
  assistantScopeText: string
  /** Monthly AI spend, in USD, above which the console warns. */
  budgetAlertUsd: number
  accounts: Account[]
}

/** Seeded with the authors the catalogue already references, so the accounts
 * table is not empty on first load and matches the names on real content. */
const DEFAULTS: Settings = {
  defaultCategory: 'lunch',
  requiredForPublish: ['title', 'description', 'image', 'calories'],
  imageHouseStyle: 'Overhead, natural light, matte surface, no props.',
  imageModel: 'unset',
  assistantModel: 'claude-fable-5-1',
  assistantScopeText:
    'I can help with the recipes and fast hacks in this app, and with general nutrition questions. I cannot give medical advice.',
  budgetAlertUsd: 250,
  accounts: [
    { id: 'acc_1', name: 'Maria Chen', email: 'maria.chen@forkthis.app', role: 'admin', active: true },
    { id: 'acc_2', name: 'Sam Okafor', email: 'sam.okafor@forkthis.app', role: 'editor', active: true },
    { id: 'acc_3', name: 'Jordan Lee', email: 'jordan.lee@forkthis.app', role: 'editor', active: true },
  ],
}

function readInitial(): Settings {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    // Merged over DEFAULTS rather than used raw: a stored blob written before
    // a new setting existed would otherwise come back with that key missing.
    if (stored) return { ...DEFAULTS, ...(JSON.parse(stored) as Partial<Settings>) }
  } catch {
    /* fall through to defaults */
  }
  return DEFAULTS
}

let settings: Settings = readInitial()
const listeners = new Set<() => void>()

function commit(next: Settings): void {
  settings = next
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
    reportWrite(true)
  } catch {
    reportWrite(false)
  }
  for (const l of listeners) l()
}

export class NotPermittedError extends Error {}

/** FR-45: settings and roles are admin-only. Enforced here as well as in the
 * UI, so a screen that forgets to hide a control still cannot write. */
function assertAdmin(role: Role | null): void {
  if (role !== 'admin') throw new NotPermittedError('Only an admin can change settings')
}

export function updateSettings(role: Role | null, patch: Partial<Settings>): void {
  assertAdmin(role)
  commit({ ...settings, ...patch })
}

export function setAccountRole(role: Role | null, accountId: string, next: Role): void {
  assertAdmin(role)
  const target = settings.accounts.find((a) => a.id === accountId)
  // Same lockout guard as deactivation: demoting the last active admin
  // leaves nobody who can publish or reach this screen.
  if (target?.role === 'admin' && target.active && next !== 'admin' && activeAdminCount() <= 1) {
    throw new NotPermittedError('Cannot demote the last active admin')
  }
  commit({
    ...settings,
    accounts: settings.accounts.map((a) => (a.id === accountId ? { ...a, role: next } : a)),
  })
}

export function setAccountActive(role: Role | null, accountId: string, active: boolean): void {
  assertAdmin(role)
  const target = settings.accounts.find((a) => a.id === accountId)
  // Deactivating or demoting the last active admin would lock everyone out of
  // publishing and of this screen. Refused rather than warned about.
  if (target?.role === 'admin' && !active && activeAdminCount() <= 1) {
    throw new NotPermittedError('Cannot deactivate the last active admin')
  }
  commit({
    ...settings,
    accounts: settings.accounts.map((a) => (a.id === accountId ? { ...a, active } : a)),
  })
}

export function activeAdminCount(): number {
  return settings.accounts.filter((a) => a.role === 'admin' && a.active).length
}

export function getSettings(): Settings {
  return settings
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useSettings(): Settings {
  return useSyncExternalStore(subscribe, getSettings)
}

/** Test-only: restore a clean, deterministic slate between tests. */
export function resetSettingsForTests(seed: Settings = DEFAULTS): void {
  commit(seed)
}

export const DEFAULT_SETTINGS = DEFAULTS
