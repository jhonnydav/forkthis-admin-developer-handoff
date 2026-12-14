import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { initialContentItems } from '@/lib/hydrate'
import { resetByteStoreForTests } from '@/lib/assetBytes'
import { resetAssetsForTests, getAssets } from '@/state/assetStore'
import { getContentItems, resetContentStoreForTests } from '@/state/contentStore'
import { resetGenerationForTests } from '@/state/generationStore'
import * as generation from '@/state/generationStore'
import { StudioWorkspace } from './StudioWorkspace'

const recipes = initialContentItems().filter((item) => item.kind === 'recipe')
const first = { ...recipes[0], id: 'workspace-test-bowl', status: 'published' as const, payload: { ...recipes[0].payload, title: 'Lemon salmon bowl', image: '/img/food-cards-v2/source' } }
const next = { ...recipes[1], id: 'workspace-test-next', payload: { ...recipes[1].payload, title: 'Another dish', image: '' } }

function renderWorkspace(id: string = first.id) {
  return render(<MemoryRouter initialEntries={[`/studio/${id}`]}>
    <Routes><Route path="/studio/:dishId" element={<StudioWorkspace />} /></Routes>
  </MemoryRouter>)
}

let readyImage = true
class DecodedImage {
  onload: (() => void) | null = null
  set src(_value: string) {
    if (readyImage) queueMicrotask(() => { this.onload?.() })
  }
}

beforeEach(() => {
  resetContentStoreForTests([first, next])
  resetGenerationForTests()
  resetAssetsForTests()
  resetByteStoreForTests()
  readyImage = true
  vi.stubGlobal('Image', DecodedImage)
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:workspace-preview'), revokeObjectURL: vi.fn() }))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('StudioWorkspace', () => {
  it('jumps directly to the workflow panels and explains a rejected edit beside its input', async () => {
    const user = userEvent.setup()
    const run = vi.spyOn(generation, 'startRun')
    renderWorkspace()
    await user.click(screen.getByRole('button', { name: /Choose a photo/ }))
    await waitFor(() => expect(screen.getByRole('region', { name: 'Image preview and QA' })).toHaveFocus())
    await user.click(screen.getByRole('button', { name: /Review & save/ }))
    await waitFor(() => expect(screen.getByRole('region', { name: 'Visual QA' })).toHaveFocus())
    await user.click(screen.getByRole('button', { name: 'Back to refine' }))
    const tools = within(screen.getByRole('region', { name: 'Quick fixes' }))
    await user.type(tools.getByRole('textbox', { name: 'Custom fix instruction' }), 'Use a black background')
    await user.click(tools.getByRole('button', { name: 'Apply edit' }))
    expect(tools.getByRole('alert')).toHaveTextContent('Keep the white background')
    expect(run).not.toHaveBeenCalled()
  })

  it('retains the configuration after a failed run and lets the operator retry', async () => {
    const user = userEvent.setup()
    vi.spyOn(generation, 'startRun').mockRejectedValueOnce(new Error('Generation unavailable. Try again.'))
    renderWorkspace(next.id)
    await user.click(screen.getByRole('button', { name: 'Generate 4 options' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Generation unavailable. Try again.')
    expect(screen.getByLabelText('Dish name')).toHaveValue('Another dish')
    expect(screen.getByRole('button', { name: 'Generate 4 options' })).toBeEnabled()
  })

  it('uses the bottom composer to create a fresh batch from the brief, not an edit', async () => {
    const user = userEvent.setup()
    const run = vi.spyOn(generation, 'startRun').mockRejectedValueOnce(new Error('Test stop'))
    renderWorkspace()
    const composer = within(screen.getByRole('region', { name: 'Image preview and QA' }))
    const input = composer.getByRole('textbox', { name: 'Describe your photo' })
    await user.clear(composer.getByLabelText('Visible ingredients'))
    await user.type(composer.getByLabelText('Visible ingredients'), 'Sweet potato, chickpeas')
    await user.type(input, 'Use a looser arrangement')
    await user.click(screen.getByRole('button', { name: 'Generate 4 options' }))
    expect(run.mock.calls[0][0].prompt).toContain('Use a looser arrangement')
    expect(run.mock.calls[0][0].prompt).toContain('Sweet potato, chickpeas')
    expect(run.mock.calls[0][0].studio?.edit).toBeUndefined()
    expect(input).toHaveValue('Use a looser arrangement')
  })

  it('cancels a pending run without attaching a result', async () => {
    const user = userEvent.setup()
    renderWorkspace(next.id)
    await user.click(screen.getByRole('button', { name: 'Generate 4 options' }))
    await user.click(screen.getByRole('button', { name: 'Cancel generation' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Generate 4 options' })).toBeEnabled())
    expect(getContentItems().find(item => item.id === next.id)?.payload.image).toBe('')
  })

  it('prefills a dish and enforces the camera lock as its form changes', async () => {
    const user = userEvent.setup()
    renderWorkspace()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Lemon salmon bowl')
    expect(screen.getByLabelText('Dish name')).toHaveValue('Lemon salmon bowl')
    await user.click(screen.getByText('More settings'))
    expect(within(screen.getByRole('complementary', { name: 'Photo tools' })).getByText('90° overhead', { selector: 'strong' })).toBeVisible()
    expect(screen.getByRole('region', { name: 'Photo settings' })).toBeVisible()
    expect(screen.queryByRole('region', { name: 'Quick fixes' })).toBeNull()
    await user.click(screen.getByRole('button', { name: /^3 Refine$/ }))
    expect(screen.queryByRole('button', { name: 'Strict side view' })).toBeNull()
    await user.click(within(screen.getByRole('dialog', { name: 'Refine photo' })).getByRole('button', { name: 'Close' }))
    await user.click(screen.getByRole('button', { name: /^1 Photo brief$/ }))
    await user.click(screen.getByRole('button', { name: /Tall \/ Layered/ }))
    expect(within(screen.getByRole('complementary', { name: 'Photo tools' })).getByText('0° eye level', { selector: 'strong' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: /^3 Refine$/ }))
    expect(screen.getByRole('button', { name: 'Strict side view' })).toBeInTheDocument()
    await user.click(within(screen.getByRole('dialog', { name: 'Refine photo' })).getByRole('button', { name: 'Close' }))
    await user.click(screen.getByRole('button', { name: /^1 Photo brief$/ }))
    await user.click(screen.getByRole('button', { name: 'Fast Hack' }))
    expect(screen.getByRole('button', { name: 'Generate 4 options' })).toBeDisabled()
    await user.selectOptions(screen.getByLabelText('Restaurant preset'), 'Chipotle')
    expect(screen.getByRole('button', { name: 'Generate 4 options' })).toBeEnabled()
  })

  it('requires each visual check plus alt text before approval and exposes the next dish', async () => {
    const user = userEvent.setup()
    renderWorkspace()
    await user.click(screen.getByRole('button', { name: /Review & save/ }))
    const approve = screen.getByRole('button', { name: 'Approve & save' })
    expect(approve).toBeDisabled()
    expect(screen.queryByRole('link', { name: /Next unfinished dish/ })).toBeNull()
    await waitFor(() => expect(screen.getAllByRole('checkbox')[0]).toBeEnabled())
    for (const checkbox of screen.getAllByRole('checkbox')) await user.click(checkbox)
    const alt = screen.getByRole('textbox', { name: 'Image alt text' })
    await user.clear(alt)
    expect(approve).toBeDisabled()
    await user.type(alt, 'A salmon bowl')
    expect(approve).toBeEnabled()
    await user.click(approve)
    // A published dish asks before its picture changes.
    await user.click(screen.getByRole('button', { name: 'Replace image' }))
    expect(await screen.findByText('Approved and saved.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Next unfinished dish/ })).toHaveAttribute('href', `/studio/advanced/${next.id}`)
  })

  it('does not approve an undecoded preview', async () => {
    const user = userEvent.setup()
    readyImage = false
    renderWorkspace()
    await user.click(screen.getByRole('button', { name: /Review & save/ }))
    expect(screen.getAllByRole('checkbox').every((box) => box.matches(':disabled'))).toBe(true)
    expect(screen.getByRole('button', { name: 'Approve & save' })).toBeDisabled()
  })

  it('shows generated versions as simulated and saves a demo to the library without attaching it', async () => {
    const user = userEvent.setup()
    const view = renderWorkspace(next.id)
    await user.click(screen.getByRole('button', { name: 'Generate 4 options' }))
    await screen.findByRole('region', { name: 'Batch 1' }, { timeout: 7000 })
    const batch = () => within(screen.getByRole('region', { name: 'Batch 1' }))
    expect(screen.getByRole('button', { name: /Choose a photo/ })).toHaveAttribute('aria-current', 'step')
    expect(batch().getAllByRole('button', { name: /^Option [1-4]$/ })).toHaveLength(4)
    await user.click(batch().getByRole('button', { name: 'Option 2' }))
    const modal = () => within(screen.getByRole('dialog', { name: 'Refine photo' }))
    await user.click(modal().getByText('Framing and inspection tools'))
    await user.click(modal().getByRole('button', { name: 'Shortlist option' }))
    await user.click(modal().getByRole('button', { name: '9:16 Story' }))
    expect(modal().getByText('Framing guide only. The original image is unchanged.')).toBeInTheDocument()
    await user.click(modal().getByRole('button', { name: 'Back to options' }))
    expect(batch().getByRole('button', { name: 'Option 2 Shortlisted' })).toHaveAttribute('aria-pressed', 'true')
    await user.keyboard('1')
    expect(batch().getByRole('button', { name: 'Option 1' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(batch().getByRole('button', { name: 'Compare Option 3' }))
    expect(screen.getByText('Batch 1 · Option 3 · Comparison')).toBeInTheDocument()
    await user.click(batch().getByRole('button', { name: 'Option 2 Shortlisted' }))
    await user.type(modal().getByRole('textbox', { name: 'Custom fix instruction' }), 'Make the plating less tidy')
    await user.click(modal().getByRole('button', { name: 'Apply edit' }))
    await modal().findByRole('button', { name: /Select edit version 4/, }, { timeout: 7000 })
    expect(modal().getByRole('list', { name: 'Edit requests' })).toHaveTextContent('Make the plating less tidy')
    await modal().getByRole('button', { name: /Select edit version 2/ }).click()
    expect(modal().getByRole('button', { name: /Select edit version 2/ })).toHaveAttribute('aria-pressed', 'true')
    await user.click(modal().getByRole('button', { name: 'Review selected photo' }))
    await user.click(screen.getByRole('button', { name: 'Save preview image' }))
    expect(await screen.findByText('Preview image saved to the media library. It was not attached or approved.')).toBeInTheDocument()
    expect(getAssets().some((asset) => asset.state === 'library')).toBe(true)
    expect(getContentItems().find((item) => item.id === next.id)?.payload.image).toBe('')
    await user.click(screen.getByRole('button', { name: /Choose a photo/ }))
    await user.click(screen.getByText('Earlier batches (1)'))
    expect(batch().getAllByRole('button', { name: /^Option [1-4]/ })).toHaveLength(4)
    expect(within(screen.getByRole('region', { name: 'Batch 1' })).getByRole('button', { name: 'Option 2 Shortlisted' })).toBeInTheDocument()
    view.unmount()
    await waitFor(() => expect(getAssets().every((asset) => asset.state !== 'provisional')).toBe(true))
    expect(getAssets().filter((asset) => asset.state === 'library')).toHaveLength(1)
  }, 12000)
})
