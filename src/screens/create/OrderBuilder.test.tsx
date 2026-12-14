import { describe, expect, it } from 'vitest'
import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OrderBuilder } from '@/screens/create/OrderBuilder'

function Harness() {
  const [line, setLine] = useState('')
  return <OrderBuilder line={line} onLine={setLine} />
}

describe('OrderBuilder', () => {
  it('writes the line from the changes and flags a swap with no replacement', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.type(screen.getByRole('textbox', { name: /What are you starting with/ }), 'Crispy chicken sandwich')
    await user.click(screen.getByRole('button', { name: 'Add a change' }))
    await user.click(screen.getByRole('radio', { name: 'On the side' }))
    await user.type(screen.getByRole('textbox', { name: 'Item' }), 'pickles')
    expect(screen.getByRole('textbox', { name: 'Ordering line' })).toHaveValue('Order the crispy chicken sandwich with the pickles on the side.')
    await user.click(screen.getByRole('radio', { name: 'Swap' }))
    expect(screen.getByText('Say what replaces pickles.')).toBeVisible()
  })

  it('keeps a hand-edited line and offers to refresh it from the changes', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.type(screen.getByRole('textbox', { name: /What are you starting with/ }), 'Burrito bowl')
    await user.click(screen.getByRole('button', { name: 'Add a change' }))
    await user.type(screen.getByRole('textbox', { name: 'Item' }), 'guacamole')
    const line = screen.getByRole('textbox', { name: 'Ordering line' })
    await user.clear(line)
    await user.type(line, 'Ask for my usual')
    await user.type(screen.getByRole('textbox', { name: 'Item' }), 's')
    expect(line).toHaveValue('Ask for my usual')
    await user.click(screen.getByRole('button', { name: 'Refresh from changes' }))
    expect(line).toHaveValue('Order the burrito bowl with extra guacamoles.')
  })
})
