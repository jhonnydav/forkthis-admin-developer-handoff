/**
 * Where generated image bytes actually live.
 *
 * Not localStorage. It holds ~5MB, and every other store in this console
 * wraps its writes in `try/catch` so the app survives storage being
 * unavailable — which means a handful of images would exhaust the quota and
 * fail **silently**, leaving content that references an image nobody can
 * see. That is the failure class the 2026-09-05 audit spent its time on, so
 * this module is deliberately the opposite: **it throws.** A caller that
 * cannot store an image must say so rather than render a placeholder and
 * let the editor believe the image was kept.
 */

const DB_NAME = 'forkthis-admin-assets'
const DB_VERSION = 1
const STORE = 'bytes'

export class AssetStorageError extends Error {}

export interface ByteStore {
  readonly kind: 'indexeddb' | 'memory'
  put(id: string, blob: Blob): Promise<void>
  get(id: string): Promise<Blob | null>
  remove(ids: string[]): Promise<void>
  keys(): Promise<string[]>
}

/** In-memory, used where IndexedDB does not exist (the jsdom test
 * environment, and any browser mode that blocks it). It is a real store for
 * the session and is honest about not surviving a reload — `kind` is
 * surfaced so the UI can say so rather than quietly losing work. */
function memoryStore(): ByteStore {
  const map = new Map<string, Blob>()
  return {
    kind: 'memory',
    async put(id, blob) {
      map.set(id, blob)
    },
    async get(id) {
      return map.get(id) ?? null
    },
    async remove(ids) {
      for (const id of ids) map.delete(id)
    },
    async keys() {
      return [...map.keys()]
    },
  }
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(new AssetStorageError(req.error?.message ?? 'Could not open storage'))
  })
}

function tx<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(STORE, mode)
        const request = fn(transaction.objectStore(STORE))
        request.onsuccess = () => resolve(request.result)
        request.onerror = () =>
          reject(new AssetStorageError(request.error?.message ?? 'Image storage failed'))
        transaction.onabort = () =>
          reject(
            new AssetStorageError(
              transaction.error?.name === 'QuotaExceededError'
                ? 'Out of image storage. Delete unused images and try again.'
                : (transaction.error?.message ?? 'Image storage failed'),
            ),
          )
      }),
  )
}

function indexedDbStore(): ByteStore {
  return {
    kind: 'indexeddb',
    put: (id, blob) => tx('readwrite', (s) => s.put(blob, id) as IDBRequest<unknown>).then(() => undefined),
    get: (id) => tx<Blob | undefined>('readonly', (s) => s.get(id)).then((b) => b ?? null),
    remove: (ids) =>
      Promise.all(
        ids.map((id) => tx('readwrite', (s) => s.delete(id) as IDBRequest<unknown>)),
      ).then(() => undefined),
    keys: () => tx<IDBValidKey[]>('readonly', (s) => s.getAllKeys()).then((k) => k.map(String)),
  }
}

let store: ByteStore | null = null

export function byteStore(): ByteStore {
  if (store) return store
  store = typeof indexedDB === 'undefined' ? memoryStore() : indexedDbStore()
  return store
}

/**
 * Refuse a run that cannot be kept, rather than generating four images and
 * discovering the quota afterwards. `estimate()` is unavailable in some
 * browsers, and an unknown quota is not a reason to block work — so an
 * absent estimate passes.
 */
export async function hasRoomFor(bytes: number): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return true
  try {
    const { quota, usage } = await navigator.storage.estimate()
    if (typeof quota !== 'number' || typeof usage !== 'number') return true
    return quota - usage > bytes
  } catch {
    return true
  }
}

/** Test-only: drop the memoised store so a test can pick a different one. */
export function resetByteStoreForTests(next: ByteStore | null = null): void {
  store = next
}
