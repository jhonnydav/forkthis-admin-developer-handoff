import type { AssetId, TemplateId } from '@/models/asset'
import type { StudioOutput } from '@/lib/imageProvider/types'
import type { ContentKind } from '@/models/content'

/**
 * The generation job, modelled on `models/ingestion.ts`.
 *
 * Same problem shape — an async operation with states a person watches — so
 * the same solution, rather than a second pattern for one problem.
 */
export type GenStatus = 'queued' | 'generating' | 'ready' | 'adopted' | 'discarded' | 'failed'

export const LEGAL_GEN_TRANSITIONS: Record<GenStatus, GenStatus[]> = {
  queued: ['generating', 'failed'],
  generating: ['ready', 'failed'],
  // Terminal either way: a variant is taken, or the run is thrown away.
  ready: ['adopted', 'discarded'],
  adopted: [],
  discarded: [],
  failed: [],
}

export const isLegalGenTransition = (from: GenStatus, to: GenStatus): boolean =>
  LEGAL_GEN_TRANSITIONS[from]?.includes(to) ?? false

/** How many variants one run produces. Four because a single generation is
 * rarely right, and choosing beats re-rolling blind. */
export const VARIANTS_PER_RUN = 4

export type GenerationJob = {
  id: string
  /** Absent when generating from the library rather than from an item. */
  itemId?: string
  kind: ContentKind
  template: TemplateId
  slots: Record<string, string>
  /** The composed prompt, stored as the audit trail for what was asked. */
  prompt: string
  status: GenStatus
  seed: number
  /** Four, populated at `ready` — never before. */
  variantIds: AssetId[]
  /** References passed to the provider for this run (max 3). */
  referenceIds?: AssetId[]
  studio?: StudioOutput
  adoptedId?: AssetId
  /** The checked brief this run was made from. */
  brief?: unknown
  /** Same request while it is still being made: refuse a second charge. */
  requestKey?: string
  /** Reported by the HTTP provider only; the mock costs nothing. */
  costUsd?: number
  createdAt: string
  updatedAt: string
  failureReason?: string
}

export const isTerminal = (s: GenStatus): boolean => LEGAL_GEN_TRANSITIONS[s].length === 0
