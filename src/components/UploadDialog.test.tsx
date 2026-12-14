import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { UploadDialog } from '@/components/UploadDialog'
import { getAssets, resetAssetsForTests } from '@/state/assetStore'
import { resetByteStoreForTests, type ByteStore } from '@/lib/assetBytes'

const decode = async () => ({ width: 1600, height: 1200 })
const hasRoom = async () => true
const png = () => new File([new Uint8Array(200)], 'bowl.png', { type: 'image/png' })

beforeEach(() => {
  resetAssetsForTests()
  resetByteStoreForTests()
})

describe('UploadDialog', () => {
  it('saves only after a valid file, alt text and the rights checkbox', async () => {
    const onSaved = vi.fn()
    render(<UploadDialog onSaved={onSaved} onClose={() => {}} decode={decode} hasRoom={hasRoom} tags={['recipe']} />)
    const save = screen.getByRole('button', { name: 'Save to library' })
    expect(save).toBeDisabled()

    await userEvent.upload(screen.getByLabelText('Choose an image'), png())
    await screen.findByText('1600×1200')
    await userEvent.type(screen.getByLabelText('Alt text'), 'A bowl of soup')
    expect(save).toBeDisabled()
    const rightsCheckbox = screen.getByRole('checkbox', { name: 'We have the right to use this image' })
    expect(rightsCheckbox).toHaveAccessibleDescription('Recorded with the upload, with your role and the time.')
    await userEvent.click(rightsCheckbox)
    expect(save).toBeEnabled()

    await userEvent.click(save)
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    expect(getAssets()).toHaveLength(1)
    expect(getAssets()[0]).toMatchObject({ alt: 'A bowl of soup', tags: ['recipe'], imageSource: { kind: 'uploaded', filename: 'bowl.png' } })
  })

  it('shows the validation reason and keeps save disabled for a bad file', async () => {
    render(<UploadDialog onSaved={() => {}} onClose={() => {}} decode={decode} hasRoom={hasRoom} />)
    await userEvent.upload(screen.getByLabelText('Choose an image'), new File(['x'], 'a.gif', { type: 'image/gif' }), { applyAccept: false })
    expect(await screen.findByRole('alert')).toHaveTextContent('Use a JPEG, PNG or WebP image.')
    expect(screen.getByRole('button', { name: 'Save to library' })).toBeDisabled()
  })

  it('applies an initialFile on mount without interaction', async () => {
    render(<UploadDialog onSaved={() => {}} onClose={() => {}} decode={decode} hasRoom={hasRoom} initialFile={png()} />)
    await screen.findByText('1600×1200')
  })

  it('closes on Cancel without saving', async () => {
    const onClose = vi.fn()
    render(<UploadDialog onSaved={() => {}} onClose={onClose} decode={decode} hasRoom={hasRoom} />)
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalled()
    expect(getAssets()).toHaveLength(0)
  })
  it('closes on Escape when nothing has been entered', async () => {
    const onClose = vi.fn()
    render(<UploadDialog onSaved={() => {}} onClose={onClose} decode={decode} hasRoom={hasRoom} />)
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('does not close on Escape once a file is chosen', async () => {
    const onClose = vi.fn()
    render(<UploadDialog onSaved={() => {}} onClose={onClose} decode={decode} hasRoom={hasRoom} />)
    await userEvent.upload(screen.getByLabelText('Choose an image'), png())
    await screen.findByText('1600×1200')
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(onClose).not.toHaveBeenCalled()
  })

  it('ignores an older validation that finishes after a newer file was chosen', async () => {
    let call = 0
    const racingDecode = async () => {
      call += 1
      if (call === 1) {
        await new Promise((r) => setTimeout(r, 60))
        return { width: 111, height: 111 }
      }
      return { width: 222, height: 222 }
    }
    render(<UploadDialog onSaved={() => {}} onClose={() => {}} decode={racingDecode} hasRoom={hasRoom} />)
    const input = screen.getByLabelText('Choose an image')
    await userEvent.upload(input, new File([new Uint8Array(10)], 'a.png', { type: 'image/png' }))
    await userEvent.upload(input, new File([new Uint8Array(20)], 'b.png', { type: 'image/png' }))
    await screen.findByText('222×222')
    await new Promise((r) => setTimeout(r, 100))
    expect(screen.getByText('222×222')).toBeInTheDocument()
    expect(screen.getByText('b.png')).toBeInTheDocument()
    expect(screen.queryByText('111×111')).not.toBeInTheDocument()
  })

  it('shows a save failure and lets you try again', async () => {
    const throwing: ByteStore = {
      kind: 'memory',
      put: async () => {
        throw new Error('Storage is full.')
      },
      get: async () => null,
      remove: async () => {},
      keys: async () => [],
    }
    resetByteStoreForTests(throwing)
    const onSaved = vi.fn()
    render(<UploadDialog onSaved={onSaved} onClose={() => {}} decode={decode} hasRoom={hasRoom} />)
    await userEvent.upload(screen.getByLabelText('Choose an image'), png())
    await screen.findByText('1600×1200')
    await userEvent.type(screen.getByLabelText('Alt text'), 'A bowl of soup')
    await userEvent.click(screen.getByRole('checkbox', { name: 'We have the right to use this image' }))
    const save = screen.getByRole('button', { name: 'Save to library' })
    await userEvent.click(save)
    expect(await screen.findByRole('alert')).toHaveTextContent('Storage is full.')
    expect(screen.getByRole('button', { name: 'Save to library' })).toBeEnabled()
    expect(onSaved).not.toHaveBeenCalled()
  })
})
