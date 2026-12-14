import { beforeEach, describe, expect, it } from 'vitest'
import { MAX_UPLOAD_BYTES, validateUpload } from '@/lib/uploadImage'
import { getAssets, resetAssetsForTests, saveUpload } from '@/state/assetStore'
import { byteStore, resetByteStoreForTests } from '@/lib/assetBytes'

const file = (type: string, size = 1000, name = 'bowl.jpg') =>
  new File([new Uint8Array(size)], name, { type })
const decodes = async () => ({ width: 1600, height: 1200 })
const room = async () => true

describe('validateUpload', () => {
  it('accepts a decodable jpeg, png or webp and reports its size', async () => {
    for (const type of ['image/jpeg', 'image/png', 'image/webp']) {
      expect(await validateUpload(file(type), { decode: decodes, hasRoom: room })).toEqual({ ok: true, width: 1600, height: 1200 })
    }
  })
  it('refuses other types before decoding', async () => {
    let decoded = false
    const r = await validateUpload(file('image/gif'), { decode: async () => { decoded = true; return { width: 1, height: 1 } }, hasRoom: room })
    expect(r).toEqual({ ok: false, reason: 'Use a JPEG, PNG or WebP image.' })
    expect(decoded).toBe(false)
  })
  it('refuses files over 10 MB', async () => {
    const r = await validateUpload(file('image/png', MAX_UPLOAD_BYTES + 1), { decode: decodes, hasRoom: room })
    expect(r).toEqual({ ok: false, reason: 'That image is over 10 MB.' })
  })
  it('refuses a file whose bytes do not decode', async () => {
    const r = await validateUpload(file('image/png'), { decode: async () => { throw new Error('bad') }, hasRoom: room })
    expect(r).toEqual({ ok: false, reason: 'That file is not a readable image.' })
  })
  it('refuses when the browser has no room', async () => {
    const r = await validateUpload(file('image/png'), { decode: decodes, hasRoom: async () => false })
    expect(r).toEqual({ ok: false, reason: 'Not enough image storage to keep it.' })
  })
})

describe('saveUpload', () => {
  beforeEach(() => {
    resetAssetsForTests()
    resetByteStoreForTests()
  })
  it('stores a library asset with the rights attestation and its bytes', async () => {
    const f = file('image/png', 500, 'salad.png')
    const asset = await saveUpload({ file: f, width: 800, height: 600, alt: 'A salad', rightsConfirmed: true, by: 'admin', tags: ['recipe'] })
    expect(asset.state).toBe('library')
    expect(asset.alt).toBe('A salad')
    expect(asset.mime).toBe('image/png')
    expect(asset.bytes).toBe(500)
    expect(asset.imageSource).toMatchObject({ kind: 'uploaded', filename: 'salad.png', rightsConfirmedBy: 'admin' })
    expect(asset.imageSource.kind === 'uploaded' && asset.imageSource.rightsConfirmedAt).toBeTruthy()
    expect(getAssets().map((a) => a.id)).toEqual([asset.id])
    expect(await byteStore().get(asset.id)).not.toBeNull()
  })
  it('refuses without alt text or rights confirmation, storing nothing', async () => {
    const f = file('image/png')
    await expect(saveUpload({ file: f, width: 1, height: 1, alt: '  ', rightsConfirmed: true, by: 'admin' })).rejects.toThrow(/alt text/i)
    await expect(saveUpload({ file: f, width: 1, height: 1, alt: 'x', rightsConfirmed: false, by: 'admin' })).rejects.toThrow(/right to use/i)
    expect(getAssets()).toHaveLength(0)
  })
})
