import { describe, expect, it } from 'vitest'
import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { IngredientPills } from '@/screens/create/IngredientPills'
import { StepEntry } from '@/screens/create/StepEntry'

function Pills({ start = [] as string[] }) {
  const [lines, setLines] = useState(start)
  return <><IngredientPills lines={lines} onChange={setLines} /><pre data-testid="out">{lines.join('|')}</pre></>
}

describe('IngredientPills', () => {
  it('searches, shows calories, takes an amount on Enter and adds an outline pill', async () => {
    const user = userEvent.setup()
    render(<Pills />)
    await user.type(screen.getByRole('combobox', { name: 'Search for an ingredient' }), 'olive oil')
    expect(screen.getByRole('option', { name: /Olive oil/ })).toHaveTextContent('kcal / 100 g')
    await user.keyboard('{Enter}')
    await user.type(screen.getByRole('spinbutton', { name: 'Amount' }), '2')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Unit' }), 'tbsp')
    await user.keyboard('{Enter}')
    expect(screen.getByTestId('out')).toHaveTextContent('2 tbsp Olive oil')
    expect(screen.getByRole('list', { name: 'Ingredients' })).toHaveTextContent('2 tbsp Olive oil')
    expect(screen.queryByRole('spinbutton', { name: 'Amount' })).toBeNull()
  })
  it('adds "to taste" without an amount, removes a pill and undoes it', async () => {
    const user = userEvent.setup()
    render(<Pills start={['1 cup White rice, cooked']} />)
    await user.type(screen.getByRole('combobox', { name: 'Search for an ingredient' }), 'garlic')
    await user.keyboard('{Enter}')
    await user.click(screen.getByRole('button', { name: 'To taste' }))
    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(screen.getByTestId('out')).toHaveTextContent('1 cup White rice, cooked|Garlic, to taste')
    await user.click(screen.getByRole('button', { name: 'Remove Garlic, to taste' }))
    expect(screen.getByTestId('out')).toHaveTextContent('1 cup White rice, cooked')
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(screen.getByTestId('out')).toHaveTextContent('1 cup White rice, cooked|Garlic, to taste')
  })
  it('allows a food that is not on the list, marked as not counted', async () => {
    const user = userEvent.setup()
    render(<Pills />)
    await user.type(screen.getByRole('combobox', { name: 'Search for an ingredient' }), 'dragonfruit')
    expect(screen.getByText(/No match for “dragonfruit”/)).toBeVisible()
    await user.type(screen.getByRole('spinbutton', { name: 'Amount' }), '1')
    await user.keyboard('{Enter}')
    expect(screen.getByTestId('out')).toHaveTextContent('1 g dragonfruit')
    expect(screen.getByText('Needs a match or amount')).toBeVisible()
  })
})

function Steps({ start = [] as string[] }) {
  const [steps, setSteps] = useState(start)
  return <><StepEntry steps={steps} onChange={setSteps} /><pre data-testid="steps">{steps.join('|')}</pre></>
}

describe('StepEntry', () => {
  it('Enter adds a step and starts the next one', async () => {
    const user = userEvent.setup()
    render(<Steps />)
    await user.type(screen.getByRole('textbox', { name: 'Step 1' }), 'Chop the onions{Enter}')
    await user.type(screen.getByRole('textbox', { name: 'Step 2' }), 'Simmer for twenty minutes{Enter}')
    expect(screen.getByTestId('steps')).toHaveTextContent('Chop the onions|Simmer for twenty minutes')
    expect(screen.getByRole('textbox', { name: 'Step 3' })).toHaveValue('')
  })
  it('edits a step in place, reorders and undoes a removal', async () => {
    const user = userEvent.setup()
    render(<Steps start={['Chop', 'Simmer', 'Blend']} />)
    await user.click(screen.getByRole('button', { name: 'Edit step 2' }))
    const box = screen.getByRole('textbox', { name: 'Edit step 2' })
    expect(box).toHaveValue('Simmer')
    await user.type(box, ' gently{Enter}')
    expect(screen.getByTestId('steps')).toHaveTextContent('Chop|Simmer gently|Blend')
    await user.click(screen.getByRole('button', { name: 'Move step 3 up' }))
    expect(screen.getByTestId('steps')).toHaveTextContent('Chop|Blend|Simmer gently')
    await user.click(screen.getByRole('button', { name: 'Remove step 1' }))
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(screen.getByTestId('steps')).toHaveTextContent('Chop|Blend|Simmer gently')
  })
  it('splits a pasted numbered list into steps', async () => {
    const user = userEvent.setup()
    render(<Steps />)
    await user.click(screen.getByRole('textbox', { name: 'Step 1' }))
    await user.paste('1. Chop the onions. 2. Simmer for 20 minutes. 3. Blend until smooth.')
    expect(screen.getByTestId('steps')).toHaveTextContent('Chop the onions.|Simmer for 20 minutes.|Blend until smooth.')
  })
})
