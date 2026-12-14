import type { ContentKind } from '@/models/content'
import type { ExtractedField, FailureKind } from '@/models/ingestion'

/**
 * D-12: extraction is MOCKED. Real PDF parsing is a production concern —
 * this derives plausible fields and confidence scores from the filename
 * alone, deterministically (same filename always yields the same fields
 * and confidences, so a re-review of the same job isn't surprising).
 *
 * A filename containing "fail" deliberately fails extraction — the only
 * way this console reaches `failed` without a human clicking a dedicated
 * "simulate failure" control, and it exists so that branch of the job
 * state machine has at least one exercised path.
 */

function hashOf(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

function confidenceFor(seed: string, field: string): number {
  const h = hashOf(`${seed}:${field}`)
  return Math.round(((h % 60) + 40)) / 100 // 0.40–0.99
}

function titleFromFilename(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, '')
  return base
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim() || 'Untitled'
}

/**
 * How many pages the parser "found". Derived from the filename so a job
 * resumed after a reload reports the same count as the one it replaced.
 */
export function pageCountFor(fileName: string): number {
  return 1 + (hashOf(`pages:${fileName}`) % 14)
}

/**
 * Which failure a file hits, or null when it extracts cleanly.
 *
 * Three distinct failures rather than one, because they are three different
 * jobs for the person reading them: a corrupt file gets re-exported, a scan
 * needs OCR, an encrypted file needs its password removed. A single
 * "extraction failed" sends all three to the same shrug.
 *
 * Driven by filename markers, never by a hash lottery. A first attempt gave
 * roughly one file in nine a random failure, which read as realistic and was
 * actually a trap: it made the outcome of uploading any given file
 * unpredictable, broke tests whose filenames happened to draw a losing
 * number, and would have had a demo fail on a file that worked five minutes
 * earlier. Deterministic markers keep every path demoable on purpose —
 * name a file `scan-menu.pdf` to show the OCR path — and keep a normal file
 * working every time.
 */
export function failureFor(fileName: string): FailureKind | null {
  if (/fail|corrupt/i.test(fileName)) return 'unreadable'
  if (/scan|photo|img/i.test(fileName)) return 'no-text-layer'
  if (/locked|protected|secure/i.test(fileName)) return 'encrypted'
  return null
}

/** Kept for the existing callers and tests that only ask yes/no. */
export function willFail(fileName: string): boolean {
  return failureFor(fileName) !== null
}

export function extractFields(fileName: string, kind: ContentKind): ExtractedField[] {
  const title = titleFromFilename(fileName)
  const h = hashOf(fileName)
  const pages = pageCountFor(fileName)
  const field = (name: string, value: string, snippet?: string): ExtractedField => {
    const confidence = confidenceFor(fileName, name)
    return {
      field: name,
      value,
      confidence,
      // Fields are read in document order in a real parser, so the page a
      // value came from is stable per field rather than random per render.
      sourcePage: 1 + (hashOf(`${fileName}:${name}`) % pages),
      // The snippet is what makes a confidence score checkable: 0.52 tells
      // you the parser was unsure, the surrounding text tells you whether
      // it was unsure about the right thing.
      snippet: snippet ?? `… ${value} …`,
    }
  }

  if (kind === 'restaurant') {
    return [
      field('name', title, `MENU — ${title.toUpperCase()}`),
      field('cuisine', ['Mexican', 'Pizza', 'Sandwiches', 'Salads'][h % 4]),
      field('location', 'Multiple locations', '… see back page for all locations …'),
      field('hours', '10am–9pm daily', '… Open daily 10am–9pm. Kitchen closes 8.30pm …'),
    ]
  }

  const common = [
    field('title', title, `${title.toUpperCase()}`),
    field('description', `${title}, extracted from ${fileName}`),
    field(
      'calories',
      String(300 + (h % 500)),
      `… Energy ${300 + (h % 500)} kcal per serving …`,
    ),
    field('category', ['breakfast', 'lunch', 'dinner', 'snack'][h % 4]),
  ]

  if (kind === 'hack') {
    return [
      ...common,
      field('restaurant', 'Unconfirmed — verify against catalogue', '… available at participating …'),
    ]
  }
  return [
    ...common,
    field('time', `${10 + (h % 30)} min`, `… Ready in ${10 + (h % 30)} minutes …`),
    field('difficulty', 'Easy'),
  ]
}
