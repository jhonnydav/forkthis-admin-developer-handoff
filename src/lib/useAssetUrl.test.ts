import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useAssetUrl } from './useAssetUrl'

describe('image URL resolution', () => {
  it('keeps sized fixture stems and complete reference URLs distinct', () => {
    const { result, rerender } = renderHook(({ src }) => useAssetUrl(src), { initialProps: { src: '/img/food' } })
    expect(result.current.url).toBe('/img/food-1024.webp')
    rerender({ src: 'https://images.example.test/reference.jpg?size=800' })
    expect(result.current.url).toBe('https://images.example.test/reference.jpg?size=800')
    rerender({ src: '/images/reference.png' })
    expect(result.current.url).toBe('/images/reference.png')
  })
  it.each(['javascript:alert(1)', 'file:///private/image.png', '//untrusted.example/image.png', '/\\untrusted.example/image.png', 'http://images.example/image.jpg'])(
    'rejects an unsupported image source: %s', src => {
      const { result } = renderHook(() => useAssetUrl(src))
      expect(result.current).toMatchObject({ url: null, missing: true })
    },
  )
})
