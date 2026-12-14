import { useEffect, useId, useRef, useState } from 'react'
import { Button, Chip, Field, Textarea } from '@/components/ui'
import type { ContentKind } from '@/models/content'

export const REASON_REQUIRED = 'A reason is required to reject.'

const CLARITY_REASON: Record<ContentKind, string> = {
  recipe: 'Steps are unclear',
  hack: 'Order script is unclear',
  restaurant: 'Details are incomplete',
}

const quickReasons = (kind: ContentKind) => [
  "Image doesn't match the dish",
  'Nutrition looks off',
  CLARITY_REASON[kind],
  'Brand visible in the image',
]

const normalise = (s: string) => s.toLowerCase().replace(/\s+/g, ' ')

/** Whether `text` already says `phrase` — regardless of case, spacing, or
 * the punctuation someone typed after it — so a chip never repeats it. */
export const mentions = (text: string, phrase: string): boolean =>
  normalise(text).includes(normalise(phrase).replace(/[\s.!?,;:]+$/, ''))

/**
 * Send an item back with a reason. Opened from the review header; not modal
 * — the item stays readable beside it, which is the point of writing a
 * reason about it.
 *
 * `onSubmit` gets the trimmed reason and returns an error message, or `null`
 * once the item has been sent back. A blank reason never reaches it.
 */
export function RejectPanel({
  author,
  kind,
  onSubmit,
  onClose,
}: {
  author: string
  kind: ContentKind
  onSubmit: (reason: string) => string | null
  onClose: () => void
}) {
  const titleId = useId()
  const textareaId = useId()
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  // `Textarea` takes no ref, so the element is found by its id.
  const textarea = () => document.getElementById(textareaId) as HTMLTextAreaElement | null

  /** A chip changed the text: once it has rendered, put the caret at the end
   * so the reviewer can keep typing after the phrase. */
  const caretToEnd = useRef(false)
  useEffect(() => {
    if (!caretToEnd.current) return
    caretToEnd.current = false
    const el = textarea()
    if (!el) return
    el.focus()
    el.setSelectionRange(el.value.length, el.value.length)
  })

  const submit = () => {
    const trimmed = reason.trim()
    if (!trimmed) {
      setError(REASON_REQUIRED)
      textarea()?.focus()
      return
    }
    setError(onSubmit(trimmed))
  }

  const addReason = (phrase: string) => {
    caretToEnd.current = true
    setError(null)
    setReason((prev) => {
      if (mentions(prev, phrase)) return prev
      const head = prev.trimEnd()
      return head ? `${head}\n${phrase}.` : `${phrase}.`
    })
  }

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          onClose()
        }
      }}
      className="rounded-xl bg-surface-card p-4 shadow-raised"
    >
      <h2 id={titleId} className="mb-3 text-[15px] font-bold text-brand-navy">
        Send back to {author}
      </h2>

      <Field label="What needs to change?" error={error ?? undefined}>
        <Textarea
          id={textareaId}
          // The panel exists to take this one answer and opens on a click of
          // Reject, so moving focus here is expected rather than a surprise.
          autoFocus
          rows={4}
          required
          invalid={Boolean(error)}
          value={reason}
          onChange={(e) => {
            setReason(e.target.value)
            if (error) setError(null)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault()
              submit()
            }
          }}
          className="resize-y"
        />
      </Field>

      <div role="group" aria-label="Quick reasons" className="mt-3 flex flex-wrap gap-1.5">
        {quickReasons(kind).map((phrase) => (
          <Chip key={phrase} selected={mentions(reason, phrase)} onClick={() => addReason(phrase)}>
            {phrase}
          </Chip>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button variant="danger" size="sm" onClick={submit}>
          Send back
        </Button>
        <Button variant="ghost" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <span className="ml-auto hidden text-[11px] text-text-tertiary sm:inline">Ctrl or ⌘ + Enter to send</span>
      </div>
    </div>
  )
}
