import { reportWrite } from '@/state/storageHealth'
import { useSyncExternalStore } from 'react'
import type { Asset, AssetId } from '@/models/asset'
import { byteStore } from '@/lib/assetBytes'

/**
 * Asset **metadata**, following the shape of `contentStore` and
 * `ingestionStore`: one dispatch surface, its own localStorage key,
 * `useSyncExternalStore`. The bytes are elsewhere (`lib/assetBytes.ts`) —
 * see that file for why the split is not optional.
 */

const STORAGE_KEY = 'forkthis-admin:assets'

let assets: Asset[] = readInitial()
const listeners = new Set<() => void>()

function readInitial(): Asset[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) return JSON.parse(stored) as Asset[]
  } catch {
    /* fall through to empty */
  }
  return []
}

function persist(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(assets))
    reportWrite(true)
  } catch {
    reportWrite(false)
    /* Metadata is small; a failure here is storage being unavailable
     * entirely, which the session already tolerates. The *bytes* are the
     * thing that will exhaust a quota, and that store throws. */
  }
}

function notify(): void {
  for (const l of listeners) l()
}

export function getAssets(): Asset[] {
  return assets
}

export const assetById = (id: AssetId): Asset | undefined => assets.find((a) => a.id === id)

/** Metadata and bytes are written together, bytes first: an Asset row whose
 * blob is missing renders as a broken image, while a blob with no row is
 * merely unreferenced and gets collected. If one of the two must fail, fail
 * on the recoverable side. */
export async function addAsset(asset: Asset, blob: Blob): Promise<void> {
  await byteStore().put(asset.id, blob)
  assets = [...assets, asset]
  persist()
  notify()
}

export function updateAsset(id: AssetId, patch: Partial<Asset>): void {
  assets = assets.map((a) => (a.id === id ? { ...a, ...patch } : a))
  persist()
  notify()
}

/** Promote one variant to the library. */
export function adoptAsset(id: AssetId, alt: string): void {
  updateAsset(id, { state: 'library', alt })
}

/** Edit a library image's alt text. Refuses empty for the same reason
 * `saveUpload` does — alt text is the one thing nothing else can supply —
 * and refuses provisional variants, which nobody has chosen yet. */
export function setAssetAlt(id: AssetId, alt: string): void {
  const asset = assetById(id)
  if (!asset || asset.state !== 'library') throw new Error('Only library images can be edited.')
  const next = alt.trim()
  if (next === '') throw new Error('Alt text is required.')
  updateAsset(id, { alt: next })
}

export async function removeAssets(ids: AssetId[]): Promise<void> {
  if (ids.length === 0) return
  await byteStore().remove(ids)
  const drop = new Set(ids)
  assets = assets.filter((a) => !drop.has(a.id))
  persist()
  notify()
}

/**
 * Collect provisional assets left behind by runs that were abandoned,
 * failed, or interrupted by a reload.
 *
 * `keep` is the set still owned by a live job. Anything provisional outside
 * it is a variant nobody chose — invisible, because the library only shows
 * `library` state, and therefore invisible storage growth if never removed.
 */
export async function collectProvisional(keep: Set<AssetId>): Promise<number> {
  const orphans = assets.filter((a) => a.state === 'provisional' && !keep.has(a.id))
  if (orphans.length === 0) return 0
  await removeAssets(orphans.map((a) => a.id))
  return orphans.length
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useAssets(): Asset[] {
  return useSyncExternalStore(subscribe, getAssets)
}

const newAssetId = (): AssetId =>
  `asset_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`

/** Save a validated upload straight into the library (§19.3). An upload is
 * a deliberate act, not a variant, so it is never provisional. The two
 * required fields are enforced here as well as in the dialog: the store is
 * the last place a missing attestation could be caught. */
export async function saveUpload(input: {
  file: File
  width: number
  height: number
  alt: string
  rightsConfirmed: boolean
  by: string
  tags?: string[]
}): Promise<Asset> {
  if (input.alt.trim() === '') throw new Error('Alt text is required.')
  if (!input.rightsConfirmed) throw new Error('Confirm you have the right to use this image.')
  const now = new Date().toISOString()
  const asset: Asset = {
    id: newAssetId(),
    state: 'library',
    alt: input.alt.trim(),
    mime: input.file.type,
    width: input.width,
    height: input.height,
    bytes: input.file.size,
    imageSource: { kind: 'uploaded', filename: input.file.name, rightsConfirmedBy: input.by, rightsConfirmedAt: now },
    tags: input.tags ?? [],
    createdAt: now,
    createdBy: input.by,
  }
  await addAsset(asset, input.file)
  return asset
}

/** Test-only. */
export function resetAssetsForTests(seed: Asset[] = []): void {
  assets = seed
  persist()
  notify()
}
