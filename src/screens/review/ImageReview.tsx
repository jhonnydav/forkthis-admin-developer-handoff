import { AppImage } from '@/components/AppImage'
import { Badge } from '@/components/ui'
import { assetRef, type Asset } from '@/models/asset'
import type { ContentItem } from '@/models/content'
import { titleFor } from '@/lib/contentDisplay'
import { PROVENANCE_LABEL, assetOf, generatedAssetFor, imageOf, imageProvenanceOf } from '@/lib/imageProvenance'

/**
 * What the approver needs in order to decide about the picture: the picture,
 * where it came from, and what was asked for if it was generated. The
 * `AI-IMAGERY.md` checks to run against it sit in the Checks section.
 *
 * This screen once showed nutrition figures and no picture, so an approver
 * could not ask the only question that matters about imagery: is this a
 * claim I am willing to publish?
 */
export function ImageReview({ item, assets }: { item: ContentItem; assets: Asset[] }) {
  const provenance = imageProvenanceOf(item, assets)
  const generated = generatedAssetFor(item, assets)
  const source = assetOf(item, assets)
  const src = imageOf(item)
  const gen = generated?.imageSource.kind === 'generated' ? generated.imageSource : null

  return (
    <>
      <div className="mb-3">
        <Badge variant="source">{PROVENANCE_LABEL[provenance]}</Badge>
      </div>

      {provenance === 'none' ? (
        <p className="text-[13px] text-text-secondary">
          This item carries no image. Publishing it leaves a placeholder in the app.
        </p>
      ) : (
        <>
          <AppImage
            foodArtwork={item.kind!=='restaurant'}
            src={src ?? ''}
            alt={source?.alt ?? titleFor(item)}
            className="mb-4 aspect-square w-full max-w-[520px] rounded-lg object-contain"
          />

          <dl className="grid gap-x-4 gap-y-2 text-[13px] sm:grid-cols-[120px_minmax(0,1fr)]">
            {source?.alt !== undefined && (
              <>
                <dt className="text-[12px] text-text-tertiary">Alt text</dt>
                <dd className="text-text-primary">
                  {source.alt || <span className="font-semibold text-error-red">missing</span>}
                </dd>
              </>
            )}

            {source?.imageSource.kind === 'uploaded' && (
              <>
                <dt className="text-[12px] text-text-tertiary">Source</dt>
                <dd className="text-text-secondary">
                  Uploaded as{' '}
                  <span className="font-semibold text-text-primary">{source.imageSource.filename}</span> ·
                  rights confirmed by {source.imageSource.rightsConfirmedBy} on{' '}
                  {new Date(source.imageSource.rightsConfirmedAt).toLocaleDateString()}
                </dd>
              </>
            )}

            {gen && (
              <>
                <dt className="text-[12px] text-text-tertiary">Model</dt>
                <dd className="text-text-primary">{gen.model}</dd>
              </>
            )}
          </dl>

          {gen && (
            <details className="mt-3 rounded-lg border border-border-divider bg-surface-white p-3">
              <summary className="cursor-pointer text-[12px] font-semibold text-text-secondary">
                What was asked for
              </summary>
              {/* The audit trail. It shows the brand substitution too, so
                  a reviewer can see the request as it was actually sent
                  rather than as the title reads. */}
              <pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-[11px] leading-relaxed text-text-secondary">
                {gen.prompt}
              </pre>
            </details>
          )}

          {gen && (gen.referenceIds?.length ?? 0) > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-[12px] font-semibold text-text-primary">Made from references</p>
              <div className="flex flex-wrap gap-2">
                {gen.referenceIds!.slice(0, 3).map((id) => {
                  const refAsset = assets.find((a) => a.id === id)
                  return refAsset ? (
                    <AppImage
                      key={id}
                      src={assetRef(id)}
                      alt={refAsset.alt || 'Reference image'}
                      className="aspect-[4/3] w-20 rounded-lg object-cover"
                    />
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
        </>
      )}
    </>
  )
}
