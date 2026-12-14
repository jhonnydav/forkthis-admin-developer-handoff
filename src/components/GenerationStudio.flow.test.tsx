import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GenerationStudio } from '@/components/GenerationStudio'
import { resetAssetsForTests } from '@/state/assetStore'
import { resetGenerationForTests } from '@/state/generationStore'
import { resetByteStoreForTests } from '@/lib/assetBytes'
import { initialContentItems } from '@/lib/hydrate'
import type { ContentItem } from '@/models/content'

const recipe = initialContentItems().find((i) => i.kind === 'recipe')! as ContentItem

beforeEach(() => {
  resetAssetsForTests()
  resetGenerationForTests()
  resetByteStoreForTests()
})

const generate = async () => {
  await userEvent.click(screen.getByRole('button', { name: /Generate 4 options/ }))
  return screen.findAllByRole('button', { name: /^Option \d/ }, { timeout: 4000 })
}

describe('GenerationStudio flow', () => {
  it('starts on Describe, prefilled from the record, with the stepper showing it', () => {
    render(<GenerationStudio item={recipe} onAdopt={() => {}} onClose={() => {}} />)
    const steps = screen.getByRole('list', { name: 'Steps' })
    expect(within(steps).getByText('Describe').closest('li')).toHaveAttribute('aria-current', 'step')
    expect(screen.getByLabelText('Dish')).not.toHaveValue('')
    expect(screen.getByRole('button', { name: /Generate 4 options/ })).toBeEnabled()
  })

  it('will not generate from an empty description', async () => {
    render(<GenerationStudio item={recipe} onAdopt={() => {}} onClose={() => {}} />)
    await userEvent.clear(screen.getByLabelText('Dish'))
    expect(screen.getByRole('button', { name: /Generate 4 options/ })).toBeDisabled()
  })

  it('shows four options to compare, and choosing one moves to Approve', async () => {
    render(<GenerationStudio item={recipe} onAdopt={() => {}} onClose={() => {}} />)
    const options = await generate()
    expect(options).toHaveLength(4)
    const steps = screen.getByRole('list', { name: 'Steps' })
    expect(within(steps).getByText('Compare').closest('li')).toHaveAttribute('aria-current', 'step')

    await userEvent.click(options[1])
    expect(options[1]).toHaveAttribute('aria-pressed', 'true')
    expect(within(steps).getByText('Approve').closest('li')).toHaveAttribute('aria-current', 'step')
    expect(screen.getByRole('region', { name: 'Check option 2' })).toBeInTheDocument()
  }, 10000)

  it('gates "Use" on the by-eye checks and on alt text, and says which is missing', async () => {
    const onAdopt = vi.fn()
    const onClose = vi.fn()
    render(<GenerationStudio item={recipe} onAdopt={onAdopt} onClose={onClose} />)
    await userEvent.click((await generate())[0])

    const use = screen.getByRole('button', { name: /Use option 1/ })
    expect(use).toBeDisabled()
    expect(screen.getByText('Tick each check to continue.')).toBeInTheDocument()

    for (const box of screen.getAllByRole('checkbox')) await userEvent.click(box)
    expect(use).toBeEnabled()

    await userEvent.clear(screen.getByLabelText(/Alt text/))
    expect(use).toBeDisabled()
    expect(screen.getByText('Add alt text to continue.')).toBeInTheDocument()

    await userEvent.type(screen.getByLabelText(/Alt text/), 'A bowl of lentil soup')
    await userEvent.click(use)
    await vi.waitFor(() => expect(onAdopt).toHaveBeenCalledTimes(1))
    expect(onAdopt.mock.calls[0][0]).toMatch(/^asset:/)
    expect(onClose).toHaveBeenCalled()
  }, 15000)

  it('is honest that the ticks are a sign-off and not a saved record', async () => {
    render(<GenerationStudio item={recipe} onAdopt={() => {}} onClose={() => {}} />)
    await userEvent.click((await generate())[0])
    expect(screen.getByText(/It is not saved/)).toBeInTheDocument()
  }, 10000)

  it('resets the ticks when a different option is chosen', async () => {
    render(<GenerationStudio item={recipe} onAdopt={() => {}} onClose={() => {}} />)
    const options = await generate()
    await userEvent.click(options[0])
    for (const box of screen.getAllByRole('checkbox')) await userEvent.click(box)
    await userEvent.click(options[2])
    for (const box of screen.getAllByRole('checkbox')) expect(box).not.toBeChecked()
  }, 15000)

  it('shows how the image crops at 4:3, 1:1 and 16:9', async () => {
    render(<GenerationStudio item={recipe} onAdopt={() => {}} onClose={() => {}} />)
    await userEvent.click((await generate())[0])
    for (const label of ['4:3 card', '1:1 list', '16:9 banner']) {
      expect(screen.getByText(label)).toBeInTheDocument()
    }
  }, 10000)

  it('keeps the simulated notice up the whole time', async () => {
    render(<GenerationStudio item={recipe} onAdopt={() => {}} onClose={() => {}} />)
    expect(screen.getByText('Image generation is unavailable.')).toBeInTheDocument()
    await generate()
    expect(screen.getByText('Image generation is unavailable.')).toBeInTheDocument()
    expect(screen.getAllByText('Simulated').length).toBeGreaterThanOrEqual(4)
  }, 10000)
})
