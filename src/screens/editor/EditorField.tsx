import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react'
import { Field, Panel } from '@/components/ui'
import { useEditorProgress } from '@/screens/editor/EditorAside'
import { NEEDED, fieldId, isFlagged, sectionId, type FieldState, type SectionDef } from '@/screens/editor/sections'

/** A form section with a title and one line of context. Recipe creation uses
 * the requested soft-card treatment; other content editors retain Panel's
 * shared outlined surface. */
export function EditorSection({
  def,
  required = false,
  softCard = false,
  children,
}: {
  def: SectionDef
  /** For single-field sections (Image), the marker sits on the section. */
  required?: boolean
  softCard?: boolean
  children: ReactNode
}) {
  const titleId = `${sectionId(def.slug)}-title`
  const markerId = `${sectionId(def.slug)}-required`
  /** A step number and a tick when nothing in this section is missing, so the
   * form reads as a short list of things to finish, not one long page. */
  const progress = useEditorProgress()
  const step = progress ? progress.order.indexOf(def.slug) + 1 : 0
  const complete =
    progress !== null && def.keys.length > 0 && def.keys.every((k) => !progress.fs.missing.has(k))
  return (
    <Panel
      as="section"
      padding="md"
      id={sectionId(def.slug)}
      aria-labelledby={titleId}
      aria-describedby={required ? markerId : undefined}
      className={softCard
        ? 'scroll-mt-[calc(var(--editor-header-h,64px)+1rem)] border-0 shadow-raised'
        : 'scroll-mt-[calc(var(--editor-header-h,64px)+1rem)]'}
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <div className="flex min-w-0 items-start gap-3">
          {step > 0 && (
            <span
              aria-hidden
              className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums transition-colors duration-300 ${
                complete ? 'bg-status-approved-fill text-status-approved-text' : 'bg-background-warm text-text-secondary'
              }`}
            >
              {complete ? '✓' : step}
            </span>
          )}
          <div className="min-w-0">
            <h2 id={titleId} className="text-[15px] font-bold text-brand-navy">
              {def.title}
              {complete && <span className="sr-only"> — complete</span>}
            </h2>
            <p className="mt-0.5 text-[12px] text-text-tertiary">{def.description}</p>
          </div>
        </div>
        {required && <RequiredMarker id={markerId} />}
      </div>
      <div className="flex flex-col gap-4">{children}</div>
    </Panel>
  )
}

/** Visible, muted — never red — and always part of the control's accessible
 * description (`compact` hides "to publish" visually only). */
export function RequiredMarker({ id, compact = false }: { id?: string; compact?: boolean }) {
  return (
    <span id={id} className="text-[11px] leading-[18px] text-text-tertiary">
      {compact ? (
        <>
          Required<span className="sr-only"> to publish</span>
        </>
      ) : (
        'Required to publish'
      )}
    </span>
  )
}

const joinIds = (...ids: (string | undefined)[]) => ids.filter(Boolean).join(' ') || undefined

/**
 * One field in the editor. The wrapper carries `id="field-<key>"`, which is
 * what the readiness checklist scrolls to and focuses inside.
 *
 * - `field`: a single control inside `Field` (label linked, error described).
 * - `group`: a control set with its own accessible name (chips, segmented);
 *   this renders the visible label and the error line. The render prop gets
 *   the label id and the description ids to put on the group.
 * - `own`: the child renders its label and error itself (`ListField`, which
 *   takes the marker through `describedBy`).
 *
 * When the field is required to publish, the marker's id is added to the
 * control's `aria-describedby`, so it is announced with the control.
 *
 * The error only appears after a blocked Submit/Publish; callers pass
 * `invalid={isFlagged(fs, key)}` to the control so it gets `aria-invalid`.
 */
export function EditorField({
  fieldKey,
  label,
  fs,
  hint,
  mode = 'field',
  compact = false,
  footer,
  children,
}: {
  fieldKey: string
  label: string
  fs: FieldState
  hint?: string
  mode?: 'field' | 'group' | 'own'
  /** Narrow cells (the 4-up nutrition grid) get the short marker. */
  compact?: boolean
  /** Rendered under the field, outside `Field`'s hint/error slot. */
  footer?: ReactNode
  children: ReactNode | ((ids: { labelId: string; describedBy?: string }) => ReactNode)
}) {
  const labelId = useId()
  const markerId = `${labelId}-required`
  const required = fs.required.has(fieldKey)
  const flagged = isFlagged(fs, fieldKey)
  const markerRef = required ? markerId : undefined

  let body: ReactNode
  if (typeof children === 'function') {
    body = children({ labelId, describedBy: markerRef })
  } else if (markerRef && isValidElement(children)) {
    const el = children as ReactElement<Record<string, unknown>>
    const prop = mode === 'own' ? 'describedBy' : 'aria-describedby'
    body = cloneElement(el, { [prop]: joinIds(el.props[prop] as string | undefined, markerRef) })
  } else {
    body = children
  }

  return (
    <div id={fieldId(fieldKey)} className="relative min-w-0 scroll-mt-[calc(var(--editor-header-h,64px)+1rem)]">
      {required && (
        <span className="pointer-events-none absolute right-0 top-0">
          <RequiredMarker id={markerId} compact={compact} />
        </span>
      )}
      {mode === 'field' && (
        <Field label={label} hint={hint} error={flagged ? NEEDED : undefined}>
          {body}
        </Field>
      )}
      {mode === 'group' && (
        <>
          <span id={labelId} className="mb-1 block text-[12px] font-semibold text-text-primary">
            {label}
          </span>
          {body}
          {flagged && <p className="mt-1 text-[11px] font-semibold text-error-red">{NEEDED}</p>}
        </>
      )}
      {mode === 'own' && body}
      {footer}
    </div>
  )
}
