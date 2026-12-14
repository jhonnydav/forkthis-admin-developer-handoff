import { describe, expect, it } from 'vitest'
import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ListField } from '@/components/ListField'

/** Controlled from outside, the way the editor uses it. */
function Harness({ initial, numbered }: { initial: string[]; numbered?: boolean }) {
  const [values, setValues] = useState(initial)
  return (
    <>
      <ListField label="Ingredients" values={values} onChange={setValues} numbered={numbered} />
      <output data-testid="values">{JSON.stringify(values)}</output>
    </>
  )
}

const current = () => JSON.parse(screen.getByTestId('values').textContent ?? '[]') as string[]
const rows = () => screen.getAllByRole('textbox')

describe('ListField', () => {
  it('Enter adds a row after the current one and focuses it', async () => {
    render(<Harness initial={['Egg', 'Salt']} />)
    await userEvent.click(rows()[0])
    await userEvent.keyboard('{Enter}')
    expect(current()).toEqual(['Egg', '', 'Salt'])
    expect(rows()[1]).toHaveFocus()
  })

  it('Backspace in an empty row removes it and focuses the previous row', async () => {
    render(<Harness initial={['Egg', '']} />)
    await userEvent.click(rows()[1])
    await userEvent.keyboard('{Backspace}')
    expect(current()).toEqual(['Egg'])
    expect(rows()[0]).toHaveFocus()
  })

  it('Backspace in the only row does not remove it', async () => {
    render(<Harness initial={['']} />)
    await userEvent.click(rows()[0])
    await userEvent.keyboard('{Backspace}')
    expect(current()).toEqual([''])
  })

  it('pasting a multi-line list into an empty row splits it and strips markers', () => {
    render(<Harness initial={['']} />)
    fireEvent.paste(rows()[0], { clipboardData: { getData: () => '- a\n- b\n\n3) c' } })
    expect(current()).toEqual(['a', 'b', 'c'])
  })

  it('pasting into a filled row inserts every line after it', () => {
    render(<Harness initial={['Egg', 'Salt']} />)
    fireEvent.paste(rows()[0], { clipboardData: { getData: () => '1. a\n2. b' } })
    expect(current()).toEqual(['Egg', 'a', 'b', 'Salt'])
  })

  it('Move down reorders', async () => {
    render(<Harness initial={['Egg', 'Salt']} />)
    await userEvent.click(screen.getAllByRole('button', { name: 'Move down' })[0])
    expect(current()).toEqual(['Salt', 'Egg'])
  })

  it('Alt+ArrowDown moves the row and keeps focus on it', async () => {
    render(<Harness initial={['Egg', 'Salt']} />)
    await userEvent.click(rows()[0])
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}')
    expect(current()).toEqual(['Salt', 'Egg'])
    expect(rows()[1]).toHaveFocus()
  })

  it('Enter during IME composition does not add a row', () => {
    render(<Harness initial={['Egg']} />)
    fireEvent.keyDown(rows()[0], { key: 'Enter', isComposing: true })
    expect(current()).toEqual(['Egg'])
  })

  it('Move down by button keeps focus on the same button on the moved row', async () => {
    render(<Harness initial={['Egg', 'Salt', 'Oil']} />)
    await userEvent.click(screen.getAllByRole('button', { name: 'Move down' })[0])
    expect(current()).toEqual(['Salt', 'Egg', 'Oil'])
    expect(screen.getAllByRole('button', { name: 'Move down' })[1]).toHaveFocus()
  })

  it('falls back to the row input when the moved row can no longer move that way', async () => {
    render(<Harness initial={['Egg', 'Salt']} />)
    await userEvent.click(screen.getAllByRole('button', { name: 'Move down' })[0])
    expect(current()).toEqual(['Salt', 'Egg'])
    expect(rows()[1]).toHaveFocus()
  })

  it('clears the insertion line when a drag leaves the list', () => {
    const { container } = render(<Harness initial={['Egg', 'Salt']} />)
    const handle = container.querySelector('[draggable="true"]')!
    const row = rows()[1].closest('[data-row-item]')!
    fireEvent.dragStart(handle, { dataTransfer: { setData: () => {}, effectAllowed: '' } })
    fireEvent.dragOver(row, { clientY: 0 })
    expect(container.querySelector('.bg-indicator')).not.toBeNull()
    fireEvent.dragLeave(row.parentElement!, { relatedTarget: document.body })
    expect(container.querySelector('.bg-indicator')).toBeNull()
  })

  it('Remove deletes the row', async () => {
    render(<Harness initial={['Egg', 'Salt']} />)
    await userEvent.click(screen.getAllByRole('button', { name: 'Remove' })[1])
    expect(current()).toEqual(['Egg'])
  })

  it('shows a count badge', () => {
    render(<Harness initial={['Egg', 'Salt', 'Oil']} />)
    expect(screen.getByText('3')).toBeInTheDocument()
  })

  it('numbers rows when asked', () => {
    render(<Harness initial={['Chop', 'Cook']} numbered />)
    expect(screen.getByText('2.')).toBeInTheDocument()
  })

  it('empty state button adds a first row and focuses it', async () => {
    render(<Harness initial={[]} />)
    expect(screen.queryAllByRole('textbox')).toHaveLength(0)
    await userEvent.click(screen.getByRole('button', { name: 'Add the first ingredient' }))
    expect(current()).toEqual([''])
    expect(rows()[0]).toHaveFocus()
  })
})
