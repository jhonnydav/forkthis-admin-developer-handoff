import { PLACEHOLDER_INK, PLACEHOLDER_PALETTES } from '@/theme/tokens'
import { OUTPUT_HEIGHT, OUTPUT_WIDTH, type GenerateRequest, type GeneratedImage, type ImageProvider } from '@/lib/imageProvider/types'

/**
 * The simulated provider (D-12, as with PDF extraction).
 *
 * **It deliberately does not attempt photorealism.** A convincing fake is
 * the trap: an operator who believes a stub generated their image will ship
 * it, and the review checklist in `AI-IMAGERY.md` cannot catch what it
 * cannot see. So the output is an obvious diagram of a plate — flat shapes
 * in the house palette, legible at thumbnail size, unmistakably not a
 * photograph. It exercises every part of the pipeline (bytes, storage,
 * adoption, review, display) while being impossible to mistake for output.
 *
 * Deterministic, like `extractor.ts`: the same prompt and seed always yield
 * the same image, so re-opening a job is never surprising.
 */

function hashOf(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

function svgFor(prompt: string, seed: number, refKey = ''): string {
  const h = hashOf(`${prompt}:${seed}:${refKey}`)
  const palette = PLACEHOLDER_PALETTES[h % PLACEHOLDER_PALETTES.length]
  const [bg, food, accent, vessel] = palette
  const isBowl = /overhead 90-degree/.test(prompt)
  const cx = OUTPUT_WIDTH / 2
  const cy = OUTPUT_HEIGHT / 2
  const r = 250

  // Three to five deterministic "components" arranged around the centre.
  const count = 3 + (h % 3)
  const blobs = Array.from({ length: count }, (_, i) => {
    const a = ((h >> (i * 3)) % 360) * (Math.PI / 180) + (i * 2 * Math.PI) / count
    const dist = 60 + ((h >> i) % 70)
    const rad = 46 + ((h >> (i + 5)) % 40)
    const x = cx + Math.cos(a) * dist
    const y = cy + Math.sin(a) * dist
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rad}" fill="${i % 2 ? accent : food}" opacity="0.9"/>`
  }).join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OUTPUT_WIDTH}" height="${OUTPUT_HEIGHT}" viewBox="0 0 ${OUTPUT_WIDTH} ${OUTPUT_HEIGHT}" role="img">
<rect width="${OUTPUT_WIDTH}" height="${OUTPUT_HEIGHT}" fill="${bg}"/>
${isBowl
    ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${vessel}"/><circle cx="${cx}" cy="${cy}" r="${r - 34}" fill="${bg}" opacity="0.55"/>`
    : `<ellipse cx="${cx}" cy="${cy}" rx="${r + 30}" ry="${r - 60}" fill="${vessel}"/>`}
${blobs}
<text x="${cx}" y="${OUTPUT_HEIGHT - 34}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="26" fill="${PLACEHOLDER_INK}">${refKey ? 'SIMULATED from reference — not a photograph' : 'SIMULATED — not a photograph'}</text>
</svg>`
}

export const mockProvider: ImageProvider = {
  id: 'mock',
  billable: false,
  async generate(req: GenerateRequest, signal?: AbortSignal): Promise<GeneratedImage[]> {
    // A real provider takes seconds; collapsing that to zero would hide
    // every loading and abort path from the person building against it.
    await delay(450, signal)
    // Keyed by what the reference *contains*, not its size and type: two
    // different photos of the same byte length must not produce the same
    // output. Hashing the first 64 KB plus the size keeps a 10 MB upload
    // cheap while still telling real photographs apart.
    const refKey = (
      await Promise.all((req.references ?? []).map(async (r) => `${r.mime}:${await bytesKey(r.blob)}`))
    ).join('|')
    return Array.from({ length: req.count }, (_, i) => {
      const seed = req.seed + i
      const svg = svgFor(req.prompt, seed, refKey)
      return {
        blob: new Blob([svg], { type: 'image/svg+xml' }),
        width: OUTPUT_WIDTH,
        height: OUTPUT_HEIGHT,
        mime: 'image/svg+xml',
        seed,
      }
    })
  },
}

const HASHED_BYTES = 64 * 1024

/** A content hash of a blob's leading bytes and its size. FileReader rather
 * than `blob.arrayBuffer()`, because jsdom's Blob implements neither
 * `arrayBuffer()` nor `text()` and the mock must behave the same in tests. */
async function bytesKey(blob: Blob): Promise<number> {
  const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as ArrayBuffer)
    reader.onerror = () => reject(reader.error)
    reader.readAsArrayBuffer(blob.slice(0, HASHED_BYTES))
  })
  const bytes = new Uint8Array(buffer)
  // Numeric loop, not `String.fromCharCode(...bytes)` — spreading 64 KB of
  // arguments overflows the stack.
  let h = 0
  for (let i = 0; i < bytes.length; i++) h = (h * 31 + bytes[i]) | 0
  return hashOf(`${blob.size}:${h}`)
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'))
    const t = setTimeout(resolve, ms)
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(t)
        reject(new DOMException('Aborted', 'AbortError'))
      },
      { once: true },
    )
  })
}
