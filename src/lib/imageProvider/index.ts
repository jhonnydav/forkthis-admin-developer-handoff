import { httpProvider } from '@/lib/imageProvider/http'
import { mockProvider } from '@/lib/imageProvider/mock'
import type { ImageProvider } from '@/lib/imageProvider/types'

/**
 * The single selection point.
 *
 * Mock unless `VITE_IMAGE_API_URL` is set, so switching to a real provider
 * is one environment variable and no code change. Keeping the choice in one
 * function is what makes that claim true — a second `import.meta.env` read
 * somewhere else is how a build ends up half-switched.
 */
export function providerFor(): ImageProvider {
  const url = import.meta.env.VITE_IMAGE_API_URL
  return typeof url === 'string' && url.length > 0 ? httpProvider(url) : mockProvider
}

export { mockProvider }
export * from '@/lib/imageProvider/types'
