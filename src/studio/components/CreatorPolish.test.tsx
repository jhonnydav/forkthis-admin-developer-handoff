import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, test, vi } from 'vitest'
import { CreatorProgress } from './CreatorProgress'
import { comparisonError, FastHackComparisonStep, FastHackOrderStep, orderDraft, savedOrder } from './FastHackOrderStep'

vi.mock('../demoApi', () => ({ STUDIO_DEMO: true }))

test('creator stepper preserves keyboard navigation and visible completed/current states', async () => {
  const change = vi.fn()
  const user = userEvent.setup()
  render(<CreatorProgress steps={['Fast Food Hack details','Start your order','Compared to the usual','Dish photo','Review & Save']} complete={[true,false,false,false,false]} current={2} type="Fast Food Hack" onSelect={change}/>)
  const nav = within(screen.getByRole('navigation',{name:'Creation progress'}))
  expect(nav.getByText('Step 2 of 5')).toBeVisible()
  expect(nav.getByRole('button',{name:'Start your order'})).toHaveAttribute('aria-current','step')
  expect(nav.getByRole('button',{name:'Fast Food Hack details completed'})).toBeVisible()
  nav.getByRole('button',{name:'Compared to the usual'}).focus()
  await user.keyboard('{Enter}')
  expect(change).toHaveBeenCalledWith(3)
})

test('verified optional demo nutrients round-trip, retaining true zero without inferring unknown values', () => {
  const draft = {...orderDraft(),usualName:'Regular',usualCalories:'500',usualProtein:'25',usualCarbs:'42',usualFat:'0'}
  expect(comparisonError(draft)).toBeNull()
  const saved = savedOrder(draft)
  expect(saved.comparison).toEqual({name:'Regular',calories:500,protein_g:25,carbs_g:42,fat_g:0})
  expect(orderDraft(saved).usualFat).toBe('0')
  expect(orderDraft(saved).usualFiber).toBe('')
  expect(comparisonError({...draft,usualFat:'-1'})).toMatch(/optional usual-order nutrients/)
  expect(comparisonError({...orderDraft(),usualFat:'12'})).toMatch(/leave all three blank/)
})

test('demo explanation is explicit, calculated only from comparable readings and invalidated by edits', async () => {
  const user = userEvent.setup()
  function Harness() {
    const [draft,setDraft] = useState({...orderDraft(),usualName:'Usual bowl',usualCalories:'550',usualProtein:'20',usualCarbs:'45',usualFat:'0'})
    return <FastHackComparisonStep fullComparison currentName="Edited bowl" macroReady draft={draft} totals={{calories:430,protein_g:30,carbs_g:37,fat_g:5,fiber_g:2}} onOrder={patch=>setDraft(prev=>({...prev,...patch}))}/>
  }
  render(<Harness/>)
  const table=within(screen.getByRole('table'))
  expect(table.getByRole('row',{name:/Calories/})).toHaveTextContent('430 kcal−120 kcal')
  expect(table.getByLabelText('Usual order calories (kcal)')).toHaveValue(550)
  expect(table.getByRole('row',{name:/Carbs/})).toHaveTextContent('37g−8g')
  expect(table.getByLabelText('Carbs (g)')).toHaveValue(45)
  expect(table.getByRole('row',{name:/Fat/})).toHaveTextContent('5g+5g')
  expect(table.getByLabelText('Fat (g)')).toHaveValue(0)
  expect(table.queryByRole('row',{name:/Sodium/})).not.toBeInTheDocument()
  expect(table.queryByRole('row',{name:/Sugar/})).not.toBeInTheDocument()
  expect(screen.getAllByRole('table')).toHaveLength(1)
  await user.click(screen.getByRole('button',{name:'Generate explanation'}))
  const explanation=screen.getByTestId('comparison-explanation')
  expect(explanation).toHaveTextContent('Demo explanation · not a live AI result')
  expect(explanation).toHaveTextContent('120 kcal less than the usual order')
  expect(explanation).not.toHaveTextContent('Sodium:')
  await user.clear(screen.getByLabelText('Usual order calories (kcal)'))
  expect(screen.queryByTestId('comparison-explanation')).not.toBeInTheDocument()
  expect(screen.getByRole('button',{name:'Generate explanation'})).toBeDisabled()
})

// The numbered order badge is small text; it must use the accessible action pair.
test('Fast Hack order badge uses the contrast-safe orange and white pair', () => {
  render(<FastHackOrderStep draft={orderDraft()} steps={[]} onOrder={vi.fn()} onSteps={vi.fn()}/>)
  expect(screen.getByText('01')).toHaveClass('bg-accent-button', 'text-on-accent-button')
})
