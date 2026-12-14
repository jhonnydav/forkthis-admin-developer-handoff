import { afterEach, describe, expect, it, vi } from 'vitest'
import { providerFor } from '@/lib/imageProvider'
import { mockProvider } from '@/lib/imageProvider/mock'

/** jsdom's Blob implements neither `text()` nor `arrayBuffer()`, so reading
 * one goes through FileReader. Reading the actual bytes matters here: the
 * determinism and the SIMULATED marker are properties of what a provider
 * hands back, not of the function that built it. */
const blobText = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsText(blob)
  })

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('provider selection', () => {
  it('is the mock unless an endpoint is configured', () => {
    expect(providerFor().id).toBe('mock')
    expect(providerFor().billable).toBe(false)
  })

  it('switches to the endpoint when the variable is set, with no code change', () => {
    vi.stubEnv('VITE_IMAGE_API_URL', 'https://example.test/generate')
    expect(providerFor().id).toBe('http')
    expect(providerFor().billable).toBe(true)
  })

  it('treats an empty variable as unset rather than as a URL', () => {
    // An empty string is what a half-configured .env produces, and fetching
    // "" resolves against the current origin — a request to the console
    // itself, which would fail in a way that looks like a provider outage.
    vi.stubEnv('VITE_IMAGE_API_URL', '')
    expect(providerFor().id).toBe('mock')
  })
})

describe('the mock provider', () => {
  it('returns exactly the requested number of variants', async () => {
    const out = await mockProvider.generate({ prompt: 'a bowl of soup', count: 4, seed: 1 })
    expect(out).toHaveLength(4)
    expect(out.every((v) => v.blob.size > 0)).toBe(true)
  })

  it('is deterministic — the same prompt and seed give the same bytes', async () => {
    const a = await mockProvider.generate({ prompt: 'lentil soup', count: 2, seed: 7 })
    const b = await mockProvider.generate({ prompt: 'lentil soup', count: 2, seed: 7 })
    expect(await blobText(a[0].blob)).toBe(await blobText(b[0].blob))
    expect(await blobText(a[1].blob)).toBe(await blobText(b[1].blob))
  })

  it('gives each variant its own seed, so four variants differ', async () => {
    const out = await mockProvider.generate({ prompt: 'lentil soup', count: 4, seed: 7 })
    expect(out.map((v) => v.seed)).toEqual([7, 8, 9, 10])
    const texts = await Promise.all(out.map((v) => blobText(v.blob)))
    expect(new Set(texts).size).toBeGreaterThan(1)
  })

  it('says on the image that it is simulated', async () => {
    // D-12 in a new place: a mock that does not announce itself gets
    // shipped. The marker is in the bytes, so it survives being downloaded,
    // pasted into a deck, or looked at without the console around it.
    const [first] = await mockProvider.generate({ prompt: 'x', count: 1, seed: 0 })
    expect(await blobText(first.blob)).toContain('SIMULATED')
  })

  it('rejects when aborted mid-flight', async () => {
    const controller = new AbortController()
    const promise = mockProvider.generate({ prompt: 'x', count: 4, seed: 0 }, controller.signal)
    controller.abort()
    await expect(promise).rejects.toThrow(/abort/i)
  })
})

describe('references', () => {
  const ref = (size: number, mime = 'image/png') => ({ blob: new Blob([new Uint8Array(size)], { type: mime }), mime })

  it('mock output responds to a reference and is stable for the same one', async () => {
    const plain = await mockProvider.generate({ prompt: 'p', count: 1, seed: 7 })
    const withRef = await mockProvider.generate({ prompt: 'p', count: 1, seed: 7, references: [ref(1234)] })
    const again = await mockProvider.generate({ prompt: 'p', count: 1, seed: 7, references: [ref(1234)] })
    const other = await mockProvider.generate({ prompt: 'p', count: 1, seed: 7, references: [ref(99999)] })
    const [a, b, c, d] = await Promise.all([plain, withRef, again, other].map((r) => blobText(r[0].blob)))
    expect(b).not.toBe(a)
    expect(c).toBe(b)
    expect(d).not.toBe(b)
    expect(b).toContain('SIMULATED from reference — not a photograph')
    expect(a).toContain('SIMULATED — not a photograph')
  })

  it('mock output tells apart two references of equal size but different content', async () => {
    const bytes = (fill: number) => ({ blob: new Blob([new Uint8Array(2048).fill(fill)], { type: 'image/png' }), mime: 'image/png' })
    const [a] = await mockProvider.generate({ prompt: 'p', count: 1, seed: 7, references: [bytes(1)] })
    const [b] = await mockProvider.generate({ prompt: 'p', count: 1, seed: 7, references: [bytes(200)] })
    expect(await blobText(a.blob)).not.toBe(await blobText(b.blob))
  })

  it('http sends multipart with every reference when present, JSON otherwise', async () => {
    const calls: RequestInit[] = []
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      calls.push(init)
      return new Response(JSON.stringify({ images: [{ b64: btoa('x'), mime: 'image/png' }] }), { status: 200 })
    })
    const { httpProvider } = await import('@/lib/imageProvider/http')
    const p = httpProvider('https://example.test/generate')
    await p.generate({ prompt: 'p', count: 4, seed: 1 })
    await p.generate({ prompt: 'p', count: 4, seed: 1, references: [ref(10), ref(20, 'image/jpeg')] })
    expect(typeof calls[0].body).toBe('string')
    expect((calls[0].headers as Record<string, string>)['content-type']).toBe('application/json')
    const form = calls[1].body as FormData
    expect(form).toBeInstanceOf(FormData)
    expect(form.get('prompt')).toBe('p')
    expect(form.get('count')).toBe('4')
    expect(form.get('seed')).toBe('1')
    expect(form.getAll('reference')).toHaveLength(2)
    expect(calls[1].headers).toBeUndefined()

    const studio = { ratio: '4:5', size: '2K', mode: 'fast-hack', camera: 'side', edit: true } as const
    await p.generate({ prompt: 'p', count: 4, seed: 1, references: [ref(10)], studio })
    const editing = calls[2].body as FormData
    expect(editing.get('camera')).toBe('side')
    expect(editing.get('ratio')).toBe('4:5')
    expect(editing.get('edit')).toBe('true')
  })
})
