import { useCallback, useState, type DragEvent } from 'react'
import clsx from 'clsx'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppImage } from '@/components/AppImage'
import { AssetPicker } from '@/components/AssetPicker'
import { GenerationStudio } from '@/components/GenerationStudio'
import { UploadDialog } from '@/components/UploadDialog'
import { Button, Field, Input } from '@/components/ui'
import { PROVENANCE_LABEL, imageProvenanceOf } from '@/lib/imageProvenance'
import { tagsForItem } from '@/lib/generationSlots'
import { assetRef, parseImageRef } from '@/models/asset'
import type { ContentItem } from '@/models/content'
import { useAssets } from '@/state/assetStore'
import { ImageGenerator } from '@/screens/images/ImageGenerator'
import { AppIcons, type IconName } from '@/theme/icons'
import { providerFor } from '@/lib/imageProvider'
import { MenuItem, Popover } from '@/screens/editor/Popover'
import { NEEDED, fieldId } from '@/screens/editor/sections'

const isFileDrag = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files')

/**
 * The image field, with the configured house style beside it (A-15 →
 * "Content defaults"). This is where imagery is actually chosen, so it is
 * where the rule belongs — a house style filed only in Settings is a rule
 * nobody reads at the moment it applies.
 */
export function ImageSection({
  value,
  onChange,
  item,
  flagged,
  guided = false,
}: {
  value: string
  onChange: (v: string) => void
  item: ContentItem
  flagged: boolean
  guided?: boolean
}) {
  const assets = useAssets()
  const [generating, setGenerating] = useState(false)
  const [picking, setPicking] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [droppedFile, setDroppedFile] = useState<File | undefined>(undefined)
  const [dragOver, setDragOver] = useState(false)
  const [replaceOpen, setReplaceOpen] = useState(false)
  const closeReplace = useCallback(() => setReplaceOpen(false), [])
  const ref = parseImageRef(value)
  const [pathOpen, setPathOpen] = useState(ref.kind === 'path')

  // A generated image has no path to show, so the card renders what it
  // actually is rather than an `asset:` string nobody can read. It also isn't
  // necessarily generated — upload and the library both land here too, so
  // the label reflects the actual provenance.
  const provenance = ref.kind === 'asset' ? `${PROVENANCE_LABEL[imageProvenanceOf(item, assets)]} image` : 'Build image'

  const closeUpload = () => {
    setUploading(false)
    setDroppedFile(undefined)
  }

  return (
    <div id={fieldId('image')}>
      {guided && ref.kind === 'empty' && <p className="mb-3 text-sm text-text-secondary">A photo can be added now or later.</p>}
      {ref.kind !== 'empty' ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <AppImage src={value} alt="" className="aspect-[4/3] w-full max-w-[420px] rounded-lg object-cover" />
          <div className="flex min-w-0 flex-col gap-2">
            <p className="text-[13px] font-semibold text-text-primary">{guided ? 'Photo added' : provenance}</p>
            {!guided && <p className="truncate text-[11px] text-text-tertiary">{value}</p>}
            <div className="flex flex-wrap items-center gap-2">
              <Popover
                open={replaceOpen}
                onClose={closeReplace}
                label="Replace image"
                className="left-0 right-auto w-[220px]"
                trigger={
                  <Button variant="secondary" size="sm" onClick={() => setReplaceOpen((o) => !o)}>
                    Replace
                  </Button>
                }
              >
                <MenuItem icon="generate" onClick={() => (closeReplace(), setGenerating(true))}>
                  Generate a different image
                </MenuItem>
                <MenuItem icon="media" onClick={() => (closeReplace(), setPicking(true))}>
                  Choose from library
                </MenuItem>
                <MenuItem icon="import" onClick={() => (closeReplace(), setUploading(true))}>
                  Upload image
                </MenuItem>
              </Popover>
              <Button variant="ghost" size="sm" onClick={() => onChange('')} className="text-error-red hover:text-error-red">
                Remove
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            if (!isFileDrag(e)) return
            e.preventDefault()
            if (!dragOver) setDragOver(true)
          }}
          onDragLeave={(e) => {
            if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
            setDragOver(false)
          }}
          onDrop={(e) => {
            if (!isFileDrag(e)) return
            e.preventDefault()
            setDragOver(false)
            const file = e.dataTransfer.files[0]
            if (!file) return
            setDroppedFile(file)
            setUploading(true)
          }}
          className={clsx(
            'flex w-full max-w-[420px] flex-col items-center justify-center gap-3 rounded-lg border border-dashed p-4 transition-colors sm:aspect-[4/3]',
            dragOver
              ? 'border-indicator bg-background-warm'
              : flagged
                ? 'border-error-red bg-surface-white'
                : 'border-border-strong bg-surface-white',
          )}
        >
          <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-3">
            <Tile icon="generate" title={providerFor().billable ? 'Generate' : 'Choose example'} hint={providerFor().billable ? 'Create photo options' : 'Browse food photos'} onClick={() => setGenerating(true)} />
            <Tile icon="media" title="Library" hint="Reuse an image" onClick={() => setPicking(true)} />
            <Tile icon="import" title="Upload" hint="JPEG, PNG or WebP" onClick={() => setUploading(true)} />
          </div>
          <p className="text-[11px] text-text-tertiary">or drop an image file here</p>
        </div>
      )}

      {flagged && <p className="mt-1 text-[11px] font-semibold text-error-red">{NEEDED}</p>}

      {!guided && item.kind !== 'restaurant' && (
        <p className="mt-2 text-[11px] text-text-secondary">
          <span className="font-semibold">Photo style:</span> Pure white background, shadowless studio lighting, and a camera angle suited to the dish.
        </p>
      )}

      {/* Hidden over an asset, as before: typing a path would silently replace it. */}
      {!guided && ref.kind !== 'asset' && (
      <details open={pathOpen} onToggle={(e) => setPathOpen(e.currentTarget.open)} className="mt-3">
        <summary className="cursor-pointer text-[12px] font-semibold text-text-secondary">Use a file path instead</summary>
        <div className="mt-2 max-w-[420px]">
          <Field label="Image path">
            <Input
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder="/img/food-cards-v2/…"
            />
          </Field>
        </div>
      </details>
      )}

      {picking && <AssetPicker kind={item.kind} excludeSimulated={item.kind !== 'restaurant'} onPick={onChange} onClose={() => setPicking(false)} />}

      {uploading && (
        <UploadDialog
          tags={tagsForItem(item)}
          initialFile={droppedFile}
          onSaved={(a) => {
            onChange(assetRef(a.id))
            closeUpload()
          }}
          onClose={closeUpload}
        />
      )}

      {generating && (item.kind === 'restaurant' ? <GenerationStudio item={item} onAdopt={onChange} onClose={() => setGenerating(false)} />
        : <div className="mt-4 grid gap-2">
          <ImageGenerator lockedItem={item} onUse={(v) => { onChange(v); setGenerating(false) }} />
          <div><Button variant="ghost" size="sm" onClick={() => setGenerating(false)}>Close photo choices</Button></div>
        </div>)}
    </div>
  )
}

function Tile({ icon, title, hint, onClick }: { icon: IconName; title: string; hint: string; onClick: () => void }) {
  return (
    <Button variant="plain"
      type="button"
      onClick={onClick}
      className="flex flex-row items-center gap-3 rounded-lg border border-border-default bg-surface-card px-3 py-3 text-left outline-none transition-colors hover:border-text-tertiary focus-visible:ring-2 focus-visible:ring-focus sm:flex-col sm:gap-1 sm:text-center"
    >
      <HugeiconsIcon icon={AppIcons[icon]} size={20} strokeWidth={1.8} className="shrink-0 text-text-secondary" aria-hidden />
      <span className="flex flex-col">
        <span className="text-[13px] font-semibold text-text-primary">{title}</span>
        <span className="text-[11px] text-text-tertiary">{hint}</span>
      </span>
    </Button>
  )
}
