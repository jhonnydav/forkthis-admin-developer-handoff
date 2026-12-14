import {
  OUTPUT_HEIGHT,
  OUTPUT_WIDTH,
  ProviderError,
  type GenerateRequest,
  type GeneratedImage,
  type ImageProvider,
} from '@/lib/imageProvider/types'

/**
 * The real provider — an endpoint that holds the credential.
 *
 * The key is never sent from here and never appears in the bundle: this
 * posts a prompt to a URL and receives images. Anything else would publish
 * the credential to every visitor, since a browser bundle is public by
 * definition.
 *
 * The response contract is deliberately small — a JSON array of base64
 * images — so the endpoint can front any provider without this file
 * knowing which.
 */
type HttpResponse = {
  images: { b64: string; mime?: string; width?: number; height?: number; whiteEdgeVerified?: boolean }[]
  model?: string
  costUsd?: number
}

export function httpProvider(url: string): ImageProvider {
  return {
    id: 'http',
    billable: true,
    async generate(req: GenerateRequest, signal?: AbortSignal): Promise<GeneratedImage[]> {
      const refs = req.references ?? []
      let init: RequestInit
      if (refs.length > 0) {
        // Multipart only when references exist, so the JSON contract every
        // existing endpoint was built against is unchanged. No content-type
        // header: the browser must set the multipart boundary itself.
        const form = new FormData()
        form.set('prompt', req.prompt)
        form.set('count', String(req.count))
        form.set('seed', String(req.seed))
        form.set('width', String(OUTPUT_WIDTH))
        form.set('height', String(OUTPUT_HEIGHT))
        if (req.studio) for (const [key, value] of Object.entries(req.studio)) form.set(key, String(value))
        refs.forEach((r, i) => form.append('reference', r.blob, `reference-${i + 1}`))
        init = { method: 'POST', body: form, signal }
      } else {
        init = {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ prompt: req.prompt, count: req.count, seed: req.seed, width: OUTPUT_WIDTH, height: OUTPUT_HEIGHT, ...req.studio }),
          signal,
        }
      }
      const res = await fetch(url, init)
      if (!res.ok) {
        const details = await res.json().catch(() => null) as { error?: string } | null
        throw new ProviderError(typeof details?.error === 'string' ? details.error : `Image endpoint returned ${res.status} ${res.statusText}`)
      }
      const data = (await res.json()) as HttpResponse
      if (!Array.isArray(data.images) || data.images.length === 0) {
        // A 200 carrying nothing is the failure that would otherwise show up
        // as an empty variant grid with no explanation.
        throw new ProviderError('Image endpoint returned no images')
      }
      return data.images.map((img, i) => ({
        blob: base64ToBlob(img.b64, img.mime ?? 'image/webp'),
        width: img.width ?? OUTPUT_WIDTH,
        height: img.height ?? OUTPUT_HEIGHT,
        mime: img.mime ?? 'image/webp',
        seed: req.seed + i,
        model: data.model,
        whiteEdgeVerified: img.whiteEdgeVerified,
      }))
    },
  }
}

function base64ToBlob(b64: string, mime: string): Blob {
  const binary = atob(b64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}
