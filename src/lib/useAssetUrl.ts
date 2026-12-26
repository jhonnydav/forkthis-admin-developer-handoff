import { useEffect, useState } from 'react'
import { parseImageRef } from '@/models/asset'
import { byteStore } from '@/lib/assetBytes'

type Resolution = { url: string | null; loading: boolean; missing: boolean }

/**
 * Resolve an image reference to something `<img src>` can use.
 *
 * A path is already a URL and is derived during render; only an `asset:`
 * reference needs the effect, because IndexedDB is the external system this
 * synchronises with. Deriving the easy cases rather than pushing them
 * through `setState` keeps the effect to the one thing it is for — the
 * linter is right that anything else is a cascading render.
 *
 * The object URL is revoked when the component unmounts or the reference
 * changes. An un-revoked blob URL per thumbnail is a leak that only shows up
 * after a long session, which is exactly when nobody is looking for it.
 */
export function useAssetUrl(ref: string | undefined): Resolution {
  const parsed = parseImageRef(ref)
  const assetId = parsed.kind === 'asset' ? parsed.id : null
  const [resolved, setResolved] = useState<{ id: string; url: string | null } | null>(null)

  useEffect(() => {
    if (!assetId) return

    let objectUrl: string | null = null
    let cancelled = false

    byteStore()
      .get(assetId)
      .then((blob) => {
        if (cancelled) return
        // A reference whose bytes are gone resolves to `url: null` rather
        // than staying pending — a spinner that never finishes is
        // indistinguishable from a slow one.
        objectUrl = blob ? URL.createObjectURL(blob) : null
        setResolved({ id: assetId, url: objectUrl })
      })
      .catch(() => {
        if (!cancelled) setResolved({ id: assetId, url: null })
      })

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [assetId])

  if (parsed.kind === 'empty') return { url: null, loading: false, missing: false }
  if (parsed.kind === 'path') {
    // `app-web` builds these as sized .webp variants (`-640`/`-1024`/`-1600`)
    // and picks 1024 as its default `<img src>`; the suffix lives here so
    // the stored value stays a plain path, matching the consumer app's payload.
    const path = parsed.path
    if (/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(path)) return { url: path, loading: false, missing: false }
    const safe = (path.startsWith('/') && !path.startsWith('//') && !path.includes('\\')) || /^https:\/\//i.test(path)
    if (!safe) return { url: null, loading: false, missing: true }
    const url = /\.(?:webp|png|jpe?g|avif)(?:[?#]|$)/i.test(path) || /^https:\/\//i.test(path) ? path : path + '-1024.webp'
    return { url, loading: false, missing: false }
  }
  // Comparing the id guards the window between a changed ref and the
  // effect's result — without it a stale blob shows under a new reference.
  if (!resolved || resolved.id !== parsed.id) return { url: null, loading: true, missing: false }
  return { url: resolved.url, loading: false, missing: resolved.url === null }
}
