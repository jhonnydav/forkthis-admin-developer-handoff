import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CardIngredient, UsdaFoodItem } from '../types'
import { IngredientStep, scaleToGrams } from './IngredientStep'

const { fetchMock } = vi.hoisted(() => ({ fetchMock: vi.fn() }))
vi.mock('../demoApi', () => ({ STUDIO_DEMO: true, studioFetch: fetchMock }))
const chicken: UsdaFoodItem = { name: 'Chicken breast, cooked', calories: 165, protein_g: 31, carbs_g: 0, fat_g: 3.6, fiber_g: 0 }

function Harness({ onChange = () => {}, showMeasures = false, initial = [] }: { onChange?: (ingredients: CardIngredient[]) => void; showMeasures?: boolean; initial?: CardIngredient[] }) {
  const [ingredients, setIngredients] = useState<CardIngredient[]>(initial)
  return <IngredientStep showMeasures={showMeasures} ingredients={ingredients} onIngredientsChange={rows => { setIngredients(rows); onChange(rows) }} />
}

describe('IngredientStep', () => {
  beforeEach(() => { fetchMock.mockReset() })

  it('shows the demo nutrition source on hover, focus and click', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const info = screen.getByRole('button', { name: 'Nutrition source' })
    await user.hover(info)
    expect(screen.getByRole('tooltip')).toHaveTextContent('Bundled demo values, not a live lookup')
    await user.unhover(info)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    await user.tab()
    expect(info).toHaveFocus()
    expect(info).toHaveAccessibleDescription(/Per-100 g/)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    await user.click(info)
    expect(screen.getByRole('tooltip')).toBeInTheDocument()
    await user.click(info)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('scales USDA values at fractional grams', () => {
    expect(scaleToGrams(chicken, 125.5)).toEqual({ calories: 207, protein_g: 38.9, carbs_g: 0, fat_g: 4.5, fiber_g: 0 })
  })

  it('suggests automatically, calculates only on request, and hides stale totals', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ foods: [chicken] }) })
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    const input = screen.getByRole('combobox', { name: 'Search ingredients' })
    await user.type(input, 'chicken')
    await screen.findByRole('option', { name: chicken.name })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await user.keyboard('{ArrowDown}{Enter}')
    const amount = screen.getByRole('spinbutton', { name: `Grams for ${chicken.name}` })
    await user.clear(amount)
    await user.type(amount, '125.5')
    expect(screen.queryByRole('region', { name: 'Total nutrition' })).not.toBeInTheDocument()
    expect(onChange).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Generate macros' }))
    expect(onChange).toHaveBeenCalledWith([expect.objectContaining({ grams: 125.5, calories: 207, protein_g: 38.9 })])
    expect(within(screen.getByRole('region', { name: 'Total nutrition' })).getByText('207 kcal')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: `Remove ${chicken.name}` }))
    expect(screen.queryByRole('region', { name: 'Total nutrition' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Clear macros' }))
    expect(onChange).toHaveBeenLastCalledWith([])
  })

  it('does not offer unrelated offline fallbacks or fabricate macros', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ source: 'offline_usda', foods: [chicken] }) })
    const user = userEvent.setup()
    render(<Harness />)
    await user.type(screen.getByRole('combobox'), 'unknown topping')
    expect(await screen.findByText(/No sample matches/)).toBeInTheDocument()
    expect(screen.queryByRole('option')).not.toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Generate macros' })).toBeDisabled())
  })
})

it('offers useful quick searches and keeps clear/query/result states keyboard accessible', async () => {
  fetchMock.mockReset()
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ foods: [chicken] }) })
  const user = userEvent.setup()
  render(<Harness />)
  const input = screen.getByRole('combobox', {name:'Search ingredients'})
  await user.click(screen.getByRole('button',{name:/^Chicken$/}))
  expect(input).toHaveValue('Chicken')
  const result=await screen.findByRole('option',{name:chicken.name})
  expect(result).toHaveTextContent('165 kcal · 31 g protein / 100 g')
  await user.click(screen.getByRole('button',{name:'Clear ingredient search'}))
  expect(input).toHaveFocus()
  expect(input).toHaveValue('')
  expect(screen.queryByRole('option')).not.toBeInTheDocument()
})

it('offers all requested units and preserves legacy count choices; mass converts automatically', async () => {
  const user=userEvent.setup()
  const onChange=vi.fn()
  const initial:CardIngredient={id:'chicken',name:chicken.name,grams:100,unit_label:'100g',source:'manual',base_per_100g:chicken,...scaleToGrams(chicken,100)}
  render(<Harness showMeasures initial={[initial]} onChange={onChange}/>)
  const select=screen.getByRole('combobox',{name:`Measurement for ${chicken.name}`})
  await user.click(select)
  for(const name of ['Grams','Ounces (weight)','Milligrams','Pounds','Kilograms','Cups (US)','Tablespoons (US)','Teaspoons (US)','Milliliters','Pints (US)','Quarts (US)','Gallons (US)','Pieces','Scoops','Servings'])
    expect(screen.getByRole('option',{name})).toBeInTheDocument()
  await user.click(screen.getByRole('option',{name:'Milligrams'}))
  const quantity=screen.getByRole('spinbutton',{name:`Quantity for ${chicken.name}`})
  expect(quantity).toHaveValue(100000)
  await user.clear(quantity)
  await user.type(quantity,'250000')
  expect(screen.getByText('Equivalent weight: 250g')).toBeInTheDocument()
  expect(screen.queryByRole('spinbutton',{name:/Verified total grams/})).not.toBeInTheDocument()
  await user.click(screen.getByRole('button',{name:'Generate macros'}))
  expect(onChange).toHaveBeenLastCalledWith([expect.objectContaining({grams:250,unit_label:'250000 mg',calories:413})])
  expect(screen.getByRole('button',{name:'Generate macros'})).toBeDisabled()
})
it('volume and count require verified weight, persist through calculation and reopen', async () => {
  const user=userEvent.setup()
  const onChange=vi.fn()
  const initial:CardIngredient={id:'chicken',name:chicken.name,grams:100,unit_label:'100g',source:'manual',base_per_100g:chicken,...scaleToGrams(chicken,100)}
  const {unmount}=render(<Harness showMeasures initial={[initial]} onChange={onChange}/>)
  await user.click(screen.getByRole('combobox',{name:`Measurement for ${chicken.name}`}))
  await user.click(screen.getByRole('option',{name:'Milliliters'}))
  await user.type(screen.getByRole('spinbutton',{name:`Quantity for ${chicken.name}`}), '125')
  expect(screen.getByRole('button',{name:'Generate macros'})).toBeDisabled()
  await user.type(screen.getByRole('spinbutton',{name:`Verified total grams for ${chicken.name}`}), '75')
  await user.click(screen.getByRole('button',{name:'Generate macros'}))
  expect(onChange).toHaveBeenLastCalledWith([expect.objectContaining({grams:75,unit_label:'125 ml',calories:124})])
  const saved=onChange.mock.lastCall![0]
  unmount()
  render(<Harness showMeasures initial={saved}/>)
  expect(screen.getByRole('combobox',{name:`Measurement for ${chicken.name}`})).toHaveTextContent('Milliliters')
  expect(screen.getByRole('spinbutton',{name:`Quantity for ${chicken.name}`})).toHaveValue(125)
  expect(screen.getByRole('spinbutton',{name:`Verified total grams for ${chicken.name}`})).toHaveValue(75)
  expect(screen.getByRole('button',{name:'Generate macros'})).toBeDisabled()
})
