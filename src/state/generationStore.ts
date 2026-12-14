import { useSyncExternalStore } from 'react'
import {
  LEGAL_GEN_TRANSITIONS,
  VARIANTS_PER_RUN,
  isLegalGenTransition,
  type GenStatus,
  type GenerationJob,
} from '@/models/generation'
import type { Asset, AssetId, ImageSource, TemplateId } from '@/models/asset'
import type { ContentKind } from '@/models/content'
import { addAsset, assetById, collectProvisional, getAssets, removeAssets } from '@/state/assetStore'
import { hasRoomFor, byteStore } from '@/lib/assetBytes'
import { providerFor, type StudioOutput } from '@/lib/imageProvider'
import { containsBrand } from '@/lib/prompt'
import { getSettings } from '@/state/settingsStore'

/**
 * Generation jobs. Mirrors `ingestionStore` deliberately — same problem
 * shape, same solution, rather than a second pattern for one problem.
 */

const STORAGE_KEY = 'forkthis-admin:generation'

/** How long, and how many, unused photo sets a dish keeps across a reload or a visit away. */
export const KEEP_SETS_FOR_MS = 24 * 60 * 60 * 1000
export const MAX_KEPT_SETS_PER_DISH = 6

/** Only a set made for a dish can be found again, and only while it is recent. */
const isKeepable = (job: GenerationJob, now: number): boolean =>
  !!job.itemId && now - new Date(job.updatedAt).getTime() < KEEP_SETS_FOR_MS

export class IllegalGenTransitionError extends Error {}
export class BrandLeakError extends Error {}
export class MissingReferenceError extends Error {}

/** References: max 3 per run, per IMAGE-GENERATION-SPEC §19.4. */
export const MAX_REFERENCES = 3

/** Ceiling on billable runs, per ENGINEERING-PLAN §7.3 ("cost bounded per
 * run and monitored"). A ceiling that refuses is worth more than a figure
 * that warns — which is what the removed budget setting was. */
export const MAX_BILLABLE_RUNS_PER_SESSION = 20
const USAGE_KEY = 'forkthis-admin:generation-usage'
const today = () => new Date().toISOString().slice(0, 10)

/** Counted per day in this browser, so a reload does not reset it. Not a server-side spending limit. */
function billableRunsToday(): number {
  try {
    const stored = JSON.parse(localStorage.getItem(USAGE_KEY) ?? 'null') as { day: string; runs: number } | null
    return stored?.day === today() ? stored.runs : 0
  } catch { return 0 }
}
function countBillableRun(): void {
  try { localStorage.setItem(USAGE_KEY, JSON.stringify({ day: today(), runs: billableRunsToday() + 1 })) } catch { /* session-only */ }
}

let jobs: GenerationJob[] = readInitial()
const listeners = new Set<() => void>()

function readInitial(): GenerationJob[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) return JSON.parse(stored) as GenerationJob[]
  } catch {
    /* fall through */
  }
  return []
}

function persist(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(jobs))
  } catch {
    /* session-only */
  }
}

const notify = (): void => {
  for (const l of listeners) l()
}

function transition(job: GenerationJob, to: GenStatus, extra: Partial<GenerationJob> = {}): GenerationJob {
  if (!isLegalGenTransition(job.status, to)) {
    throw new IllegalGenTransitionError(`Cannot move job from ${job.status} to ${to}`)
  }
  return { ...job, status: to, updatedAt: new Date().toISOString(), ...extra }
}

function update(id: string, fn: (job: GenerationJob) => GenerationJob): void {
  jobs = jobs.map((j) => (j.id === id ? fn(j) : j))
  persist()
  notify()
}

export const getJobs = (): GenerationJob[] => jobs
export const jobById = (id: string): GenerationJob | undefined => jobs.find((j) => j.id === id)

const newId = (prefix: string): string =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`

export type StartRun = {
  brief?: unknown
  studio?: StudioOutput
  itemId?: string
  kind: ContentKind
  template: TemplateId
  slots: Record<string, string>
  prompt: string
  /** Every seeded restaurant name, so the guard can refuse a prompt that
   * still carries one. */
  brandNames: string[]
  /** Library metadata — kind, category, restaurant. Never part of the
   * prompt; see `tagsForItem`. */
  tags: string[]
  createdBy: string
  seed?: number
  referenceIds?: AssetId[]
}

/**
 * Run a generation end to end.
 *
 * The ordering here is the whole point. Assets are written **only after**
 * the move to `ready` succeeds, and every failure path removes whatever was
 * partially written. `commitJob` in the ingestion store once dispatched a
 * content item before checking whether the transition was legal, and an
 * illegal one left an orphan draft behind; the equivalent here is worse —
 * blobs in IndexedDB that nothing references and the library never shows,
 * so the leak is invisible as well as permanent.
 */
export async function startRun(input: StartRun, signal?: AbortSignal): Promise<string> {
  // Refuse before spending anything, not after four images exist.
  const leak = containsBrand(input.prompt, input.brandNames)
  if (leak) {
    throw new BrandLeakError(
      `The prompt still names ${leak}. A brand name must be replaced by its cuisine before generating.`,
    )
  }

  const provider = providerFor()
  if (provider.billable && billableRunsToday() >= MAX_BILLABLE_RUNS_PER_SESSION) {
    throw new Error(
      `Today’s limit of ${MAX_BILLABLE_RUNS_PER_SESSION} image runs is used up. Try again tomorrow.`,
    )
  }

  const requestKey = JSON.stringify([input.itemId ?? '', input.prompt, input.referenceIds ?? [], input.studio])
  if (jobs.some(job => job.requestKey === requestKey && (job.status === 'queued' || job.status === 'generating'))) {
    throw new Error('These options are already being made. Wait for them to finish.')
  }

  const referenceIds = input.referenceIds ?? []
  if (referenceIds.length > MAX_REFERENCES) {
    throw new Error(`Use at most ${MAX_REFERENCES} reference images.`)
  }
  // Loaded before anything is created or spent, like the brand guard: a
  // run that cannot send what it was asked to match must not start.
  const references = []
  for (const refId of referenceIds) {
    const blob = await byteStore().get(refId)
    if (!blob) {
      throw new MissingReferenceError('A reference image is no longer available. Remove it and try again.')
    }
    references.push({ blob, mime: assetById(refId)?.mime ?? blob.type })
  }

  const now = new Date().toISOString()
  const seed = input.seed ?? Math.floor(Math.random() * 1_000_000)
  const job: GenerationJob = {
    id: newId('gen'),
    itemId: input.itemId,
    kind: input.kind,
    template: input.template,
    slots: input.slots,
    prompt: input.prompt,
    status: 'queued',
    requestKey,
    ...(input.brief ? { brief: input.brief } : {}),
    ...(input.studio ? { studio: input.studio } : {}),
    seed,
    variantIds: [],
    createdAt: now,
    updatedAt: now,
    ...(referenceIds.length > 0 ? { referenceIds } : {}),
  }
  jobs = [job, ...jobs]
  persist()
  notify()

  const written: AssetId[] = []
  try {
    update(job.id, (j) => transition(j, 'generating'))

    // ~1MB of headroom per variant — refuse a run that cannot be kept
    // rather than generating four images and discovering the quota after.
    if (!(await hasRoomFor(VARIANTS_PER_RUN * 1_000_000))) {
      throw new Error('Not enough image storage to keep a run of four.')
    }

    const images = await provider.generate(
      { prompt: input.prompt, count: VARIANTS_PER_RUN, seed, studio: input.studio, references: references.length > 0 ? references : undefined },
      signal,
    )
    if (provider.billable) countBillableRun()

    const model = provider.billable ? getSettings().imageModel : 'mock'
    for (const image of images) {
      const asset: Asset = {
        id: newId('asset'),
        state: 'provisional',
        alt: '',
        mime: image.mime,
        width: image.width,
        height: image.height,
        bytes: image.blob.size,
      ...(typeof image.whiteEdgeVerified === 'boolean' ? { whiteEdgeVerified: image.whiteEdgeVerified } : {}),
        imageSource: {
          kind: 'generated',
          prompt: input.prompt,
          template: input.template,
          model: image.model ?? model,
          seed: image.seed,
          ...(referenceIds.length > 0 ? { referenceIds } : {}),
        } satisfies ImageSource,
        tags: input.tags,
        createdAt: new Date().toISOString(),
        createdBy: input.createdBy,
      }
      await addAsset(asset, image.blob)
      written.push(asset.id)
    }

    update(job.id, (j) => transition(j, 'ready', { variantIds: written }))
    return job.id
  } catch (error) {
    // Nothing partially written survives a failure — see the note above.
    await removeAssets(written)
    const reason =
      error instanceof DOMException && error.name === 'AbortError'
        ? 'Cancelled before the images arrived.'
        : error instanceof Error
          ? error.message
          : 'Generation failed.'
    update(job.id, (j) =>
      isLegalGenTransition(j.status, 'failed')
        ? transition(j, 'failed', { failureReason: reason, variantIds: [] })
        : j,
    )
    throw error
  }
}

/**
 * Make one more option for a run that came back with fewer than four, and
 * leave the ones already there exactly as they are. The new image takes the
 * next free place, so "Retry this option" never reshuffles or re-bills the
 * three that succeeded.
 */
export async function retryMissingVariant(jobId: string, signal?: AbortSignal): Promise<void> {
  const job = jobById(jobId)
  if (!job || job.status !== 'ready') throw new Error('This set of options is no longer available.')
  if (job.variantIds.length >= VARIANTS_PER_RUN) return
  const provider = providerFor()
  if (provider.billable && billableRunsToday() >= MAX_BILLABLE_RUNS_PER_SESSION) {
    throw new Error(`Today’s limit of ${MAX_BILLABLE_RUNS_PER_SESSION} image runs is used up. Try again tomorrow.`)
  }
  const references = []
  for (const refId of job.referenceIds ?? []) {
    const blob = await byteStore().get(refId)
    if (!blob) throw new MissingReferenceError('A reference image is no longer available. Remove it and try again.')
    references.push({ blob, mime: assetById(refId)?.mime ?? blob.type })
  }
  const first = assetById(job.variantIds[0])
  const [image] = await provider.generate(
    { prompt: job.prompt, count: 1, studio: job.studio, seed: job.seed + 100 + job.variantIds.length, references: references.length > 0 ? references : undefined },
    signal,
  )
  if (!image) throw new Error('No image came back. Try again.')
  if (provider.billable) countBillableRun()
  const asset: Asset = {
    id: newId('asset'),
    state: 'provisional',
    alt: '',
    mime: image.mime,
    width: image.width,
    height: image.height,
    bytes: image.blob.size,
      ...(typeof image.whiteEdgeVerified === 'boolean' ? { whiteEdgeVerified: image.whiteEdgeVerified } : {}),
    imageSource: {
      kind: 'generated',
      prompt: job.prompt,
      template: job.template,
      model: image.model ?? (provider.billable ? getSettings().imageModel : 'mock'),
      seed: image.seed,
      ...(job.referenceIds?.length ? { referenceIds: job.referenceIds } : {}),
    } satisfies ImageSource,
    tags: first?.tags ?? [],
    createdAt: new Date().toISOString(),
    createdBy: first?.createdBy ?? 'admin.user',
  }
  await addAsset(asset, image.blob)
  update(jobId, (j) => ({ ...j, variantIds: [...j.variantIds, asset.id], updatedAt: new Date().toISOString() }))
}

/** Take one variant into the library and drop the rest. A partially adopted
 * run is not a state the model allows.
 *
 * `keepIds` are variants already promoted elsewhere — the studio promotes a
 * variant used as a reference — and must not be removed with the rest, or
 * the reference's bytes vanish. */
export async function adoptVariant(
  jobId: string,
  assetId: AssetId,
  keepIds: AssetId[] = [],
): Promise<void> {
  const job = jobById(jobId)
  if (!job) return
  if (!job.variantIds.includes(assetId)) {
    throw new IllegalGenTransitionError('That variant does not belong to this run')
  }
  update(jobId, (j) => transition(j, 'adopted', { adoptedId: assetId }))
  await removeAssets(job.variantIds.filter((id) => id !== assetId && !keepIds.includes(id)))
}

/** Throw the whole run away. */
export async function discardRun(jobId: string): Promise<void> {
  await discardRunExcept(jobId, [])
}

/** Throw the run away but keep `keepIds` — variants promoted to the library
 * (as references) before the run ended. */
export async function discardRunExcept(jobId: string, keepIds: AssetId[]): Promise<void> {
  const job = jobById(jobId)
  if (!job) return
  update(jobId, (j) => (isLegalGenTransition(j.status, 'discarded') ? transition(j, 'discarded') : j))
  await removeAssets(job.variantIds.filter((id) => !keepIds.includes(id)))
}

/**
 * Called once at load. A reload during `queued` or `generating` leaves a job
 * that will never move again — `ingestionStore` needed the same repair, for
 * the same reason.
 *
 * A `ready` run is stranded too. Runs belong to the studio session that
 * started them (`GenerationStudio` discards them on unmount), and after a
 * reload no studio owns one — so a tab close or crash would otherwise leave
 * up to four blobs per run that nothing can reach *and* that the collector
 * below was told to keep. Discarded here, then every provisional asset goes.
 */
export async function resumeInterrupted(now = Date.now()): Promise<void> {
  jobs = jobs.map((j) =>
    j.status === 'queued' || j.status === 'generating'
      ? {
          ...j,
          status: 'failed',
          updatedAt: new Date().toISOString(),
          failureReason: 'Interrupted by a reload before the images arrived.',
          variantIds: [],
        }
      : j.status === 'ready' && !isKeepable(j, now)
        ? transition(j, 'discarded')
        : j,
  )
  // A dish keeps only its newest few sets, so reopening never hoards storage.
  const perDish = new Map<string, number>()
  jobs = jobs.map((j) => {
    if (j.status !== 'ready' || !j.itemId) return j
    const count = (perDish.get(j.itemId) ?? 0) + 1
    perDish.set(j.itemId, count)
    return count > MAX_KEPT_SETS_PER_DISH ? transition(j, 'discarded') : j
  })
  persist()
  notify()

  // Only runs that are still kept own their variants; everything else is storage nobody can reach.
  await collectProvisional(heldAssetIds())
}

/* Repaired at module load, exactly as `ingestionStore` does it — a job left
 * mid-flight by a reload will never move again on its own, and its variants
 * are unreachable storage until collected. Fire-and-forget: nothing renders
 * before it, and a failure here must not stop the console loading. */
void resumeInterrupted().catch(() => {})

/** Which assets a live run still owns — used by the collector. */
export const heldAssetIds = (): Set<AssetId> =>
  new Set(jobs.filter((j) => j.status === 'ready').flatMap((j) => j.variantIds))

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useGenerationJobs(): GenerationJob[] {
  return useSyncExternalStore(subscribe, getJobs)
}

/** Test-only. */
export function resetGenerationForTests(seed: GenerationJob[] = []): void {
  jobs = seed
  try { localStorage.removeItem(USAGE_KEY) } catch { /* nothing stored */ }
  persist()
  notify()
}

export { LEGAL_GEN_TRANSITIONS, getAssets }
