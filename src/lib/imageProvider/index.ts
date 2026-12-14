import { httpProvider } from '@/lib/imageProvider/http'
import { mockProvider } from '@/lib/imageProvider/mock'
import type { ImageProvider } from '@/lib/imageProvider/types'

/** The real provider is opt-in. Generated fixtures are only enabled in tests. */
export function providerFor(): ImageProvider {
  const url = import.meta.env.VITE_IMAGE_API_URL
  if (typeof url === 'string' && url.trim().length > 0) return httpProvider(url)
  if (import.meta.env.MODE === 'test') return mockProvider
  return { id: 'unconfigured', billable: false, async generate() { throw new Error('Connect an image provider before generating photos.') } }
}

export { mockProvider }
export * from '@/lib/imageProvider/types'
