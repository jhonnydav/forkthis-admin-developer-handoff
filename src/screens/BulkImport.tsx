import { LiveMessage, Button, Chip, Dialog, Input, Panel, Select } from '@/components/ui'
import { Textarea } from "@/components/ui/Field"
import { useMemo, useState } from 'react'
import { FileUpload, type UploadItem } from '@/components/ui/file-upload'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import {
  commitJob,
  addCandidate,
  enqueueFileImport,
  markReviewed,
  updateCandidate,
  updateExtractedField,
  useIngestionJobs,
} from '@/state/ingestionStore'
import { useRole } from '@/state/session'
import { useContentItems } from '@/state/contentStore'
import { KIND_LABEL, KIND_ROUTE, titleFor } from '@/lib/contentDisplay'
import './bulkContent.css'
import { STAGE_LABEL, type ImportJob, type JobStatus } from '@/models/ingestion'

import type { ContentKind } from '@/models/content'

const KINDS: ContentKind[] = ['recipe', 'hack', 'restaurant']

/** How each filter reads in the "nothing matched" message, so the sentence
 * stays grammatical rather than interpolating the raw value. */
const FILTER_EMPTY: Record<'all' | 'extracted' | 'failed' | 'committed', string> = {
  all: 'recorded',
  extracted: 'waiting for review',
  failed: 'in a failed state',
  committed: 'finished yet',
}

/** Below this, the extraction is flagged for the human rather than trusted.
 * 0.7 is a judgement call, not a measured threshold — with a mocked
 * extractor there is nothing to calibrate against, and the point is that
 * *some* fields visibly demand attention. */
const LOW_CONFIDENCE = 0.7

const JOB_STATUS_STYLE: Record<JobStatus, { fill: string; text: string; label: string }> = {
  queued: { fill: 'bg-status-draft-fill', text: 'text-status-draft-text', label: 'Queued' },
  extracting: { fill: 'bg-status-review-fill', text: 'text-status-review-text', label: 'Extracting' },
  extracted: { fill: 'bg-status-review-fill', text: 'text-status-review-text', label: 'Needs review' },
  reviewed: { fill: 'bg-status-approved-fill', text: 'text-status-approved-text', label: 'Reviewed' },
  committed: {
    fill: 'bg-status-published-fill',
    text: 'text-status-published-text',
    label: 'Drafts created',
  },
  failed: { fill: 'bg-status-unpublished-fill', text: 'text-status-unpublished-text', label: 'Failed' },
}

const draftRoute = (kind: ContentKind, id: string) =>
  `/${kind === 'restaurant' ? 'content' : 'create'}/${KIND_ROUTE[kind]}/${encodeURIComponent(id)}`

function JobStatusPill({ status }: { status: JobStatus }) {
  const s = JOB_STATUS_STYLE[status]
  const failed = status === 'failed'
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold',
        failed ? 'border border-border-strong text-error-red' : `${s.fill} ${s.text}`,
      )}
    >
      {s.label}
    </span>
  )
}

/**
 * §7 A-06 — bulk import.
 *
 * Two things this screen has to keep honest, both of which are easier to
 * get wrong than right:
 *
 * 1. Extracted text can be wrong. Every field needs a person's review.
 * 2. Imported content enters at `draft` and goes through review like
 *    anything hand-authored (FR-43). Committing does not publish, and the
 *    confirmation says where the item actually went.
 */
export function BulkImport() {
  const jobs = useIngestionJobs()
  const role = useRole()
  const items = useContentItems()
  const [notice, setNotice] = useState('')
  const [kind, setKind] = useState<ContentKind>('recipe')
  const [openJobId, setOpenJobId] = useState<string | null>(null)
  /** Once a few imports have run the list is mostly committed jobs, and the
   * two states that need a person — needs review, failed — scroll out of
   * sight. */
  const [jobFilter, setJobFilter] = useState<'all' | 'extracted' | 'failed' | 'committed'>('all')

  const openJob = useMemo(() => jobs.find((j) => j.id === openJobId) ?? null, [jobs, openJobId])
  const visibleJobs = useMemo(
    () => (jobFilter === 'all' ? jobs : jobs.filter((j) => j.status === jobFilter || (jobFilter === 'extracted' && j.status === 'reviewed'))),
    [jobs, jobFilter],
  )
  const needsReview = jobs.filter((j) => ['extracted','reviewed'].includes(j.status)).length

  return (
    <div className="bi-page">
      <header className="bi-header">
        <Link to="/content/recipes">← Content library</Link>
        <h1>Bulk import</h1>
        <p>Add files, check what was found, then create drafts.</p>
      </header>
      <Panel padding="sm" className="bi-upload">
        <div className="bi-upload-heading">
          <h2>Add files</h2>
          <Select value={kind} onChange={event => setKind(event.target.value as ContentKind)} aria-label="Content type to import as">
            {KINDS.map(key => <option key={key} value={key}>{KIND_LABEL[key]}</option>)}
          </Select>
        </div>
        <FileUpload
          className="max-w-none"
          showHeader={false}
          showCompleted={false}
          accept={['.pdf', 'application/pdf', '.png', 'image/png', '.jpg', '.jpeg', 'image/jpeg']}
          maxSize={25 * 1024 * 1024}
          allowUrlImport={false}
          autoUpload
          showActions={false}
          uploader={async (item, { onProgress }) => { onProgress(item.size); return {} }}
          onComplete={(item: UploadItem) => { if (item.file) { enqueueFileImport(item.file, kind); setJobFilter('all'); setNotice('') } }}
        />
        <details className="bi-help"><summary>About text recognition</summary>Files are read in your browser. Scanned pages may take longer the first time. Check extracted values against your source before creating drafts.</details>
      </Panel>
      {notice && <LiveMessage as="p" className="bi-notice" role="status">{notice}</LiveMessage>}

      {jobs.length > 0 && (
        /* Counts on the control itself. The filter was a bare select, which
           made the reader open it to find out whether anything needed them —
           the two states that want a person (needs review, failed) were one
           click further away than the ones that do not. */
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[16px] font-extrabold text-brand-navy">
            Imports
          </h2>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Filter imports by state">
            {(
              [
                ['all', 'All', jobs.length],
                ['extracted', 'Needs review', needsReview],
                ['failed', 'Failed', jobs.filter((j) => j.status === 'failed').length],
                ['committed', 'Drafts created', jobs.filter((j) => j.status === 'committed').length],
              ] as const
            ).map(([value, label, count]) => (
              <Chip
                key={value}
                selected={jobFilter === value}
                onClick={() => setJobFilter(value)}
              >
                {label} {count}
              </Chip>
            ))}
          </div>
        </div>
      )}

      {jobs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-default bg-surface-card p-8 text-center">
          <p className="text-[14px] font-semibold text-text-primary">Nothing imported yet</p>
          <p className="mx-auto mt-1 max-w-[46ch] text-[13px] leading-relaxed text-text-secondary">
            Your files will appear here as they’re read.
          </p>
        </div>
      ) : visibleJobs.length === 0 ? (
        /* Having no imports and having no imports *in this filter* are
           different situations, and one message for both leaves the reader
           wondering where their jobs went. */
        <div className="rounded-xl border border-dashed border-border-default bg-surface-card p-8 text-center">
          <p className="text-[14px] font-semibold text-text-primary">
            Nothing here right now
          </p>
          <p className="mt-1 text-[13px] text-text-secondary">
            No imports are {FILTER_EMPTY[jobFilter]}.{' '}
            <Button variant="plain"
              type="button"
              onClick={() => setJobFilter('all')}
              className="font-semibold text-primary underline underline-offset-2"
            >
              Show all {jobs.length}
            </Button>
          </p>
        </div>
      ) : (
        <Panel padding="none" className="bi-table">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-border-divider bg-surface-white text-text-secondary">
                {/* Type moved into the file cell. It is a property of the
                    file, not a column anyone scans down, and giving it its
                    own column pushed Status — the one people are actually
                    here to read — into the middle of the table. */}
                <th className="px-4 py-2 font-semibold">File</th>
                <th className="px-4 py-2 font-semibold">Status</th>
                <th className="bi-secondary px-4 py-2 font-semibold">Updated</th>
                <th className="px-4 py-2 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody>
              {visibleJobs.map((job) => (
                <JobRow
                  key={job.id}
                  job={job}
                  isOpen={job.id === openJobId}
                  onReview={() => setOpenJobId(job.id === openJobId ? null : job.id)}
                  draftNames={Object.fromEntries(items.filter(item => job.committedItemIds.includes(item.id)).map(item => [item.id, titleFor(item)]))}
                />
              ))}
            </tbody>
          </table>
        </Panel>
      )}

      {openJob && ['extracted','reviewed'].includes(openJob.status) && (
        <ExtractionReview
          job={openJob}
          author={role ?? 'editor'}
          onCommitted={(ids) => {
            setOpenJobId(null)
            setJobFilter('all')
            if (ids.length) setNotice(`${ids.length} ${ids.length === 1 ? 'draft' : 'drafts'} created. Open them from the import below. Nothing was published.`)
          }}
          onCancel={() => setOpenJobId(null)}
        />
      )}
    </div>
  )
}

function JobRow({
  job,
  isOpen,
  onReview,
  draftNames,
}: {
  job: ImportJob
  isOpen: boolean
  onReview: () => void
  draftNames: Record<string, string>
}) {
  return (
    <tr
      /* The open row is tinted so the review panel below it has a visible
         owner — with four rows and one panel, nothing otherwise said which
         file you were looking at. */
      className={
        isOpen
          ? 'border-b border-border-divider bg-background-warm last:border-0'
          : 'border-b border-border-divider last:border-0'
      }
    >
      <td className="px-4 py-2.5 align-top">
        <span className="block font-medium text-text-primary">{job.fileName}</span>
        <span className="mt-0.5 block text-[12px] text-text-tertiary">
          {KIND_LABEL[job.kind]}
          {job.pageCount ? ` · ${job.pageCount} page${job.pageCount === 1 ? '' : 's'}` : ''}
          {job.candidates ? ` · ${job.candidates.length} detected` : ''}
        </span>
      </td>
      <td className="px-4 py-2.5 align-top">
        <JobStatusPill status={job.status} />
        {/* The loader names the stage rather than spinning anonymously: a
            bar that says "Recognising text" is distinguishable from one
            that has hung, and a bare spinner is not. */}
        {job.status === 'extracting' && job.stage ? (
          <span className="mt-1.5 flex max-w-[220px] flex-col gap-1">
            <span className="text-[11px] text-text-secondary">{STAGE_LABEL[job.stage]}…</span>
            <span
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round((job.progress ?? 0) * 100)}
              aria-label={`${STAGE_LABEL[job.stage]}, ${Math.round((job.progress ?? 0) * 100)}%`}
              className="block h-1 w-full overflow-hidden rounded-full bg-background-warm"
            >
              <span
                className="block h-full rounded-full bg-indicator transition-[width] duration-200"
                style={{ width: `${Math.round((job.progress ?? 0) * 100)}%` }}
              />
            </span>
          </span>
        ) : null}
        {/* The reason sits under the pill, not beside it. Inline, a long
            sentence pushed the Updated and Action columns sideways and made
            every row a different height for no reason the reader benefits
            from. Capped so the fix stays on two lines. */}
        {job.failureReason && (
          <span className="mt-1.5 block max-w-[46ch] text-[12px] leading-relaxed text-error-red">
            {job.failureReason}
          </span>
        )}
      </td>
      <td className="bi-secondary px-4 py-2.5 align-top whitespace-nowrap text-text-secondary">
        {new Date(job.updatedAt).toLocaleString(undefined, {
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        })}
      </td>
      <td className="px-4 py-2.5 align-top text-right whitespace-nowrap">
        {['extracted','reviewed'].includes(job.status) && (
          /* Secondary, not primary. Several rows want reviewing at once, and
             a column of filled orange buttons shouted louder than the failed
             rows beside them — which are the ones that actually need a
             decision. The row is the emphasis; the button is the handle. */
          <Button variant="secondary" size="sm" onClick={onReview}>
            {isOpen ? 'Close' : 'Review'}
          </Button>
        )}
        {job.status === 'committed' && job.committedItemIds[0] && (
          job.committedItemIds.length === 1
            ? <Link className="bi-draft-link" to={draftRoute(job.kind, job.committedItemIds[0])}>Open draft</Link>
            : <details className="bi-draft-list"><summary>Open {job.committedItemIds.length} drafts</summary><ul>
                {job.committedItemIds.map((id, index) => <li key={id}><Link className="bi-draft-link" to={draftRoute(job.kind, id)}>{draftNames[id] || `Draft ${index + 1}`}</Link></li>)}
              </ul></details>
        )}
      </td>
    </tr>
  )
}

const fieldLabel = (key: string) => key === 'title' ? 'Dish name' : key === 'name' ? 'Restaurant name' : key === 'steps' ? 'Preparation steps' : key[0].toUpperCase() + key.slice(1)

function ExtractionReview({
  job,
  author,
  onCommitted,
  onCancel,
}: {
  job: ImportJob
  author: string
  onCommitted: (itemIds: string[]) => void
  onCancel: () => void
}) {
  const [saveError, setSaveError] = useState('')
  const candidates = job.candidates
  const selectedCount = candidates?.filter((candidate) => candidate.selected).length ?? 1
  const titleKey = job.kind === 'restaurant' ? 'name' : 'title'
  const needsTitle = candidates
    ? candidates.some(candidate => candidate.selected && !candidate.fields.find(field => field.field === titleKey)?.value.trim())
    : !job.extractedFields.find(field => field.field === titleKey)?.value.trim()
  const lowCount = (candidates ? candidates.filter(candidate => candidate.selected).flatMap((candidate) => candidate.fields) : job.extractedFields).filter((f) => f.confidence < LOW_CONFIDENCE).length

  function commit() {
    if (selectedCount === 0 || needsTitle || !['extracted','reviewed'].includes(job.status)) return
    setSaveError('')
    try {
      if (job.status === 'extracted') markReviewed(job.id)
      onCommitted(commitJob(job.id, author))
    } catch { setSaveError('Could not finish creating drafts. Check the library before trying again.') }
  }

  return (
    <Dialog open onDismiss={onCancel} aria-labelledby="bi-review-title" className="bi-review">
      {/* Actions live in the header, not only at the foot. A reviewer who
          has read the fields and is satisfied had to scroll back past all of
          them to commit; the decision belongs where the decision is made. */}
      <header className="bi-review-head">
        <div className="min-w-0">
          <h2 id="bi-review-title" className="text-[16px] font-extrabold text-brand-navy">
            Review {job.fileName}
          </h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[12px] text-text-secondary">
            {job.pageCount ? (
              <span>
                {job.pageCount} page{job.pageCount === 1 ? '' : 's'} parsed
              </span>
            ) : null}
            {lowCount > 0 ? (
              <span className="rounded-full bg-status-review-fill px-2 py-0.5 text-[11px] font-semibold text-status-review-text">
                {lowCount} field{lowCount === 1 ? '' : 's'} to check
              </span>
            ) : (
              <span>No fields flagged</span>
            )}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="secondary" size="sm" onClick={onCancel}>Close</Button>
        </div>
      </header>

      <div className="bi-review-body">
      {!job.realFile && <p className="mb-4 rounded-lg bg-status-review-fill p-3 text-[12px] text-status-review-text">This import was not read automatically. Check or replace every value.</p>}

      {candidates && <p className="mb-4 text-[13px] text-text-secondary">Check the details against the source, then select the items you want to keep.</p>}
      {needsTitle && <LiveMessage as="p" role="status" className="mb-4 text-[13px] text-status-review-text">Give every selected item a title before creating drafts.</LiveMessage>}

      {candidates?.map((candidate, index) => (
        <details key={candidate.id} className="bi-candidate" open={index === 0 || undefined}>
          <summary>{candidate.fields.find(field => field.field === titleKey)?.value.trim() || `Item ${index + 1}`} <small>Page {candidate.sourcePage}{candidate.fields.some(field => field.confidence < LOW_CONFIDENCE) ? ' · Check details' : ''}</small></summary>
          <label className="flex items-center gap-2 text-[14px] font-semibold text-text-primary">
            <Input unstyled type="checkbox" checked={candidate.selected} onChange={(event) => updateCandidate(job.id, candidate.id, { selected: event.target.checked })} className="size-4 accent-control-on" />
            Include this item
          </label>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {candidate.fields.map((field) => (
              <label key={field.field} className={field.field === 'description' ? 'flex flex-col gap-1 sm:col-span-2' : 'flex flex-col gap-1'}>
                <span className="text-[12px] font-semibold text-text-primary">{fieldLabel(field.field)}{field.confidence < LOW_CONFIDENCE && <small className="bi-check">Check</small>}</span>
                {field.field === 'ingredients' || field.field === 'steps' ? (
                  <Textarea unstyled rows={4} value={field.value} onChange={(event) => updateCandidate(job.id, candidate.id, { field: field.field, value: event.target.value })} className="w-full rounded-xl border border-border-default bg-surface-card p-3 text-[13px] text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-focus" />
                ) : <Input value={field.value} onChange={(event) => updateCandidate(job.id, candidate.id, { field: field.field, value: event.target.value })} />}
              </label>
            ))}
          </div>
          <details className="mt-3 text-[12px] text-text-secondary">
            <summary className="cursor-pointer font-semibold text-text-primary">View source text</summary>
            <p className="mt-2 whitespace-pre-wrap break-words">{candidate.sourceText}</p>
          </details>
          <Button variant="ghost" size="sm" onClick={() => addCandidate(job.id, candidate.id)} className="mt-2">Add another item from this source</Button>
        </details>
      ))}

      {/* A grid, not a stack. Every field was full width, so at 1280px a
          box a thousand pixels wide held "391" — the input's size told the
          reader nothing about what belonged in it. Title and description
          span, because they genuinely are long. */}
      <div className="mb-4 grid grid-cols-1 gap-x-5 gap-y-4 lg:grid-cols-2">
        {!candidates && job.extractedFields.map((f) => {
          const low = f.confidence < LOW_CONFIDENCE
          const wide = f.field === 'title' || f.field === 'description'
          return (
            <label
              key={fieldLabel(f.field)}
              className={wide ? 'flex flex-col gap-1 lg:col-span-2' : 'flex flex-col gap-1'}
            >
              <span className="flex items-center gap-2 text-[12px] font-semibold text-text-primary">
                {fieldLabel(f.field)}
                <span
                  className={
                    low
                      ? 'rounded-full bg-status-review-fill px-2 py-0.5 text-[11px] font-semibold text-status-review-text'
                      : 'text-[11px] font-light text-text-secondary'
                  }
                >
                  {low ? 'Check this value' : ''}
                </span>
              </span>
              <Input
                value={f.value}
                onChange={(e) => updateExtractedField(job.id, f.field, e.target.value)}
                className={low ? 'border-status-review-text' : 'border-border-default'}
              />
              {/* Where the value came from. A confidence score says the
                  parser was unsure; the snippet and page are what let a
                  human decide whether it was unsure about the right thing —
                  without them, reviewing a flagged field means guessing
                  twice. */}
              {f.snippet ? (
                <span className="flex flex-wrap items-baseline gap-x-2 text-[11px] text-text-tertiary">
                  {f.sourcePage ? (
                    <span className="rounded border border-border-divider px-1 font-semibold text-text-secondary">
                      p.{f.sourcePage}
                    </span>
                  ) : null}
                  <span className="font-mono">{f.snippet}</span>
                </span>
              ) : null}
            </label>
          )
        })}
      </div>

      {saveError && <LiveMessage as="p" role="alert" className="bi-check">{saveError}</LiveMessage>}
      </div>
      <footer className="bi-review-footer">
        <span>Drafts won’t publish automatically.</span>
        <Button variant="primary" size="sm" onClick={commit} disabled={selectedCount === 0 || needsTitle}>
          Create {selectedCount} {selectedCount === 1 ? 'draft' : 'drafts'}
        </Button>
      </footer>
    </Dialog>
  )
}
