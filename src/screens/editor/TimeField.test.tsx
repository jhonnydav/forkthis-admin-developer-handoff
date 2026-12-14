import { describe, expect, it } from 'vitest'
import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TimeField } from '@/screens/editor/TimeField'

function Harness({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial)
  return (
    <>
      <TimeField value={value} onChange={setValue} />
      <output data-testid="stored">{value}</output>
    </>
  )
}

describe('TimeField', () => {
  it('editing custom text down to a minutes shape keeps the text input and focus', async () => {
    render(<Harness initial="5 min + overnight" />)
    const input = screen.getByRole('textbox')
    await userEvent.click(input)
    await userEvent.keyboard('{Backspace>12/}')
    expect(screen.getByTestId('stored')).toHaveTextContent(/^5 min$/)
    expect(screen.getByRole('textbox')).toBe(input)
    expect(input).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Use minutes' })).toBeInTheDocument()
  })

  it('only the toggle leaves custom mode', async () => {
    render(<Harness initial="5 min + overnight" />)
    await userEvent.click(screen.getByRole('button', { name: 'Use minutes' }))
    expect(screen.getByTestId('stored')).toHaveTextContent(/^$/)
    expect(screen.getByRole('button', { name: 'Use custom text' })).toBeInTheDocument()
  })

  it('shows minutes for a plain minutes value', () => {
    render(<Harness initial="35 min" />)
    expect(screen.getByRole('textbox')).toHaveValue('35')
  })
})
