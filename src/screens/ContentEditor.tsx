import { publishBlockers } from '@/lib/publishReadiness'
import { useAssets } from '@/state/assetStore'
import { useStudioReviews } from '@/state/studioReviews'
import { Notice } from '@/components/ui/Feedback'
import { useEffect, useRef, useState } from 'react'
import { Navigate, useBlocker, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import { useContentItems, dispatchContent, getContentItems, canRoleDispatch, IllegalTransitionError } from '@/state/contentStore'
import { EditorProgress, ImageShortcut, ReadinessPanel, StartStrip } from '@/screens/editor/EditorAside'
import { useRole } from '@/state/session'
import { useSettings } from '@/state/settingsStore'
import { isLegalTransition, type ContentItem } from '@/models/content'

import { blankItemFor } from '@/lib/blankItem'
import { requiredKeysFor, type MissingField } from '@/lib/contentValidation'
import { ROUTE_KIND, titleFor } from '@/lib/contentDisplay'
import { ContentCardPreview } from '@/components/ContentCardPreview'
import { Button, Panel } from '@/components/ui'
import { AppIcons } from '@/theme/icons'
import { EditorHeader, type Transition } from '@/screens/editor/EditorHeader'
import { LeaveDialog } from '@/screens/editor/LeaveDialog'
import { SectionRail } from '@/screens/editor/SectionRail'
import { PreviewDialog } from '@/screens/editor/PreviewDialog'
import { EditorForm } from '@/screens/editor/forms'
import { KIND_NOUN, focusField, sectionId, sectionsFor, type FieldState } from '@/screens/editor/sections'

export function ContentEditor() {
  const { kind, id } = useParams()
  return <ContentEditorBody key={`${kind}:${id ?? 'new'}`} />
}

function ContentEditorBody() {
  const { kind: kindParam, id } = useParams<{ kind: string; id: string }>()
  const kind = kindParam ? ROUTE_KIND[kindParam] : undefined
  const role = useRole()
  const settings = useSettings()
  const items = useContentItems()
  const assets = useAssets()
  const reviews = useStudioReviews()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [activeSection, setActiveSection] = useState('basics')
  /** Blocked submit/publish or an illegal transition — one banner under the
   * header rather than a message at the bottom of a long form. */
  const [banner, setBanner] = useState<string | null>(null)
  const location = useLocation()
  const [saved, setSaved] = useState(() => Boolean((location.state as { justSaved?: boolean } | null)?.justSaved))
  useEffect(() => {
    if (!saved) return
    const timer = window.setTimeout(() => setSaved(false), 2000)
    return () => window.clearTimeout(timer)
  }, [saved])
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  /** Red field states appear only after a blocked Submit/Publish. */
  const [showMissing, setShowMissing] = useState(false)

  const existing = kind && id && id !== 'new' ? items.find((i) => i.id === id && i.kind === kind) : undefined

  // Hooks above this line run on every render regardless of kind/role/id —
  // useState below must too, so its initializer tolerates kind/role being
  // momentarily absent rather than being skipped by an early return.
  /**
   * `?title=` prefills a new item's title. AI & Search Insights (A-14) links
   * here from a zero-result search — "create a hack for this" is the jump
   * that turns the finding into a draft, and it has to actually carry the
   * query across or the offer is empty.
   *
   * Read once, in the initialiser: re-applying it on every render would
   * fight the user as soon as they edited the title.
   */
  const [draft, setDraft] = useState<ContentItem | null>(() => {
    if (!kind || !role) return null
    if (existing) return existing
    const blank = blankItemFor(kind, roleAuthor(role), settings.defaultCategory)
    const prefill = searchParams.get('title')
    if (!prefill) return blank
    // Spread per kind rather than over the union: a single spread widens
    // `payload` to a union TypeScript can no longer match to its own kind.
    if (blank.kind === 'hack') return { ...blank, payload: { ...blank.payload, title: prefill } }
    if (blank.kind === 'recipe') return { ...blank, payload: { ...blank.payload, title: prefill } }
    return blank // restaurants are named, not titled
  })

  /**
   * The form is the only place in the console that holds unsaved work, and
   * it held it in local state with nothing watching. Clicking a sidebar
   * link, going back, or reloading threw away every edit silently — on a
   * hack that is five sections and four repeatable lists.
   *
   * The snapshot is the last state committed to the store, so "dirty" means
   * what the reader means by it: there is something on screen that is not
   * saved anywhere.
   */
  const [snapshot, setSnapshot] = useState<string>(() => JSON.stringify(draft))
  const dirty = draft !== null && JSON.stringify(draft) !== snapshot

  /**
   * The blocker reads refs, not the `dirty` above.
   *
   * `useBlocker` decides at navigation time but closes over the *last
   * rendered* value, and this screen's own Save→navigate paths all commit
   * and navigate within one handler — so a state-derived flag is still
   * `true` at the moment the router asks, and submitting would prompt you
   * to save what you had just saved. The refs move synchronously, so the
   * answer is about the draft as it stands right now.
   */
  const snapshotRef = useRef(snapshot)
  const draftRef = useRef(draft)
  useEffect(() => {
    draftRef.current = draft
  }, [draft])

  const blocker = useBlocker(() => JSON.stringify(draftRef.current) !== snapshotRef.current)

  /** Reload and tab close, which the router never sees. */
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  /** A validation or readiness jump can target a field in a different step.
   * Apply the focus after that step has rendered. */
  const pendingJump = useRef<string | null>(null)
  useEffect(() => {
    const key = pendingJump.current
    if (!key) return
    pendingJump.current = null
    focusField(key)
  })

  if (!kind || !role) return <Navigate to="/content/recipes" replace />
  if (id && id !== 'new' && !existing) return <Navigate to={`/content/${kindParam}`} replace />
  if (!draft) return null // unreachable once kind/role/draft-init line up, but keeps TS honest

  const isNew = !existing
  const noun = KIND_NOUN[kind]
  const sectionDefs = sectionsFor(kind)
  const currentSection = sectionDefs.some((section) => section.slug === activeSection)
    ? activeSection
    : sectionDefs[0].slug
  const activeIndex = sectionDefs.findIndex((section) => section.slug === currentSection)
  const missing = publishBlockers(draft, settings.requiredForPublish, reviews, assets)
  const fs: FieldState = {
    required: requiredKeysFor(draft, settings.requiredForPublish),
    missing: new Set(missing.map((m) => m.key)),
    showMissing,
  }
  const updateDraft = (fn: (prev: ContentItem) => ContentItem) =>
    setDraft((prev) => (prev ? fn(prev) : prev))

  const jumpTo = (key: string) => {
    const targetSection = sectionDefs.find((section) => section.keys.includes(key))?.slug
    if (targetSection && targetSection !== currentSection) {
      pendingJump.current = key
      setActiveSection(targetSection)
      return
    }
    focusField(key)
  }

  const goToSection = (slug: string) => {
    setActiveSection(slug)
    document.querySelector<HTMLElement>('[data-editor-workspace]')?.scrollIntoView?.({
      behavior: 'smooth',
      block: 'start',
    })
  }

  /** Validation fires here, not on keystroke: flag every missing field, say
   * why the action did nothing, and take the reader to the first gap. */
  const block = (verb: 'submitting' | 'publishing', problems: MissingField[]) => {
    setShowMissing(true)
    const n = problems.length
    setBanner(`Fill the ${n} missing field${n === 1 ? '' : 's'} marked below before ${verb}.`)
    jumpTo(problems[0].key)
  }

  /** Commit without navigating — the part every caller needs. */
  const commit = (): void => {
    dispatchContent({ type: 'save', item: draft })
    const json = JSON.stringify(draft)
    snapshotRef.current = json
    setSnapshot(json)
  }

  const save = (): ContentItem => {
    commit()
    // A successful save supersedes a blocked-action message. The red field
    // marks stay: they are derived from what is still missing.
    setBanner(null)
    /** Saving an existing item changed nothing on screen, so there was no
     * way to tell whether the button had worked. */
    setSaved(true)
    if (isNew) navigate(`/content/${kindParam}/${draft.id}`, { replace: true, state: { justSaved: true } })
    return draft
  }

  /** A transition changes the stored item; without this the header kept the
   * old status and the next save wrote it back. */
  const adoptStored = (id: string) => {
    const stored = getContentItems().find((item) => item.id === id)
    if (!stored) return
    const json = JSON.stringify(stored)
    snapshotRef.current = json
    draftRef.current = stored
    setSnapshot(json)
    setDraft(stored)
  }

  const handleSubmit = () => {
    const problems = publishBlockers(draft, settings.requiredForPublish, reviews, assets)
    if (problems.length > 0) {
      block('submitting', problems)
      return
    }
    setShowMissing(false)
    setBanner(null)
    save()
    dispatchContent({ type: 'submit', id: draft.id })
    adoptStored(draft.id)
    navigate(`/content/${kindParam}`)
  }

  const doTransition = (action: Transition) => {
    /**
     * `requiredForPublish` is named for exactly this action and was the one
     * path that skipped it — `handleSubmit` checked it, Publish did not, so
     * an item could go live missing the fields the rule exists to require.
     */
    if (action === 'publish' && missing.length > 0) {
      block('publishing', missing)
      return
    }
    setBanner(null)
    save()
    try {
      dispatchContent({ type: action, id: draft.id })
    } catch (e) {
      if (e instanceof IllegalTransitionError) {
        // e.g. another tab already moved this item on. Say so rather than
        // leaving a button that appears not to work.
        setBanner('This item has moved on since the page loaded. Reload to see its current status.')
        return
      }
      throw e
    }
    adoptStored(draft.id)
    if (action === 'publish') setShowMissing(false)
  }

  const remove = () => {
    dispatchContent({ type: 'delete', id: draft.id })
    // Stop the leave-guard prompting to save what we just deleted.
    snapshotRef.current = JSON.stringify(draft)
    navigate(`/content/${kindParam}`, { replace: true })
  }

  const canSubmit = canRoleDispatch(role, 'submit') && isLegalTransition(draft.status, 'in_review')
  const canApprove = canRoleDispatch(role, 'approve') && isLegalTransition(draft.status, 'approved')
  const canPublish = canRoleDispatch(role, 'publish') && isLegalTransition(draft.status, 'published')
  const canUnpublish = canRoleDispatch(role, 'unpublish') && isLegalTransition(draft.status, 'unpublished')
  // Delete existed in the store and in `canRoleDispatch` but had no control
  // anywhere, so a mistaken import or a duplicate could not be removed.
  const canDelete = !isNew && canRoleDispatch(role, 'delete') && draft.status !== 'published'

  const title = titleFor(draft).trim() || (isNew ? `New ${noun}` : `Untitled ${noun}`)

  return (
    <div>
      {previewOpen && <PreviewDialog item={draft} onClose={() => setPreviewOpen(false)} />}
      <EditorHeader
        kind={kind}
        title={title}
        isNew={isNew}
        dirty={dirty}
        savedJustNow={saved}
        status={draft.status}
        missing={missing}
        canSubmit={canSubmit}
        canApprove={canApprove}
        canPublish={canPublish}
        canUnpublish={canUnpublish}
        onSave={save}
        onSubmit={handleSubmit}
        onTransition={doTransition}
        onJump={jumpTo}
      />

      {blocker.state === 'blocked' && (
        <LeaveDialog
          noun={noun}
          onStay={() => blocker.reset?.()}
          onDiscard={() => {
            snapshotRef.current = JSON.stringify(draftRef.current)
            blocker.proceed?.()
          }}
          onSaveAndLeave={() => {
            // `commit`, not `save`: save() redirects a new item to its
            // own URL, which would race the navigation we are unblocking.
            commit()
            blocker.proceed?.()
          }}
        />
      )}

      {banner && (
        <Notice tone="error"

          className="mt-4 flex items-start gap-2 rounded-xl border border-error-red bg-surface-card px-4 py-3 text-[13px] font-semibold text-error-red"
        >
          <HugeiconsIcon icon={AppIcons.alert} size={16} strokeWidth={1.8} aria-hidden className="mt-px shrink-0" />
          <p className="min-w-0 flex-1">{banner}</p>
          <Button variant="plain"
            type="button"
            aria-label="Dismiss"
            onClick={() => setBanner(null)}
            className="shrink-0 rounded-md p-0.5 text-text-secondary outline-none hover:bg-background-warm focus-visible:ring-2 focus-visible:ring-focus"
          >
            <HugeiconsIcon icon={AppIcons.close} size={14} strokeWidth={1.8} aria-hidden />
          </Button>
        </Notice>
      )}

      <div
        data-editor-workspace
        className="mt-6 grid scroll-mt-[calc(var(--editor-header-h,64px)+1rem)] gap-6 min-[700px]:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,760px)_360px]"
      >
        <div className="flex min-w-0 flex-col gap-4">
          <div className="min-[700px]:hidden">
            <Button variant="secondary" icon="view" onClick={() => setPreviewOpen(true)}>Preview {noun}</Button>
          </div>
          <SectionRail
            sections={sectionDefs}
            active={currentSection}
            missing={fs.missing}
            showDanger={canDelete}
            softCards={kind === 'recipe'}
            onChange={goToSection}
          />

          {isNew && !dirty && currentSection === 'basics' && (
            <StartStrip
              kind={kind}
              items={items}
              softCards={kind === 'recipe'}
              onCopy={(source) => updateDraft((prev) => copyOf(source, prev))}
            />
          )}

          <EditorProgress.Provider value={{ fs, order: sectionDefs.map((d) => d.slug) }}>
            <EditorForm draft={draft} setDraft={updateDraft} fs={fs} activeSection={currentSection} />
          </EditorProgress.Provider>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-divider pt-1">
            <p className="text-[12px] font-medium text-text-secondary">
              Step {activeIndex + 1} of {sectionDefs.length}
            </p>
            <div className="ml-auto flex items-center gap-2">
              {activeIndex > 0 && (
                <Button icon="back" variant="secondary" onClick={() => goToSection(sectionDefs[activeIndex - 1].slug)}>
                  Back
                </Button>
              )}
              {activeIndex < sectionDefs.length - 1 ? (
                <Button icon="next" onClick={() => goToSection(sectionDefs[activeIndex + 1].slug)}>
                  Next: {sectionDefs[activeIndex + 1].nav}
                </Button>
              ) : canSubmit ? (
                <Button onClick={handleSubmit}>Submit for review</Button>
              ) : (
                <Button onClick={save}>Save draft</Button>
              )}
            </div>
          </div>

          {/* Two steps, because it cannot be undone. Admin-only, and never
              for published content (the reducer refuses it regardless). */}
          {canDelete && (
            <Panel
              as="section"
              padding="md"
              id={sectionId('danger')}
              aria-labelledby="danger-title"
              className={kind === 'recipe'
                ? 'scroll-mt-[calc(var(--editor-header-h,64px)+1rem)] border-0 shadow-raised'
                : 'scroll-mt-[calc(var(--editor-header-h,64px)+1rem)] border-border-strong'}
            >
              <h2 id="danger-title" className="text-[15px] font-bold text-brand-navy">
                Danger zone
              </h2>
              <p className="mb-3 mt-0.5 text-[12px] text-text-tertiary">
                Deleting removes this {noun} for everyone. It cannot be undone.
              </p>
              {confirmDelete ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] text-text-primary">Delete this permanently?</span>
                  <Button variant="danger" onClick={remove}>
                    Delete permanently
                  </Button>
                  <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
                    Keep it
                  </Button>
                </div>
              ) : (
                <Button variant="danger" onClick={() => setConfirmDelete(true)}>
                  Delete this {noun}
                </Button>
              )}
            </Panel>
          )}
        </div>

        <aside className="min-w-0">
          <div className="min-[700px]:sticky min-[700px]:top-[calc(var(--editor-header-h,64px)+1rem)]">
            <p className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold text-text-secondary">
              <HugeiconsIcon icon={AppIcons.view} size={14} strokeWidth={1.8} aria-hidden />
              <span>Live preview</span>
            </p>
            <ContentCardPreview item={draft} softCard={kind === 'recipe'} />
            <div className="mt-4 flex flex-col gap-4">
              <ReadinessPanel total={fs.required.size} missing={missing} softCard={kind === 'recipe'} onJump={jumpTo} />
              {kind !== 'restaurant' && <ImageShortcut item={draft} isNew={isNew} softCard={kind === 'recipe'} />}
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

/** A new draft that starts as a copy of `source`: its content, none of its
 * identity. Status, author, ids and review history belong to the new item. */
function copyOf(source: ContentItem, prev: ContentItem): ContentItem {
  const copy = JSON.parse(JSON.stringify(source)) as ContentItem
  const title = 'title' in copy.payload ? copy.payload.title : ''
  return {
    ...copy,
    id: prev.id,
    status: 'draft',
    author: prev.author,
    createdAt: prev.createdAt,
    updatedAt: prev.updatedAt,
    rejectionReason: undefined,
    sourceJobId: undefined,
    payload: {
      ...copy.payload,
      id: prev.payload.id,
      ...(title ? { title: `${title} (copy)` } : {}),
    },
  } as ContentItem
}

function roleAuthor(role: string): string {
  return role === 'admin' ? 'admin.user' : 'editor.user'
}
