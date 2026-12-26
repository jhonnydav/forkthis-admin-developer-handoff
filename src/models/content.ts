import type { FastHack, Recipe } from '@/data/seed'

/** Full lifecycle (D-6) — a `published` boolean would force a rewrite of
 * every list, action bar and mutation the moment reject/unpublish existed. */
export type ContentStatus = 'draft' | 'in_review' | 'approved' | 'published' | 'unpublished'

export type Role = 'admin' | 'editor'

export type Restaurant = {
  id: string
  name: string
  location: string
  cuisine: string
  hours: string
  notes?: string
  /**
   * Optional, and **admin-only**.
   *
   * Restaurant records do not exist in the consumer app (see `hydrate.ts`) —
   * they are derived here by de-duplicating the hacks' free-text
   * `restaurant` field. So an image on one is visible in this console and
   * nowhere else. It earns its place by giving the restaurants tab a
   * thumbnail it currently lacks; it is not content the client has asked
   * for, and `IMAGE-GENERATION-SPEC.md` §2 records that.
   */
  image?: string
}

type ContentBase = {
  /** Preview-only opt-in for one explicitly marked test item. Never use as a backend ID. */
  localQaProjection?: { publicId: string; knownZeros: ('calories' | 'protein' | 'carbs' | 'fat')[] }
  /** Optional per-field unknowns on explicitly synthetic preview fixtures only. */
  parityUnknownNutrition?: ('calories' | 'protein' | 'carbs' | 'fat')[]
  id: string
  status: ContentStatus
  author: string
  createdAt: string
  updatedAt: string
  /** Set on reject; surfaced on the item, cleared on resubmit. */
  rejectionReason?: string
  /** When it was last sent for review — waiting time, not creation age. */
  submittedAt?: string
  /** Set when the item came from an import job (A-06). */
  sourceJobId?: string
  /** Local Studio card that supplied this reviewed snapshot. */
  studioCardId?: string
  studioSnapshot?: Pick<import("@/studio/types").ConsumerCard, "ingredients" | "totals" | "dietary_tags" | "why_it_works" | "goal_benefits" | "fast_hack_order">
}

/** D-5: one union with a `kind` discriminator — recipes, hacks and
 * restaurants share one lifecycle and differ only in payload. */
export type ContentItem =
  | (ContentBase & { kind: 'recipe'; payload: Recipe })
  | (ContentBase & { kind: 'hack'; payload: FastHack })
  | (ContentBase & { kind: 'restaurant'; payload: Restaurant })

export type ContentKind = ContentItem['kind']

/** Legal transitions. Anything absent here is rejected by the reducer, so
 * an illegal transition fails a test rather than reaching the UI. */
export const LEGAL_TRANSITIONS: Record<ContentStatus, ContentStatus[]> = {
  draft: ['in_review'],
  in_review: ['approved', 'draft'], // approve, or reject back to draft
  approved: ['published'],
  published: ['unpublished'],
  unpublished: ['published'],
}

export const isLegalTransition = (from: ContentStatus, to: ContentStatus): boolean =>
  LEGAL_TRANSITIONS[from]?.includes(to) ?? false

/** FR-45 — controls a role may not use are absent, not disabled. */
export const ROLE_CAPABILITIES: Record<Role, ContentStatus[]> = {
  editor: ['draft', 'in_review'],
  admin: ['draft', 'in_review', 'approved', 'published', 'unpublished'],
}

export const canRoleTransitionTo = (role: Role, to: ContentStatus): boolean =>
  ROLE_CAPABILITIES[role].includes(to)

/**
 * Which statuses at least one of these items can legally reach.
 *
 * Bulk controls used to offer `published` / `unpublished` unconditionally.
 * The reducer rejects an illegal move by throwing *inside* its `map`, so a
 * selection containing one draft did not just fail for that draft — the
 * whole batch was discarded, from an event handler, with nothing on screen
 * to say so. Offering only reachable targets is what stops that being
 * possible, rather than reporting it after the fact.
 */
export function legalTargetsFor(items: ContentItem[]): ContentStatus[] {
  const targets = new Set<ContentStatus>()
  for (const item of items) for (const to of LEGAL_TRANSITIONS[item.status]) targets.add(to)
  return [...targets]
}

/** Split a set by whether each item can actually make the move — so a mixed
 * selection applies what it can and can say exactly what it skipped. */
export function partitionByTransition(
  items: ContentItem[],
  to: ContentStatus,
): { legal: ContentItem[]; blocked: ContentItem[] } {
  const legal: ContentItem[] = []
  const blocked: ContentItem[] = []
  for (const item of items) (isLegalTransition(item.status, to) ? legal : blocked).push(item)
  return { legal, blocked }
}

/** Human wording for a status, shared by the pills and the bulk controls. */
export const STATUS_LABEL: Record<ContentStatus, string> = {
  draft: 'Draft',
  in_review: 'In review',
  approved: 'Approved',
  published: 'Published',
  unpublished: 'Unpublished',
}
