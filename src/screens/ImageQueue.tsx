import { ConfirmDialog } from '@/components/ui'
import { LiveMessage, Button, StatusBadge, Tabs } from '@/components/ui'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import { useContentItems, dispatchContent } from '@/state/contentStore'
import { useAssets } from '@/state/assetStore'
import { imageQueue, requiredImageGaps, type QueueRow } from '@/lib/imageQueue'
import { KIND_LABEL, KIND_ROUTE, titleFor } from '@/lib/contentDisplay'
import { GenerationStudio } from '@/components/GenerationStudio'
import { AppImage } from '@/components/AppImage'

import { StudioTabs } from '@/screens/studio/StudioTabs'

type Cut = 'all' | 'live' | 'required'

/**
 * Needs an image — the front door to image generation.
 *
 * Generating used to start inside the editor, one item at a time: to find
 * what lacked a picture you opened everything, and to do the work you opened
 * a full-screen studio per item with nothing to say what came next. This is
 * the list that was missing, ordered by how close each item is to the client
 * (live first), with one button per row and a "next" prompt after each image
 * lands — so clearing the backlog is a loop, not a hunt.
 *
 * The queue is derived from the items (`lib/imageQueue.ts`), never stored,
 * so adopting an image removes its row by the only mechanism there is: the
 * item now has one.
 */
export function ImageQueue() {
  const items = useContentItems()
  const assets = useAssets()
  const rows = useMemo(() => imageQueue(items, assets), [items, assets])
  const [cut, setCut] = useState<Cut>('all')
  /** The row being worked on, held as a snapshot: adopting removes it from
   * the derived list, and the studio must stay mounted until it closes itself. */
  const [studio, setStudio] = useState<QueueRow | null>(null)
  const [done, setDone] = useState<{ id: string; title: string } | null>(null)
  const [live, setLive] = useState<{ row: QueueRow; ref: string } | null>(null)

  const counts = {
    all: rows.length,
    live: rows.filter((r) => r.item.status === 'published').length,
    required: requiredImageGaps(rows),
  }
  const shown = rows.filter((r) =>
    cut === 'live' ? r.item.status === 'published' : cut === 'required' ? r.required : true,
  )
  const next = shown.find((r) => r.item.id !== (done?.id ?? studio?.item.id))
  /** A simulated image still counts as a gap (see `imageGapOf`), so the row
   * stays — and the notice has to say so rather than claim it is cleared. */
  const stillListed = done ? rows.some((r) => r.item.id === done.id) : false

  /** The studio hands back an `asset:` reference; saving it on the item is
   * the whole adoption, and it is the same save the editor performs. */
  const adopt = (row: QueueRow, ref: string) => {
    if (row.item.status === 'published') setLive({ row, ref })
    else save(row, ref)
  }
  const save = (row: QueueRow, ref: string) => {
    dispatchContent({
      type: 'save',
      item: {
        ...row.item,
        updatedAt: new Date().toISOString(),
        payload: { ...row.item.payload, image: ref },
      } as typeof row.item,
    })
    setDone({ id: row.item.id, title: titleFor(row.item) })
  }

  return (
    <div>
      <header className="mb-4">
        <h1 className="text-[32px] font-medium leading-tight tracking-[-0.045em] text-brand-navy">
          Studio
        </h1>
        <p className="mt-1 max-w-[68ch] text-[13px] leading-relaxed text-text-secondary">
          Everything that still needs a picture, live items first. Generate four options in the
          house style, pick one, and move to the next.
        </p>
      </header>

      <StudioTabs />
      {live && <ConfirmDialog title="Replace the image on a published item?" confirmLabel="Replace image" onCancel={() => setLive(null)} onConfirm={() => { save(live.row, live.ref); setLive(null) }}>{titleFor(live.row.item)} is published, so the new picture shows straight away. If you cancel, the image stays in your library.</ConfirmDialog>}

      <section aria-label="Image backlog" className="mb-6 flex flex-wrap items-center gap-x-8 gap-y-3 rounded-2xl bg-primary-soft px-5 py-4 sm:px-6">
        <div className="min-w-0 flex-1"><h2 className="text-[17px] font-medium text-brand-navy">Images to make</h2><p className="mt-1 text-[12px] text-text-secondary">Start with live content or work through everything that needs a picture.</p></div>
        <div className="flex gap-7 text-[12px] text-text-secondary"><p><strong className="block text-[24px] font-semibold leading-tight tabular-nums text-brand-navy">{counts.required}</strong>Required</p><p><strong className="block text-[24px] font-semibold leading-tight tabular-nums text-brand-navy">{counts.live}</strong>Live items</p></div>
      </section>

      {done && (
        <LiveMessage as="div"
          role="status"
          className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-border-default bg-surface-card px-4 py-3 text-[13px] text-text-primary"
        >
          <span className="min-w-0 flex-1">
            {stillListed ? 'A placeholder image was added to ' : 'Image added to '}
            <span className="font-semibold">{done.title}</span>.{' '}
            {stillListed
              ? 'It stays in this list until a real image replaces it.'
              : rows.length === 0
                ? 'Nothing else needs one.'
                : `${rows.length} ${rows.length === 1 ? 'item still needs' : 'items still need'} an image.`}
          </span>
          {next && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setDone(null)
                setStudio(next)
              }}
            >
              Next: {titleFor(next.item)}
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => setDone(null)}>
            Dismiss
          </Button>
        </LiveMessage>
      )}

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border-default p-10 text-center">
          <p className="text-[15px] font-bold text-text-primary">Every item has an image.</p>
          <p className="mx-auto mt-1 max-w-sm text-[13px] text-text-secondary">
            New recipes and fast hacks without one will appear here as soon as they are created.
          </p>
        </div>
      ) : (
        <>
          <div className="mb-3">
            <Tabs<Cut>
              label="Show"
              value={cut}
              onChange={setCut}
              items={[
                { value: 'all', label: 'All', count: counts.all },
                { value: 'live', label: 'Live', count: counts.live },
                { value: 'required', label: 'Required', count: counts.required },
              ]}
            />
          </div>

          {shown.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border-default p-6 text-center text-[13px] text-text-secondary">
              Nothing in this view.
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-border-divider overflow-hidden rounded-2xl bg-surface-card shadow-raised">
              {shown.map((row) => (
                <li key={row.item.id} className="flex flex-wrap items-center gap-3 p-3 sm:flex-nowrap">
                  <div className="aspect-[4/3] w-20 shrink-0 overflow-hidden rounded-lg border border-dashed border-border-default bg-background-warm">
                    {row.gap === 'simulated' && row.item.payload.image ? (
                      <AppImage
                        src={row.item.payload.image}
                        alt=""
                        className="h-full w-full object-cover opacity-60"
                      />
                    ) : (
                      <span className="flex h-full items-center justify-center px-1 text-center text-[10px] leading-tight text-text-tertiary">
                        No image
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold text-text-primary">
                      {titleFor(row.item).trim() || 'Untitled draft'}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span className="text-[12px] text-text-secondary">
                        {KIND_LABEL[row.item.kind]}
                      </span>
                      <StatusBadge status={row.item.status} />
                    </div>
                    <p
                      className={clsx(
                        'mt-1 text-[12px]',
                        row.item.status === 'published' && row.required
                          ? 'font-semibold text-error-red'
                          : 'text-text-secondary',
                      )}
                    >
                      {row.reason}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Link
                      to={`/content/${KIND_ROUTE[row.item.kind]}/${row.item.id}`}
                      className="rounded-md px-1 text-[12px] font-semibold text-text-secondary underline-offset-2 outline-none hover:text-text-primary hover:underline focus-visible:ring-2 focus-visible:ring-focus"
                    >
                      Open item
                    </Link>
                    <Button
                      variant="primary"
                      size="sm"
                      icon="generate"
                      onClick={() => {
                        setDone(null)
                        setStudio(row)
                      }}
                    >
                      Generate
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {studio && (
        <GenerationStudio
          item={studio.item}
          onAdopt={(ref) => adopt(studio, ref)}
          onClose={() => setStudio(null)}
        />
      )}
    </div>
  )
}
