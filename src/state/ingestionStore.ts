import { useSyncExternalStore } from 'react'
import { isLegalJobTransition } from '@/models/ingestion'
import type { ExtractionStage, ImportJob, JobStatus } from '@/models/ingestion'
import { FAILURE_COPY } from '@/models/ingestion'
import type { ContentKind } from '@/models/content'
import { extractFields, failureFor, pageCountFor } from '@/lib/extractor'
import { dispatchContent } from '@/state/contentStore'
import { blankItemFor } from '@/lib/blankItem'
import { getSettings } from '@/state/settingsStore'

/** D-11: import jobs are a separate store from content — one reducer
 * swallowing both domains is how this becomes unmaintainable. Mirrors
 * contentStore.ts's shape (single dispatch entry point, its own
 * localStorage key, useSyncExternalStore) rather than inventing a second
 * pattern for the same kind of problem. */

const STORAGE_KEY = 'forkthis-admin:ingestion'

export class IllegalJobTransitionError extends Error {}

function readInitial(): ImportJob[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) return JSON.parse(stored) as ImportJob[]
  } catch {
    /* fall through to empty */
  }
  return []
}

let jobs: ImportJob[] = readInitial()
const listeners = new Set<() => void>()

function persist(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(jobs))
  } catch {
    /* localStorage unavailable — state still works for this tab session */
  }
}

function notify(): void {
  for (const listener of listeners) listener()
}

function transitionJob(job: ImportJob, to: JobStatus, extra: Partial<ImportJob> = {}): ImportJob {
  if (!isLegalJobTransition(job.status, to)) {
    throw new IllegalJobTransitionError(`Cannot move job from ${job.status} to ${to}`)
  }
  return { ...job, status: to, updatedAt: new Date().toISOString(), ...extra }
}

function updateJob(id: string, fn: (job: ImportJob) => ImportJob): void {
  jobs = jobs.map((j) => (j.id === id ? fn(j) : j))
  persist()
  notify()
}

/** Queues one job per file and kicks off the queued->extracting->extracted
 * (or ->failed) sequence on a timer, so the states are genuinely traversed
 * rather than the job just appearing pre-extracted. Only the filename is
 * persisted — a `File` object can't survive localStorage, and the mock
 * extractor only ever reads the name anyway. */
export function enqueueImport(fileName: string, kind: ContentKind): string {
  const now = new Date().toISOString()
  const job: ImportJob = {
    id: `job_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    fileName,
    kind,
    status: 'queued',
    createdAt: now,
    updatedAt: now,
    extractedFields: [],
    committedItemIds: [],
  }
  jobs = [job, ...jobs]
  persist()
  notify()
  runExtraction(job.id, fileName, kind)
  return job.id
}

/** Real files remain in memory only; interrupted imports must be reselected. */
export function enqueueFileImport(file: File, kind: ContentKind): string {
  const now = new Date().toISOString()
  const id = `job_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
  jobs = [{ id, fileName: file.name, kind, realFile: true, status: 'extracting', createdAt: now, updatedAt: now, extractedFields: [], committedItemIds: [], stage: 'reading' }, ...jobs]
  persist()
  notify()
  void import('@/lib/documentReader').then(({ readDocument }) => readDocument(file, kind, (progress, stage) => {
    updateJob(id, (job) => job.status === 'extracting' ? { ...job, progress, stage } : job)
  })).then(({ candidates, pages }) => {
    updateJob(id, (job) => job.status === 'extracting' ? transitionJob(job, 'extracted', { candidates, extractedFields: [], pageCount: pages, stage: undefined, progress: 1 }) : job)
  }).catch((error: unknown) => {
    updateJob(id, (job) => job.status === 'extracting' ? transitionJob(job, 'failed', { failureReason: error instanceof Error ? error.message : 'Could not read the file. Please try again.', stage: undefined }) : job)
  })
  return id
}

export function updateCandidate(id: string, candidateId: string, patch: { selected?: boolean; field?: string; value?: string }): void {
  updateJob(id, (job) => job.status !== 'extracted' ? job : ({ ...job, updatedAt: new Date().toISOString(), candidates: job.candidates?.map((candidate) => candidate.id !== candidateId ? candidate : {
    ...candidate,
    selected: patch.selected ?? candidate.selected,
    fields: patch.field === undefined ? candidate.fields : candidate.fields.map((field) => field.field === patch.field ? { ...field, value: patch.value ?? '', confidence: 1 } : field),
  }) }))
}

/** Give the reviewer a way to recover when a document has no clear boundary. */
export function addCandidate(id: string, candidateId: string): void {
  updateJob(id, (job) => {
    if (job.status !== 'extracted' || !job.candidates) return job
    const source = job.candidates.find((candidate) => candidate.id === candidateId)
    if (!source) return job
    return { ...job, updatedAt: new Date().toISOString(), candidates: [...job.candidates, {
      id: `candidate-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      selected: true,
      sourcePage: source.sourcePage,
      sourceText: source.sourceText,
      fields: source.fields.map((field) => ({ ...field, value: '', confidence: 0, snippet: undefined })),
    }] }
  })
}

/**
 * The staged run.
 *
 * A single spinner cannot tell a big file from a stuck one, so extraction
 * walks the three stages a real pipeline has and reports which one it is on
 * plus a fraction across the whole run. Stage durations scale with the page
 * count, so a 14-page menu visibly takes longer than a one-page recipe —
 * which is what makes the progress legible rather than decorative.
 */
/** The longest an extraction can take, whatever the page count. Exported so
 * tests can drain the queue without re-deriving the schedule. */
export const EXTRACTION_MAX_MS = 4500

const STAGES: { stage: ExtractionStage; share: number }[] = [
  { stage: 'reading', share: 0.25 },
  { stage: 'recognising', share: 0.5 },
  { stage: 'mapping', share: 0.25 },
]

/** Timers in flight per job, so a removed job stops advancing. */
const timers = new Map<string, ReturnType<typeof setTimeout>[]>()

function clearTimers(id: string): void {
  for (const t of timers.get(id) ?? []) clearTimeout(t)
  timers.delete(id)
}

function schedule(id: string, ms: number, fn: () => void): void {
  const t = setTimeout(fn, ms)
  timers.set(id, [...(timers.get(id) ?? []), t])
}

function runExtraction(id: string, fileName: string, kind: ContentKind): void {
  clearTimers(id)
  const pages = pageCountFor(fileName)
  /* Roughly 90ms a page on top of a fixed cost, capped so a long document
     does not make the demo unwatchable. */
  const total = Math.min(EXTRACTION_MAX_MS - 300, 700 + pages * 90)

  schedule(id, 120, () => {
    updateJob(id, (j) =>
      j.status === 'queued'
        ? { ...transitionJob(j, 'extracting'), pageCount: pages, stage: 'reading', progress: 0 }
        : j,
    )
  })

  let elapsed = 120
  let done = 0
  for (const { stage, share } of STAGES) {
    const span = total * share
    /* Four ticks a stage: enough for the bar to move continuously without
       a timer per frame. */
    for (let step = 1; step <= 4; step++) {
      const at = elapsed + (span * step) / 4
      const progress = done + (share * step) / 4
      schedule(id, at, () => {
        updateJob(id, (j) => (j.status === 'extracting' ? { ...j, stage, progress } : j))
      })
    }
    elapsed += span
    done += share
  }

  schedule(id, elapsed + 80, () => {
    clearTimers(id)
    finishExtraction(id, fileName, kind)
  })
}

function finishExtraction(id: string, fileName: string, kind: ContentKind): void {
  const failure = failureFor(fileName)
  if (failure) {
    const { reason, fix } = FAILURE_COPY[failure]
    updateJob(id, (j) =>
      j.status === 'extracting'
        ? {
            ...transitionJob(j, 'failed', {
              failureReason: `${reason} ${fix}`,
              failureKind: failure,
            }),
            stage: undefined,
            progress: undefined,
          }
        : j,
    )
    return
  }
  updateJob(id, (j) =>
    j.status === 'extracting'
      ? {
          ...transitionJob(j, 'extracted', { extractedFields: extractFields(fileName, kind) }),
          stage: undefined,
          progress: 1,
        }
      : j,
  )
}

/**
 * The extraction sequence lives in page timers, but the job lives in
 * localStorage — so a reload mid-extraction used to strand the job in
 * `queued` or `extracting` with nothing left to advance it, forever.
 *
 * On load, restart whatever was in flight. Safe to re-run: the extractor is
 * deterministic on the filename (so a resumed job yields exactly what the
 * interrupted one would have), and every transition is guarded on the
 * status it expects.
 */
export function resumeInterrupted(): void {
  for (const job of jobs) {
    if (job.realFile && (job.status === 'queued' || job.status === 'extracting')) updateJob(job.id, (j) => transitionJob(j, 'failed', { failureReason: 'Import was interrupted. Please select the file again.', stage: undefined }))
    else if (job.status === 'queued') runExtraction(job.id, job.fileName, job.kind)
    else if (job.status === 'extracting') finishExtraction(job.id, job.fileName, job.kind)
  }
}

resumeInterrupted()

/** The operator corrects a low-confidence extraction before committing.
 * Corrections land on the job itself rather than in screen state, so what
 * gets committed is exactly what was reviewed — and a reload mid-review
 * doesn't silently revert to the machine's guess. Correcting sets
 * confidence to 1: a human typed it. */
export function updateExtractedField(jobId: string, field: string, value: string): void {
  updateJob(jobId, (j) => ({
    ...j,
    updatedAt: new Date().toISOString(),
    extractedFields: j.extractedFields.map((f) =>
      f.field === field ? { ...f, value, confidence: 1 } : f,
    ),
  }))
}

export function markReviewed(id: string): void {
  updateJob(id, (j) => {
    if (j.candidates) {
      const selected = j.candidates.filter((candidate) => candidate.selected)
      const titleKey = j.kind === 'restaurant' ? 'name' : 'title'
      if (!selected.length || selected.some((candidate) => !candidate.fields.find((field) => field.field === titleKey)?.value.trim())) {
        throw new Error('Select at least one item and give each selected item a title.')
      }
    }
    return transitionJob(j, 'reviewed')
  })
}

/** FR-43: imported content enters at `draft` like anything hand-authored
 * and goes through the same review — nothing reaches the catalogue by
 * import alone. This is the one place `sourceJobId` gets set. */
export function commitJob(id: string, author: string): string[] {
  const job = jobs.find((j) => j.id === id)
  if (!job) return []
  // Check the transition BEFORE creating anything. Dispatching first and
  // transitioning after would leave an orphan draft behind whenever the
  // commit is illegal — a content item with a sourceJobId pointing at a job
  // that never committed.
  if (!isLegalJobTransition(job.status, 'committed')) {
    throw new IllegalJobTransitionError(`Cannot move job from ${job.status} to committed`)
  }
  // Imported drafts start from the same configured default as a
  // hand-authored one — an extracted `category` field overwrites it below.
  const groups = job.candidates ? job.candidates.filter((candidate) => candidate.selected).map((candidate) => candidate.fields) : [job.extractedFields]
  if (!groups.length) throw new Error('Select at least one item to create a draft.')
  const ids: string[] = []
  for (const fields of groups) {
    const item = blankItemFor(job.kind, author, getSettings().defaultCategory)
    const committed = { ...applyExtractedFields(item, fields), sourceJobId: job.id }
    dispatchContent({ type: 'save', item: committed })
    ids.push(committed.id)
  }
  updateJob(id, (j) => transitionJob(j, 'committed', { committedItemIds: ids }))
  return ids
}

function applyExtractedFields<T extends { payload: Record<string, unknown> }>(
  item: T,
  fields: { field: string; value: string }[],
): T {
  const patch: Record<string, unknown> = {}
  for (const f of fields) {
    if (['calories', 'protein', 'carbs', 'fat'].includes(f.field)) {
      const value = Number(f.value)
      if (f.value.trim() && Number.isFinite(value) && value >= 0) patch[f.field] = value
    } else if (['ingredients', 'steps'].includes(f.field)) {
      patch[f.field] = f.value.split('\n').map((line) => line.trim()).filter(Boolean)
    } else if (['title', 'name', 'description', 'cuisine', 'location', 'hours', 'restaurant', 'time', 'difficulty', 'category'].includes(f.field)) patch[f.field] = f.value
  }
  return { ...item, payload: { ...item.payload, ...patch } }
}

export function getJobs(): ImportJob[] {
  return jobs
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useIngestionJobs(): ImportJob[] {
  return useSyncExternalStore(subscribe, getJobs)
}

/** Test-only: restore a clean, deterministic slate between tests. */
export function resetIngestionStoreForTests(seed: ImportJob[] = []): void {
  jobs = seed
  persist()
  notify()
}
