import '@testing-library/jest-dom/vitest'

/**
 * Give the tests a working `localStorage`.
 *
 * Node 25 exposes its own `localStorage` global, which throws unless the
 * process was started with a valid `--localstorage-file`. Vitest's jsdom
 * environment does not overwrite a global that already exists, so jsdom's
 * working implementation was shadowed by the broken one — `window.
 * localStorage` and `globalThis.localStorage` were the same unusable
 * object.
 *
 * The visible symptom was one failing persistence test. The quieter problem
 * was the rest: every store wraps its reads and writes in try/catch so the
 * console still works where storage is unavailable, so the other
 * persistence assertions were passing over a store that never stored
 * anything.
 */
class MemoryStorage implements Storage {
  #map = new Map<string, string>()
  get length(): number {
    return this.#map.size
  }
  key(i: number): string | null {
    return [...this.#map.keys()][i] ?? null
  }
  getItem(k: string): string | null {
    return this.#map.get(k) ?? null
  }
  setItem(k: string, v: string): void {
    this.#map.set(k, String(v))
  }
  removeItem(k: string): void {
    this.#map.delete(k)
  }
  clear(): void {
    this.#map.clear()
  }
}

if (typeof globalThis.localStorage?.getItem !== 'function') {
  const storage = new MemoryStorage()
  for (const target of [globalThis, window]) {
    Object.defineProperty(target, 'localStorage', {
      value: storage,
      configurable: true,
      writable: true,
    })
  }
}

// jsdom does not implement scrolling into view. The image studio follows a new
// run down the page; tests that care spy on it.
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {}
}
