import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CardIngredient, UsdaFoodItem } from '../types'
import { IngredientStep, scaleToGrams } from './IngredientStep'

const { fetchMock } = vi.hoisted(() => ({ fetchMock: vi.fn() }))
vi.mock('../demoApi', () => ({ STUDIO_DEMO: true, studioFetch: fetchMock }))
const chicken: UsdaFoodItem = { name: 'Chicken breast, cooked', calories: 165, protein_g: 31, carbs_g: 0, fat_g: 3.6, fiber_g: 0 }

function Harness({ onChange = () => {} }: { onChange?: (ingredients: CardIngredient[]) => void }) {
  const [ingredients, setIngredients] = useState<CardIngredient[]>([])
  return <IngredientStep ingredients={ingredients} onIngredientsChange={rows => { setIngredients(rows); onChange(rows) }} />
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
