import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AppImage } from '@/components/AppImage'
import { Badge, Button, StatusBadge } from '@/components/ui'
import { assetRef, type Asset } from '@/models/asset'
import type { ContentItem } from '@/models/content'
import { KIND_ROUTE, titleFor } from '@/lib/contentDisplay'
import { PROVENANCE_LABEL } from '@/lib/imageProvenance'
import { canDeleteAsset, usersOf, type DeleteVerdict } from '@/lib/assetViews'
import { KIND_NOUN } from '@/screens/editor/sections'
import { sourceOf } from '@/screens/media/mediaCuts'

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const day = (iso: string) => new Date(iso).toLocaleDateString()

/** Provenance, tags, usage and the delete verdict for one image. */
export function AssetDetails({
  asset,
  assets,
  items,
  canDelete,
  onDelete,
}: {
  asset: Asset
  assets: Asset[]
  items: ContentItem[]
  canDelete: boolean
  onDelete: () => void
}) {
  const src = asset.imageSource
  const users = usersOf(asset.id, items)
  return (
    <>
      <section>
        <h3 className="mb-2 text-[12px] font-semibold text-text-primary">Details</h3>
        <dl className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-[13px]">
          <Row label="Source">{PROVENANCE_LABEL[sourceOf(asset)]}</Row>
          <Row label="Size">{`${asset.width}×${asset.height}`}</Row>
          <Row label="File size">{Math.max(1, Math.round(asset.bytes / 1024))} KB</Row>
          <Row label="Added">{day(asset.createdAt)}</Row>
          <Row label="Added by">{asset.createdBy}</Row>
          {src.kind === 'uploaded' && (
            <>
              <Row label="Filename">{src.filename}</Row>
              <Row label="Rights">
                Rights confirmed by {src.rightsConfirmedBy} on {day(src.rightsConfirmedAt)}
              </Row>
            </>
          )}
          {src.kind === 'generated' && (
            <>
              <Row label="Model">{src.model}</Row>
              <Row label="Seed">{src.seed}</Row>
            </>
          )}
        </dl>

        {src.kind === 'generated' && (
          <details className="mt-3 rounded-lg border border-border-divider bg-surface-white p-3">
            <summary className="cursor-pointer text-[12px] font-semibold text-text-secondary">Prompt</summary>
            <pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-[11px] leading-relaxed text-text-secondary">
              {src.prompt}
            </pre>
          </details>
        )}

        {src.kind === 'generated' && (src.referenceIds?.length ?? 0) > 0 && (
          <div className="mt-3">
            <p className="mb-2 text-[12px] font-semibold text-text-primary">Made from references</p>
            <div className="flex flex-wrap gap-2">
              {src.referenceIds!.map((id) => {
                const ref = assets.find((a) => a.id === id)
                return ref ? (
                  <AppImage key={id} src={assetRef(id)} alt={ref.alt || 'Reference image'} className="aspect-[4/3] w-20 rounded-lg object-cover" />
                ) : (
                  <span
                    key={id}
                    className="inline-flex aspect-[4/3] w-20 items-center justify-center rounded-lg border border-dashed border-border-strong text-center text-[11px] text-text-tertiary"
                  >
                    Reference deleted
                  </span>
                )
              })}
            </div>
          </div>
        )}
      </section>

      {asset.tags.length > 0 && (
        <section>
          <h3 className="mb-2 text-[12px] font-semibold text-text-primary">Tags</h3>
          <ul aria-label="Tags" className="flex flex-wrap gap-1.5">
            {asset.tags.map((t) => (
              <li key={t} className="inline-flex">
                <Badge variant="neutral">{t}</Badge>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Usage is what makes reuse deliberate, and what a delete is checked against. */}
      <section>
        <h3 className="mb-2 text-[12px] font-semibold text-text-primary">Used by</h3>
        {users.length === 0 ? (
          <p className="text-[13px] text-text-secondary">Not used by any item</p>
        ) : (
          <ul aria-label="Used by" className="divide-y divide-border-divider rounded-lg border border-border-default">
            {users.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                <div className="mr-auto min-w-0">
                  <Link
                    to={`/content/${KIND_ROUTE[u.kind]}/${u.id}`}
                    className="block truncate text-[13px] font-semibold text-primary underline underline-offset-2"
                  >
                    {titleFor(u)}
                  </Link>
                  <p className="text-[11px] text-text-tertiary">{capitalise(KIND_NOUN[u.kind])}</p>
                </div>
                <StatusBadge status={u.status} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {canDelete && <DeleteImage verdict={canDeleteAsset(asset.id, items)} onDelete={onDelete} />}
    </>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-[12px] text-text-tertiary">{label}</dt>
      <dd className="min-w-0 break-words text-text-primary">{children}</dd>
    </>
  )
}

/**
 * The verdict is said inline, never only in a tooltip. The two blocked cases
 * differ because the remedy differs: a draft can be pointed elsewhere, a
 * published item has to be unpublished first.
 */
function DeleteImage({ verdict, onDelete }: { verdict: DeleteVerdict; onDelete: () => void }) {
  const [confirming, setConfirming] = useState(false)
  let body: ReactNode
  if (!verdict.allowed) {
    const n = verdict.users.length
    body = (
      <p className="text-[13px] text-text-secondary">
        {verdict.reason === 'published'
          ? 'Live content uses this image — unpublish it first.'
          : `Used by ${n} item${n === 1 ? '' : 's'} — point them at another image before deleting.`}
      </p>
    )
  } else if (confirming) {
    body = (
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto text-[13px] font-semibold text-text-primary">Delete permanently? This can't be undone.</p>
        <Button variant="danger" size="sm" onClick={onDelete}>
          Delete
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
          Keep
        </Button>
      </div>
    )
  } else {
    body = (
      <Button variant="danger" size="sm" icon="remove" onClick={() => setConfirming(true)}>
        Delete image
      </Button>
    )
  }
  return (
    <section className="border-t border-border-divider pt-4">
      <h3 className="mb-2 text-[12px] font-semibold text-text-primary">Delete</h3>
      {body}
    </section>
  )
}
