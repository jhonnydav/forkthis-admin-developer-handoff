import { useMemo, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { canRoleDispatch, dispatchContent, useContentItems } from '@/state/contentStore'
import { useRole } from '@/state/session'
import { clearCuts as clearCatalogueCuts, useFilters } from '@/state/filtersStore'
import { useSettings } from '@/state/settingsStore'
import { useAssets } from '@/state/assetStore'
import { CATALOGUE_KEYS, filterContent, hasCatalogueCut } from '@/lib/metrics/filter'
import { ageDays, waitingSince } from '@/lib/reviewQueue'
import { needsAttention, queueFlags, type QueueFlag } from '@/lib/queueFlags'
import { asDecisionState, decisionNotice } from '@/screens/review/decisionNotice'
import { activeCutCount, applyCuts, cutCounts, cutsFrom } from '@/screens/queue/queueCuts'
import { ApprovedNotice, QueueHeader, type BacklogSummary } from '@/screens/queue/QueueHeader'
import { QueueFilters } from '@/screens/queue/QueueFilters'
import { QueueList } from '@/screens/queue/QueueList'
import { QueueEmpty } from '@/screens/queue/QueueEmpty'
import { BulkBar } from '@/screens/queue/BulkBar'

/** §7 A-07 — everything at `in_review`, oldest first. Editors can open this
 * read-only (no approve/reject controls, decided per-row in A-08 — the
 * queue itself never needed to change for that: the capability check lives
 * where the buttons would render, not in what's listed here). */
export function ReviewQueue() {
  const items = useContentItems()
  const assets = useAssets()
  const role = useRole()
  const { requiredForPublish } = useSettings()
  const navigate = useNavigate()
  /** Set by Review Detail when the last waiting item was just decided. */
  const location = useLocation()
  const caughtUp = asDecisionState(location.state).caughtUp === true
  const decidedNote = decisionNotice(location.state)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [approvedCount, setApprovedCount] = useState<number | null>(null)
  /** The content list already had bulk status change; the queue — where a
   * reviewer actually works through a backlog — did not, so clearing ten
   * approvals meant ten round trips through the detail screen. */
  const canBulk = role === 'admin' && canRoleDispatch(role, 'bulkSetStatus')

  /**
   * Kind, author and category come from the console-wide catalogue filters
   * now, not from five `useState` selects of this screen's own. They were
   * duplicating keys that already exist in `GlobalFilters`, so an author cut
   * set on Content Management did not carry here, this screen's own cuts
   * reset the moment you navigated away, and a filtered queue could not be
   * sent to anyone.
   *
   * Status is excluded: this screen *is* the `in_review` status, so the only
   * thing that filter could do here is empty the page.
   */
  const globalFilters = useFilters()
  const catalogueCuts = { ...globalFilters, status: null }

  /**
   * Age band, source, image and order stay local to this screen — they are
   * ways of working a queue, not cuts of the catalogue — but they live in the
   * URL so "everything overdue from imports" is a link, like every other view
   * in the console.
   */
  const [params, setParams] = useSearchParams()
  const cuts = cutsFrom(params)
  const oldestFirst = params.get('order') !== 'newest'

  const patch = (next: Record<string, string | null>) => {
    const merged = new URLSearchParams(params)
    for (const [k, v] of Object.entries(next)) {
      if (v === null || v === 'all') merged.delete(k)
      else merged.set(k, v)
    }
    setParams(merged, { replace: true })
  }

  /** In review after the catalogue cuts — the base every page-local count is
   * taken from. */
  const catalogued = useMemo(
    () => filterContent(items, catalogueCuts).filter((i) => i.status === 'in_review'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, globalFilters],
  )

  const queue = useMemo(
    () =>
      applyCuts(catalogued, assets, cuts).sort((a, b) => {
        const diff = new Date(waitingSince(a)).getTime() - new Date(waitingSince(b)).getTime()
        return oldestFirst ? diff : -diff
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [catalogued, assets, cuts.age, cuts.source, cuts.image, oldestFirst],
  )

  const counts = useMemo(
    () => cutCounts(catalogued, assets, cuts),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [catalogued, assets, cuts.age, cuts.source, cuts.image],
  )

  /** The unfiltered backlog, so a filtered view says what it is hiding —
   * "2 of 3" reads very differently from a bare "2" when you are deciding
   * whether the queue is under control. */
  const inReview = useMemo(() => items.filter((i) => i.status === 'in_review'), [items])
  const totalInReview = inReview.length

  const flagsById = useMemo(
    () => new Map<string, QueueFlag[]>(inReview.map((i) => [i.id, queueFlags(i, assets, requiredForPublish)])),
    [inReview, assets, requiredForPublish],
  )

  const summary = useMemo((): BacklogSummary => {
    const s = { waiting: inReview.length, overdue: 0, aging: 0, attention: 0 }
    for (const i of inReview) {
      const days = ageDays(waitingSince(i))
      // Bands, not thresholds: an overdue item is not also counted as aging.
      if (days > 14) s.overdue++
      else if (days > 3) s.aging++
      if (needsAttention(flagsById.get(i.id) ?? [])) s.attention++
    }
    return s
  }, [inReview, flagsById])

  /** Intersected with what is on screen, for the same reason as the content
   * list: a selection that survives a filter change acts on rows nobody can
   * see. */
  const selectedRows = queue.filter((i) => selected.has(i.id))
  const flaggedIds = selectedRows.filter((i) => needsAttention(flagsById.get(i.id) ?? [])).map((i) => i.id)

  const approveSelected = () => {
    const ids = selectedRows.map((i) => i.id)
    dispatchContent({ type: 'bulkSetStatus', ids, status: 'approved' })
    setSelected(new Set())
    setApprovedCount(ids.length)
  }

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  /** Adds or removes only the visible ids; a selection made under another
   * filter is left alone (and is still never acted on while hidden). */
  const toggleAllVisible = () =>
    setSelected((prev) => {
      const next = new Set(prev)
      const allVisible = queue.every((i) => prev.has(i.id))
      for (const i of queue) {
        if (allVisible) next.delete(i.id)
        else next.add(i.id)
      }
      return next
    })

  const clearCuts = () => patch({ age: null, source: null, image: null })
  const showBar = canBulk && selectedRows.length > 0

  return (
    // Room under the last card so the floating bulk bar never covers it —
    // sized for its confirm state, which wraps to two rows on a phone.
    <div className={showBar ? 'pb-40' : undefined}>
      <QueueHeader
        summary={summary}
        shown={queue.length}
        oldestFirst={oldestFirst}
        onStart={queue.length > 0 ? () => navigate(`/review/${queue[0].id}`) : undefined}
      />

      {approvedCount !== null && <ApprovedNotice count={approvedCount} onDismiss={() => setApprovedCount(null)} />}

      <QueueFilters cuts={cuts} counts={counts} oldestFirst={oldestFirst} canBulk={canBulk} onPatch={patch} />

      {queue.length === 0 ? (
        <QueueEmpty
          // Only when nothing at all is waiting: a view emptied by a filter is
          // not a caught-up reviewer, and saying so would hide the backlog.
          state={caughtUp && totalInReview === 0 ? 'caughtUp' : totalInReview > 0 ? 'filtered' : 'nothing'}
          decidedNote={decidedNote}
          localCutsActive={activeCutCount(cuts) > 0}
          catalogueCutsActive={hasCatalogueCut(catalogueCuts)}
          onClearCuts={clearCuts}
          // Status is excluded here, so clearing it would change other pages
          // for nothing on this one.
          onClearCatalogue={() => clearCatalogueCuts(CATALOGUE_KEYS.filter((k) => k !== 'status'))}
        />
      ) : (
        <QueueList
          queue={queue}
          flagsById={flagsById}
          canBulk={canBulk}
          selected={selected}
          onToggle={toggle}
          onToggleAll={toggleAllVisible}
        />
      )}

      {showBar && (
        <BulkBar
          selectedIds={selectedRows.map((i) => i.id)}
          flaggedIds={flaggedIds}
          onApprove={approveSelected}
          onClear={() => setSelected(new Set())}
          onOpen={(id) => navigate(`/review/${id}`)}
        />
      )}
    </div>
  )
}
