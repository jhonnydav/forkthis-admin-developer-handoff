import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RejectPanel } from '@/screens/review/RejectPanel'

function setup(over: Partial<Parameters<typeof RejectPanel>[0]> = {}) {
  const onSubmit = vi.fn<(reason: string) => string | null>(() => null)
  const onClose = vi.fn()
  render(<RejectPanel author="editor.user" kind="recipe" onSubmit={onSubmit} onClose={onClose} {...over} />)
  const textarea = screen.getByLabelText('What needs to change?') as HTMLTextAreaElement
  return { onSubmit, onClose, textarea }
}

describe('RejectPanel', () => {
  it('is a non-modal dialog named for the author, with the reason focused', () => {
    const { textarea } = setup()
    const dialog = screen.getByRole('dialog', { name: 'Send back to editor.user' })
    expect(dialog).toHaveAttribute('aria-modal', 'false')
    expect(textarea).toHaveFocus()
  })

  it('an empty or blank reason shows the error and never submits', async () => {
    const { onSubmit, textarea } = setup()
    await userEvent.click(screen.getByRole('button', { name: 'Send back' }))
    expect(screen.getByText('A reason is required to reject.')).toBeInTheDocument()
    expect(textarea).toHaveAttribute('aria-invalid', 'true')

    await userEvent.type(textarea, '   ')
    await userEvent.click(screen.getByRole('button', { name: 'Send back' }))
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('shows an error handed back by onSubmit', async () => {
    const { textarea } = setup({ onSubmit: () => 'A reason is required to reject.' })
    await userEvent.type(textarea, 'x')
    await userEvent.click(screen.getByRole('button', { name: 'Send back' }))
    expect(screen.getByText('A reason is required to reject.')).toBeInTheDocument()
  })

  it('a quick reason is appended once, as its own line, and focus returns to the end', async () => {
    const { textarea } = setup()
    await userEvent.type(textarea, 'Close, but not yet.')
    const chip = screen.getByRole('button', { name: 'Nutrition looks off' })
    await userEvent.click(chip)
    expect(textarea).toHaveValue('Close, but not yet.\nNutrition looks off.')
    expect(textarea).toHaveFocus()
    expect(textarea.selectionStart).toBe(textarea.value.length)

    await userEvent.click(chip)
    expect(textarea).toHaveValue('Close, but not yet.\nNutrition looks off.')
  })

  it('does not append a quick reason already written in other case or punctuation', async () => {
    const { textarea } = setup()
    await userEvent.type(textarea, 'NUTRITION LOOKS OFF!  ')
    await userEvent.click(screen.getByRole('button', { name: 'Nutrition looks off' }))
    expect(textarea).toHaveValue('NUTRITION LOOKS OFF!  ')
    expect(screen.getByRole('button', { name: 'Nutrition looks off' })).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(screen.getByRole('button', { name: 'Brand visible in the image' }))
    expect(textarea).toHaveValue('NUTRITION LOOKS OFF!\nBrand visible in the image.')
  })

  it('offers the kind-specific quick reason', () => {
    setup({ kind: 'hack' })
    expect(screen.getByRole('button', { name: 'Order script is unclear' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Steps are unclear' })).toBeNull()
  })

  it('Cmd/Ctrl+Enter submits the trimmed reason', async () => {
    const { onSubmit, textarea } = setup()
    await userEvent.type(textarea, '  Needs a photo of the dish  ')
    await userEvent.keyboard('{Control>}{Enter}{/Control}')
    expect(onSubmit).toHaveBeenCalledWith('Needs a photo of the dish')

    onSubmit.mockClear()
    await userEvent.keyboard('{Meta>}{Enter}{/Meta}')
    expect(onSubmit).toHaveBeenCalledWith('Needs a photo of the dish')
  })

  it('Escape and Cancel close it', async () => {
    const { onClose } = setup()
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalledTimes(2)
  })
})
