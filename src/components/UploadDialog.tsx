import { Notice } from '@/components/ui/Feedback'
import { ModalSurface, Button, Field, Textarea } from '@/components/ui'
import { Input } from "@/components/ui/Field"
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import clsx from 'clsx'
import { HugeiconsIcon } from '@hugeicons/react'
import type { Asset } from '@/models/asset'
import { ACCEPTED_UPLOAD_TYPES, validateUpload, type Decoder } from '@/lib/uploadImage'
import { saveUpload } from '@/state/assetStore'
import { getRole } from '@/state/session'

import { AppIcons } from '@/theme/icons'

/**
 * Upload a photograph into the library (IMAGE-GENERATION-SPEC §19.3, PRD
 * FR-42). Two things are required before it can be saved, and both are the
 * point rather than friction: alt text, which nothing else can supply, and a
 * rights attestation, which is recorded on the asset so a reviewer — and the
 * Q-18 disclosure policy, when it lands — can see who confirmed it and when.
 *
 * The preview goes through a plain object URL on a CSS background rather
 * than an <img>: design-qa #6 reserves <img> for AppImage, which resolves
 * stored references, and this file is not stored yet.
 */
export function UploadDialog({
  title = 'Upload an image',
  tags,
  onSaved,
  onClose,
  decode,
  hasRoom,
  initialFile,
}: {
  title?: string
  tags?: string[]
  onSaved: (asset: Asset) => void
  onClose: () => void
  decode?: Decoder
  hasRoom?: (bytes: number) => Promise<boolean>
  /** A file already in hand — e.g. dropped on the media library page before
   * this dialog existed to catch it. Applied once, on mount, so a later
   * re-render (the drop site clearing its own state) can't re-trigger it. */
  initialFile?: File
}) {
  const inputId = useId()
  const rightsHintId = useId()
  const [file, setFile] = useState<File | null>(null)
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [alt, setAlt] = useState('')
  const [rights, setRights] = useState(false)
  const [saving, setSaving] = useState(false)
  const [dragging, setDragging] = useState(false)
  /** Which choice is current. Validation is async (decode, quota), so an
   * older file can finish after a newer one was chosen; only the latest
   * request may write its result. */
  const requestRef = useRef(0)

  const previewUrl = useMemo(
    () => (file && typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : null),
    [file],
  )

  useEffect(() => {
    if (!previewUrl) return
    return () => URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  const choose = async (next: File | undefined) => {
    if (!next) return
    const request = ++requestRef.current
    setError(null)
    setSize(null)
    setFile(null)
    const check = await validateUpload(next, { decode, hasRoom })
    if (request !== requestRef.current) return
    if (!check.ok) {
      setError(check.reason)
      return
    }
    setFile(next)
    setSize({ width: check.width, height: check.height })
  }

  // Mount-only: applies a file handed in from the drop site exactly once.
  // initialFile and choose are deliberately excluded from deps — this is
  // not meant to re-run if either identity changes later in the dialog's
  // lifetime, only on the initial mount.
  useEffect(() => {
    if (initialFile) void choose(initialFile)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const canSave = file !== null && size !== null && alt.trim() !== '' && rights && !saving

  const save = async () => {
    if (!canSave || !file || !size) return
    setSaving(true)
    try {
      const asset = await saveUpload({ file, ...size, alt, rightsConfirmed: rights, by: getRole() ?? 'unknown', tags })
      onSaved(asset)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the image.')
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center">
      <Button variant="plain" type="button" aria-label="Close upload" onClick={onClose} className="absolute inset-0 bg-text-primary/40" />
      <ModalSurface
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return
          // The dialog is the top layer: Escape never reaches the page (or
          // the studio) behind it. It closes only while nothing would be
          // lost — once a file or alt text is in, Cancel is the way out.
          e.stopPropagation()
          if (file === null && alt.trim() === '') onClose()
        }}
        className="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-y-auto rounded-t-2xl border border-border-default bg-surface-card p-5 shadow-raised sm:rounded-2xl"
      >
        <h2 className="text-[15px] font-bold text-brand-navy">{title}</h2>
        <p className="mt-1 text-[12px] text-text-tertiary">JPEG, PNG or WebP, up to 10 MB.</p>

        {/* The input sits just before its label so `peer-focus-visible` can
            show keyboard focus on the drop zone — the input itself is
            visually hidden but stays in the tab order. */}
        <Input unstyled
          id={inputId}
          type="file"
          accept={ACCEPTED_UPLOAD_TYPES.join(',')}
          aria-label="Choose an image"
          className="peer sr-only"
          autoFocus={!initialFile}
          onChange={(e) => void choose(e.target.files?.[0])}
        />
        <label
          htmlFor={inputId}
          onDragOver={(e) => {
            e.preventDefault()
            // The page behind (media, studio) has its own drop target.
            e.stopPropagation()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            e.stopPropagation()
            setDragging(false)
            void choose(e.dataTransfer.files[0])
          }}
          className={clsx(
            'mt-4 flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border border-dashed bg-surface-white bg-cover bg-center text-center',
            'peer-focus-visible:ring-2 peer-focus-visible:ring-focus peer-focus-visible:ring-offset-2',
            dragging ? 'border-indicator' : 'border-border-strong',
          )}
          style={previewUrl ? { backgroundImage: `url(${previewUrl})` } : undefined}
        >
          {!file && (
            <>
              <HugeiconsIcon icon={AppIcons.import} size={22} strokeWidth={1.8} />
              <span className="text-[13px] font-semibold text-text-primary">Drop an image or choose a file</span>
            </>
          )}
          <span className="sr-only">Choose an image</span>
        </label>

        {file && size && (
          <p className="mt-2 flex items-center justify-between text-[12px] text-text-secondary">
            <span className="truncate">{file.name}</span>
            <span className="shrink-0 tabular-nums">{`${size.width}×${size.height}`}</span>
          </p>
        )}

        {error && (
          <Notice tone="error"   className="mt-3 rounded-lg border border-border-strong bg-surface-card px-3 py-2 text-[12px] text-error-red">
            {error}
          </Notice>
        )}

        <div className="mt-4 space-y-4">
          <Field label="Alt text" hint="Describes the image for anyone who cannot see it.">
            <Textarea rows={2} autoFocus={Boolean(initialFile)} value={alt} onChange={(e) => setAlt(e.target.value)} className="resize-none" />
          </Field>
          <label className="flex items-start gap-2 text-[13px] text-text-primary">
            <Input unstyled
              type="checkbox"
              aria-label="We have the right to use this image"
              aria-describedby={rightsHintId}
              checked={rights}
              onChange={(e) => setRights(e.target.checked)}
              className="mt-0.5 size-4 accent-control-on"
            />
            <span>
              We have the right to use this image
              <span id={rightsHintId} className="block text-[11px] text-text-tertiary">
                Recorded with the upload, with your role and the time.
              </span>
            </span>
          </label>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => void save()} disabled={!canSave} loading={saving}>
            {saving ? 'Saving…' : 'Save to library'}
          </Button>
        </div>
      </ModalSurface>
    </div>
  )
}
