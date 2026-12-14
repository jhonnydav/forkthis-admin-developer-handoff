import { describe, expect, it } from 'vitest'
import { ASSET_REF_PREFIX, assetRef, parseImageRef } from '@/models/asset'

/**
 * `payload.image` stays a plain string so the payload shape still matches
 * `app-web`. That makes it a stringly-typed union, and the whole defence
 * against that is confining the parse to one function — so the function is
 * what gets pinned.
 */
describe('parseImageRef', () => {
  it('reads an app-web build path', () => {
    expect(parseImageRef('/img/food-cards-v2/01-chicken-bowl')).toEqual({
      kind: 'path',
      path: '/img/food-cards-v2/01-chicken-bowl',
    })
  })

  it('reads a generated asset reference', () => {
    expect(parseImageRef('asset:img_7f3a')).toEqual({ kind: 'asset', id: 'img_7f3a' })
  })

  it('round-trips through assetRef', () => {
    expect(parseImageRef(assetRef('asset_abc'))).toEqual({ kind: 'asset', id: 'asset_abc' })
  })

  it('treats an empty or absent value as empty, not as a path', () => {
    expect(parseImageRef('')).toEqual({ kind: 'empty' })
    expect(parseImageRef(undefined)).toEqual({ kind: 'empty' })
  })

  it('treats a bare prefix as empty rather than as an asset', () => {
    // `asset:` with nothing after it would otherwise become a lookup that
    // can never succeed — an image blank for a reason nobody can see.
    expect(parseImageRef(ASSET_REF_PREFIX)).toEqual({ kind: 'empty' })
  })

  it('does not mistake a path containing the word asset for a reference', () => {
    expect(parseImageRef('/img/assets/01-bowl')).toEqual({
      kind: 'path',
      path: '/img/assets/01-bowl',
    })
  })
})
