import type { ContentKind } from '@/models/content'

/** D-12: extraction is mocked. The job model and states are real; the
 * parsing is a stub that yields plausible fields with confidence scores. */
export type JobStatus = 'queued' | 'extracting' | 'extracted' | 'reviewed' | 'committed' | 'failed'

export const LEGAL_JOB_TRANSITIONS: Record<JobStatus, JobStatus[]> = {
  queued: ['extracting', 'failed'],
  extracting: ['extracted', 'failed'],
  extracted: ['reviewed', 'failed'],
  reviewed: ['committed', 'failed'],
  committed: [],
  failed: [],
}

export const isLegalJobTransition = (from: JobStatus, to: JobStatus): boolean =>
  LEGAL_JOB_TRANSITIONS[from]?.includes(to) ?? false

export type ExtractedField = {
  field: string
  value: string
  /** 0–1. Low-confidence fields are visually flagged for the human. */
  confidence: number
  /** Which page the value was taken from, so the reviewer can go and look. */
  sourcePage?: number
  /** The surrounding text the value was read out of. A confidence score
   * says how sure the parser is; the snippet is what lets a human decide
   * whether it was sure about the right thing. */
  snippet?: string
}

export type ImportCandidate = {
  id: string
  selected: boolean
  sourcePage: number
  sourceText: string
  fields: ExtractedField[]
}

/**
 * What the parser is doing right now.
 *
 * A single "extracting" spinner cannot distinguish a large file from a stuck
 * one. These are the stages a real pipeline has, and naming the current one
 * is the difference between a progress bar and a hostage situation.
 */
export type ExtractionStage = 'reading' | 'recognising' | 'mapping'

export const STAGE_LABEL: Record<ExtractionStage, string> = {
  reading: 'Reading pages',
  recognising: 'Recognising text',
  mapping: 'Mapping fields',
}

/** Why an extraction failed. Each maps to a different thing the human can
 * do about it, which is why they are distinct rather than one message. */
export type FailureKind = 'unreadable' | 'no-text-layer' | 'encrypted'

export const FAILURE_COPY: Record<FailureKind, { reason: string; fix: string }> = {
  unreadable: {
    reason: 'The file could not be parsed.',
    fix: 'It may be corrupt — try exporting the PDF again.',
  },
  'no-text-layer': {
    reason: 'No text layer — this looks like a scan or a photo.',
    fix: 'Run it through OCR first, or type the entry by hand.',
  },
  encrypted: {
    reason: 'The PDF is password protected.',
    fix: 'Remove the password and upload it again.',
  },
}

export type ImportJob = {
  id: string
  fileName: string
  realFile?: boolean
  kind: ContentKind
  status: JobStatus
  createdAt: string
  updatedAt: string
  extractedFields: ExtractedField[]
  candidates?: ImportCandidate[]
  /** Populated once the job reaches `committed`. */
  committedItemIds: string[]
  failureReason?: string
  /** Set alongside `failureReason` so the UI can offer the matching fix. */
  failureKind?: FailureKind
  /** Pages the parser found. Present once reading completes. */
  pageCount?: number
  /** Live progress while `extracting`. */
  stage?: ExtractionStage
  /** 0–1 within the whole extraction, across all stages. */
  progress?: number
}
