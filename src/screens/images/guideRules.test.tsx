import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { attachImageToDraft } from '@/lib/attachImage'
import { blankItemFor } from '@/lib/blankItem'
import { compileRequest, requestProblems } from '@/lib/briefCompiler'
import { getConcepts, keepConcept } from '@/lib/concepts'
import { IngredientPills } from '@/screens/create/IngredientPills'
import { OrderBuilder } from '@/screens/create/OrderBuilder'
import { getContentItems, resetContentStoreForTests } from '@/state/contentStore'

beforeEach(() => { localStorage.clear(); resetContentStoreForTests([]) })

function Pills({ start = [] as string[] }) {
  const [lines, setLines] = useState(start)
  return <><IngredientPills lines={lines} onChange={setLines} /><output>{lines.join('|')}</output></>
}

describe('Creator Studio guide rules', () => {
  it('builds an overhead recipe brief and an eye-level packaged hack brief', () => {
    const soup = compileRequest({ facts: { name: 'Tomato soup', ingredients: ['tomatoes'], camera: 'overhead' }, kind: 'recipe', revision: 'r@1' })
    const sandwich = compileRequest({ facts: { name: 'Chicken sandwich', ingredients: ['pickles on the side'], camera: 'eye_level' }, kind: 'hack', revision: 'h@1' })
    expect([soup.camera, soup.vessel.type, soup.canvas.background]).toEqual(['overhead', 'white_bowl', 'white'])
    expect([sandwich.camera, sandwich.vessel.type, sandwich.vessel.foodInside]).toEqual(['eye_level', 'clear_takeaway', true])
    expect(requestProblems(soup)).toEqual([])
    expect(requestProblems(compileRequest({ facts: { name: '', ingredients: [] }, kind: 'recipe', revision: null }))).toEqual(['Say what the dish is.'])
  })

  it('refuses a stale attach and leaves the existing photo alone', () => {
    const blank = blankItemFor('recipe', 'admin.user')
    resetContentStoreForTests([{ ...blank, payload: { ...blank.payload, image: '/img/old.webp' } } as typeof blank])
    expect(() => attachImageToDraft(blank.id, '/img/new.webp', '2000-01-01T00:00:00.000Z')).toThrow(/changed since you picked/)
    expect(getContentItems()[0].payload).toMatchObject({ image: '/img/old.webp' })
  })

  it('remembers a private concept until it is linked', () => {
    keepConcept('asset_1', 'tomato soup in a white bowl')
    expect(getConcepts()).toEqual([{ assetId: 'asset_1', wording: 'tomato soup in a white bowl' }])
  })

  it('reads a typed amount, and will not add the same ingredient twice without asking', async () => {
    const user = userEvent.setup()
    render(<Pills start={['2 tbsp olive oil']} />)
    const box = screen.getByRole('combobox', { name: 'Search for an ingredient' })
    await user.type(box, '1 tbsp olive oil')
    await user.keyboard('{Enter}')
    expect(screen.getByLabelText('Amount')).toHaveValue(1)
    expect(screen.getByText(/is already in the list/)).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Use existing row' }))
    expect(screen.getByRole('status', { hidden: true }).textContent).toBe('2 tbsp olive oil')
  })

  it('keeps the order changes when the step is left and opened again', async () => {
    const user = userEvent.setup()
    let saved: { base: string; count: number } = { base: '', count: 0 }
    const { unmount } = render(<OrderBuilder line="" onLine={() => {}} onOrder={(base, mods) => { saved = { base, count: mods.length } }} />)
    await user.type(screen.getByLabelText('What are you starting with?'), 'Burger')
    await user.click(screen.getByRole('button', { name: 'Add a change' }))
    expect(saved).toEqual({ base: 'Burger', count: 1 })
    unmount()
    render(<OrderBuilder line="Order the burger." onLine={() => {}} initialBase="Burger" initialMods={[{ id: 'm', kind: 'side', item: 'pickles', replacement: '' }]} />)
    expect(screen.getByLabelText('What are you starting with?')).toHaveValue('Burger')
  })
})
