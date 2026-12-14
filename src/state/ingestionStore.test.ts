import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  commitJob,
  enqueueImport,
  getJobs,
  IllegalJobTransitionError,
  markReviewed,
  resetIngestionStoreForTests,
  resumeInterrupted,
  updateExtractedField,
  updateCandidate,
  EXTRACTION_MAX_MS,
} from '@/state/ingestionStore'
import { getContentItems, resetContentStoreForTests } from '@/state/contentStore'
import { isLegalJobTransition } from '@/models/ingestion'
import type { JobStatus } from '@/models/ingestion'

/** The extraction sequence runs on timers so the states are genuinely
 * traversed rather than the job appearing pre-extracted. Fake timers let a
 * test watch each hop instead of waiting 1.5s for it. */
/**
 * Drain the whole staged extraction.
 *
 * Deliberately not a pair of exact waits. Extraction now walks three stages
 * whose durations scale with the file's page count, so a test that advanced
 * by two fixed numbers was asserting the schedule rather than the state
 * machine — and broke the moment the schedule changed. `EXTRACTION_MAX_MS`
 * is the cap the store guarantees, so overshooting it is always enough.
 */
function runExtractionTimers() {
  vi.advanceTimersByTime(EXTRACTION_MAX_MS + 500)
}

describe('ingestion job state machine', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    resetIngestionStoreForTests()
    resetContentStoreForTests()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('traverses queued -> extracting -> extracted', () => {
    const id = enqueueImport('chicken-bowl.pdf', 'recipe')
    const job = () => getJobs().find((j) => j.id === id)
    expect(job()?.status).toBe('queued')

    vi.advanceTimersByTime(200)
    expect(job()?.status).toBe('extracting')
    // Reading is the first stage, and the page count is known by then —
    // that is what the "Reading pages" loader reports.
    expect(job()?.stage).toBe('reading')
    expect(job()?.pageCount).toBeGreaterThan(0)

    runExtractionTimers()
    expect(job()?.status).toBe('extracted')
    // The live fields are cleared on exit, so a finished row cannot sit
    // there showing a stale stage.
    expect(job()?.stage).toBeUndefined()
  })

  it('advances through every stage in order while extracting', () => {
    const id = enqueueImport('chicken-bowl.pdf', 'recipe')
    const seen: string[] = []
    for (let t = 0; t < EXTRACTION_MAX_MS; t += 100) {
      vi.advanceTimersByTime(100)
      const s = getJobs().find((j) => j.id === id)?.stage
      if (s && seen[seen.length - 1] !== s) seen.push(s)
    }
    expect(seen).toEqual(['reading', 'recognising', 'mapping'])
  })

  it('reports a distinct failure for a scan, not a generic one', () => {
    // Three failures exist because they need three different fixes; a scan
    // needs OCR, where a corrupt file needs re-exporting.
    const id = enqueueImport('scan-of-menu.pdf', 'restaurant')
    runExtractionTimers()
    const job = getJobs().find((j) => j.id === id)
    expect(job?.status).toBe('failed')
    expect(job?.failureKind).toBe('no-text-layer')
    expect(job?.failureReason).toMatch(/OCR/i)
  })

  it('routes a failing file to failed with a reason, not to extracted', () => {
    const id = enqueueImport('will-fail.pdf', 'recipe')
    runExtractionTimers()

    const job = getJobs().find((j) => j.id === id)
    expect(job?.status).toBe('failed')
    expect(job?.failureReason).toBeTruthy()
    expect(job?.extractedFields).toHaveLength(0)
  })

  it('rejects an illegal transition rather than silently allowing it', () => {
    const id = enqueueImport('chicken-bowl.pdf', 'recipe')
    runExtractionTimers()
    // extracted -> committed skips `reviewed`: the human gate is the point.
    expect(() => commitJob(id, 'maria.chen')).toThrow(IllegalJobTransitionError)
    // And it must not have half-committed on the way out.
    expect(getContentItems().filter((i) => i.sourceJobId === id)).toHaveLength(0)
  })

  it('resumes a job stranded mid-extraction by a reload', () => {
    // What localStorage looks like when the tab closed during extraction:
    // the job persisted, the timer that would have advanced it did not.
    resetIngestionStoreForTests([
      {
        id: 'job_stranded',
        fileName: 'chicken-bowl.pdf',
        kind: 'recipe',
        status: 'extracting',
        createdAt: '2026-09-05T00:00:00.000Z',
        updatedAt: '2026-09-05T00:00:00.000Z',
        extractedFields: [],
        committedItemIds: [],
      },
    ])
    expect(getJobs()[0].status).toBe('extracting')

    resumeInterrupted()
    vi.advanceTimersByTime(900)

    const job = getJobs()[0]
    expect(job.status).toBe('extracted')
    expect(job.extractedFields.length).toBeGreaterThan(0)
  })

  it('has no transition out of a terminal state', () => {
    const terminal: JobStatus[] = ['committed', 'failed']
    const all: JobStatus[] = ['queued', 'extracting', 'extracted', 'reviewed', 'committed', 'failed']
    for (const from of terminal) {
      for (const to of all) expect(isLegalJobTransition(from, to)).toBe(false)
    }
  })
})

describe('import commits to draft (FR-43)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    resetIngestionStoreForTests()
    resetContentStoreForTests()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('creates a draft item carrying sourceJobId — never a published one', () => {
    const id = enqueueImport('chicken-bowl.pdf', 'recipe')
    runExtractionTimers()
    markReviewed(id)

    const before = getContentItems().length
    const [itemId] = commitJob(id, 'maria.chen')

    const items = getContentItems()
    expect(items).toHaveLength(before + 1)

    const created = items.find((i) => i.id === itemId)
    expect(created?.status).toBe('draft')
    expect(created?.sourceJobId).toBe(id)
    expect(created?.author).toBe('maria.chen')
  })

  it('creates only selected candidates and preserves independently edited fields', () => {
    const fields = (title: string) => [{ field: 'title', value: title, confidence: 0.5 }, { field: 'ingredients', value: 'Beans\nRice', confidence: 0.5 }]
    resetIngestionStoreForTests([{ id: 'real', fileName: 'recipes.pdf', kind: 'recipe', realFile: true, status: 'extracted', createdAt: '2026-01-01', updatedAt: '2026-01-01', extractedFields: [], committedItemIds: [], candidates: [
      { id: 'one', selected: true, sourcePage: 1, sourceText: 'Soup', fields: fields('Soup') },
      { id: 'two', selected: true, sourcePage: 2, sourceText: 'Salad', fields: fields('Salad') },
    ] }])
    updateCandidate('real', 'one', { field: 'title', value: 'Edited soup' })
    updateCandidate('real', 'two', { selected: false })
    markReviewed('real')
    const ids = commitJob('real', 'admin')
    expect(ids).toHaveLength(1)
    const item = getContentItems().find((entry) => entry.id === ids[0])
    expect(item?.kind).toBe('recipe')
    if (item?.kind === 'recipe') {
      expect(item.payload.title).toBe('Edited soup')
      expect(item.payload.ingredients).toEqual(['Beans', 'Rice'])
      expect(item.status).toBe('draft')
    }
    expect(() => commitJob('real', 'admin')).toThrow(IllegalJobTransitionError)
  })

  it('commits the corrected value, not the extractor’s guess', () => {
    const id = enqueueImport('chicken-bowl.pdf', 'recipe')
    runExtractionTimers()
    updateExtractedField(id, 'title', 'Harissa Chicken Bowl')
    markReviewed(id)

    const [itemId] = commitJob(id, 'maria.chen')
    const created = getContentItems().find((i) => i.id === itemId)

    expect(created?.kind).toBe('recipe')
    if (created?.kind === 'recipe') expect(created.payload.title).toBe('Harissa Chicken Bowl')
  })

  it('marks a corrected field as human-confirmed', () => {
    const id = enqueueImport('chicken-bowl.pdf', 'recipe')
    runExtractionTimers()
    updateExtractedField(id, 'title', 'Harissa Chicken Bowl')

    const field = getJobs()
      .find((j) => j.id === id)
      ?.extractedFields.find((f) => f.field === 'title')
    expect(field?.confidence).toBe(1)
  })

  it('records the committed item on the job and ends terminal', () => {
    const id = enqueueImport('chicken-bowl.pdf', 'recipe')
    runExtractionTimers()
    markReviewed(id)
    const [itemId] = commitJob(id, 'maria.chen')

    const job = getJobs().find((j) => j.id === id)
    expect(job?.status).toBe('committed')
    expect(job?.committedItemIds).toEqual([itemId])
    expect(() => markReviewed(id)).toThrow(IllegalJobTransitionError)
  })
})
