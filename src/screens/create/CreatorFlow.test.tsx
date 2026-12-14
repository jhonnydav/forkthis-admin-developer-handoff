import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { CreatorHome, CreatorNewRoute } from '@/screens/create/CreatorFlow'
import { ContentEditor } from '@/screens/ContentEditor'
import { getContentItems, resetContentStoreForTests } from '@/state/contentStore'
import { resetSettingsForTests } from '@/state/settingsStore'
import { resetAssetsForTests } from '@/state/assetStore'
import { resetByteStoreForTests } from '@/lib/assetBytes'
import { resetGenerationForTests } from '@/state/generationStore'
import { setRole } from '@/state/session'
import { StudioWorkspace } from '@/screens/studio/StudioWorkspace'
import { blankItemFor } from '@/lib/blankItem'

const mount = (url = '/create') => {
  const router = createMemoryRouter([
    { path: '/create', element: <CreatorHome /> },
    { path: '/create/:kind/:id', element: <CreatorNewRoute /> },
    { path: '/content/:kind/new', element: <ContentEditor /> },
    { path: '/studio/advanced/:dishId', element: <StudioWorkspace /> },
  ], { initialEntries: [url] })
  render(<RouterProvider router={router} />)
  return router
}

const openStep = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  await user.click(screen.getByRole('button', { name: /step [1-6] of 6/i }))
  const steps = screen.getByRole('dialog', { name: 'Creation steps' })
  await user.click(within(steps).getByRole('button', { name: new RegExp(name + '$', 'i') }))
}

beforeEach(() => {
  resetContentStoreForTests([])
  resetSettingsForTests()
  resetAssetsForTests()
  resetByteStoreForTests()
  resetGenerationForTests()
  setRole('admin')
})

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })

describe('guided creator', () => {
  it('starts a recipe from its name and can save, skip photo and resume', async () => {
    const user = userEvent.setup()
    const router = mount()
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull()
    await user.click(screen.getByRole('link', { name: 'Recipe' }))
    expect(await screen.findByRole('heading', { name: 'Dish details' })).toBeVisible()
    expect(getContentItems()).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: 'Continue to ingredients' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a dish name')
    await user.type(screen.getByRole('textbox', { name: 'Title' }), 'Lemon rice bowl')
    await user.type(screen.getByRole('textbox', { name: /Description/ }), 'Rice, lemon and herbs')
    expect(screen.getByRole('button', { name: /^Preview$/ })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Continue to ingredients' }))
    expect(getContentItems()[0]).toMatchObject({ kind: 'recipe', status: 'draft', payload: { title: 'Lemon rice bowl', description: 'Rice, lemon and herbs' } })
    await user.click(screen.getByRole('button', { name: 'Continue to method' }))
    await user.click(screen.getByRole('button', { name: 'Continue to nutrition' }))
    await user.click(screen.getByRole('button', { name: 'Continue to image' }))
    expect(screen.getByRole('button', { name: /^Preview$/ })).toBeVisible()
    expect(screen.getByRole('button', { name: /Step 5 of 6/ })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Generate an image' }))
    expect(await screen.findByRole('navigation', { name: 'Photo workflow' })).toBeVisible()
    expect(router.state.location.search).toBe('?from=creator')
    await user.click(screen.getByRole('link', { name: 'Back to draft' }))
    await user.click(await screen.findByRole('button', { name: 'Skip photo for now' }))
    expect(screen.getByRole('button', { name: 'Send for review' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Open checklist' }))
    expect(screen.getByRole('dialog', { name: 'Before you send for review' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: /fix calories/i }))
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Calories' })).toHaveFocus())
    await user.click(screen.getByRole('button', { name: 'Done' }))
    await user.click(screen.getByRole('button', { name: 'Save draft' }))
    await router.navigate('/create')
    await user.click(await screen.findByText('Recent drafts'))
    expect(await screen.findByRole('link', { name: /lemon rice bowl/i })).toBeVisible()
  })

  it('collects recipe steps in focused pages and applies a complete per-serving nutrition estimate', async () => {
    const user = userEvent.setup()
    mount('/create/recipes/new')
    await user.type(screen.getByRole('textbox', { name: 'Title' }), 'Rice bowl')
    await user.click(await screen.findByRole('button', { name: 'Continue to ingredients' }))
        await user.type(screen.getByRole('combobox', { name: 'Search for an ingredient' }), 'chicken breast{Enter}')
    await user.type(screen.getByRole('spinbutton', { name: 'Amount' }), '200{Enter}')
    await user.type(screen.getByRole('combobox', { name: 'Search for an ingredient' }), 'brown rice{Enter}')
    await user.type(screen.getByRole('spinbutton', { name: 'Amount' }), '1')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Unit' }), 'cup')
    await user.keyboard('{Enter}')
    await user.click(screen.getByRole('button', { name: 'Continue to method' }))
    await user.type(screen.getByRole('textbox', { name: 'Step 1' }), 'Cook the rice{Enter}')
    await user.type(screen.getByRole('textbox', { name: 'Step 2' }), 'Add chicken{Enter}')
    await user.click(screen.getByRole('button', { name: 'Continue to nutrition' }))
    await user.clear(screen.getByRole('spinbutton', { name: 'Number of servings' }))
    await user.type(screen.getByRole('spinbutton', { name: 'Number of servings' }), '2')
    await user.click(screen.getByRole('button', { name: 'Get nutrition values' }))
    expect(screen.getByText('284.9')).toBeVisible()
    await user.click(screen.getByText('How this was worked out'))
    expect(screen.getByText(/200 g Chicken breast, cooked → Chicken breast, cooked/)).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Use these values' }))
    await user.click(screen.getByRole('button', { name: 'Continue to image' }))
    const saved = getContentItems()[0]
    if (saved.kind !== 'recipe') throw new Error('Expected recipe')
    expect(saved.payload.ingredients).toEqual(['200 g Chicken breast, cooked', '1 cup Brown rice, cooked'])
    expect(saved.payload.steps).toEqual(['Cook the rice', 'Add chicken'])
    expect(saved.payload.calories).toBe(284.9)
    expect(saved.payload.nutritionEstimate?.servings).toBe(2)
    await user.click(screen.getByRole('button', { name: 'Back' }))
    await user.click(screen.getByRole('button', { name: 'Back' }))
    await user.click(screen.getByRole('button', { name: 'Back' }))
    await user.type(screen.getByRole('combobox', { name: 'Search for an ingredient' }), 'butter{Enter}')
    await user.type(screen.getByRole('spinbutton', { name: 'Amount' }), '10{Enter}')
    await user.click(screen.getByRole('button', { name: /^Preview$/ }))
    expect(screen.getByText('Nutrition needs updating after your changes.')).toBeVisible()
  })

  it('adds a suggested ingredient, edits it in place, and offers serving shortcuts', async () => {
    const user = userEvent.setup()
    mount('/create/recipes/new?title=Sweet+potato+bowl')
    await user.click(screen.getByRole('button', { name: 'Continue to ingredients' }))
    await user.click(within(screen.getByRole('group', { name: 'Suggested ingredients' })).getByRole('button', { name: /Sweet potato/i }))
    await user.click(screen.getByRole('button', { name: '100 g' }))
    await user.click(screen.getByRole('button', { name: /^Add$/ }))
    await user.click(screen.getByRole('button', { name: /^Edit 100 g Sweet potato/i }))
    const input = screen.getByRole('textbox', { name: 'Edit ingredient line' })
    await user.clear(input)
    await user.type(input, '50 g Sweet potato{Enter}')
    expect(screen.getByRole('button', { name: 'Edit 50 g Sweet potato' })).toBeVisible()
    await openStep(user, 'Nutrition')
    expect(screen.getByText(/1 of 1 measured ingredients matched/)).toBeVisible()
    await user.click(within(screen.getByRole('group', { name: 'Suggested serving counts' })).getByRole('button', { name: '2' }))
    expect(screen.getByRole('spinbutton', { name: 'Number of servings' })).toHaveValue(2)
  })

  it('keeps incomplete fast-hack calculations out of the saved nutrition', async () => {
    const user = userEvent.setup()
    const blank = blankItemFor('hack', 'admin.user')
    if (blank.kind !== 'hack') throw new Error('Expected a fast hack')
    resetContentStoreForTests([{ ...blank, payload: { ...blank.payload, title: 'Lunch bowl', calories: 450 } }])
    mount('/create/hacks/' + blank.id + '?step=nutrition')
    await user.click(screen.getByRole('button', { name: 'Add ingredients' }))
    await user.click(screen.getByText('Paste ingredient amounts'))
    await user.type(screen.getByRole('textbox', { name: 'Ingredient amounts' }), '200 g chicken breast{Enter}mystery sauce')
    await user.click(screen.getByRole('button', { name: 'Done' }))
    await user.click(screen.getByRole('button', { name: 'Get nutrition values' }))
    expect(screen.getByText(/No incomplete totals were applied/)).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Use these values' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Continue to image' }))
    const saved = getContentItems()[0]
    if (saved.kind !== 'hack') throw new Error('Expected a fast hack')
    expect(saved.payload.calories).toBe(450)
    expect(saved.payload.nutritionInputs?.ingredients).toContain('mystery sauce')
  })

  it('reuses an existing library photo and saves it on the draft', async () => {
    const user = userEvent.setup()
    const draft = blankItemFor('recipe', 'admin.user')
    if (draft.kind !== 'recipe') throw new Error('Expected a recipe')
    resetAssetsForTests([{ id: 'existing-photo', state: 'library', alt: 'Lentil soup', tags: ['recipe'], mime: 'image/webp', width: 640, height: 640, bytes: 1000, createdBy: 'admin.user',
      imageSource: { kind: 'path' },
      createdAt: '2026-12-14T00:00:00Z' }])
    resetContentStoreForTests([{ ...draft, payload: { ...draft.payload, title: 'My lentil bowl' } }])
    mount('/create/recipes/' + draft.id + '?step=photo')
    await user.click(screen.getByRole('button', { name: 'Use an existing photo' }))
    await user.click(screen.getByRole('button', { name: 'Choose from library' }))
    const dialog = screen.getByRole('dialog', { name: 'Choose from library' })
    await user.click(within(dialog).getByRole('button', { name: /Lentil soup/ }))
    expect(dialog).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save draft' }))
    expect(getContentItems().find(item => item.id === draft.id)?.payload.image).toBe('asset:existing-photo')
  })

  it('opens an existing dish and makes a separate editable copy of published content', async () => {
    const user = userEvent.setup()
    const blank = blankItemFor('recipe', 'admin.user')
    if (blank.kind !== 'recipe') throw new Error('Expected a recipe fixture')
    resetContentStoreForTests([{ ...blank, status: 'published', payload: { ...blank.payload, title: 'Existing pasta' } }])
    mount('/create/recipes/new')
    await user.click(screen.getByRole('button', { name: 'Open an existing dish' }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Existing dish' }), blank.id)
    await user.click(screen.getByRole('button', { name: 'Open dish' }))
    expect(await screen.findByText(/its details are read-only/i)).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Create an editable copy' }))
    expect(await screen.findByRole('textbox', { name: 'Title' })).toHaveValue('Existing pasta (copy)')
    expect(getContentItems().map(item => item.status)).toEqual(['published', 'draft'])
  })

  it('starts a fast hack with its own fields and preserves a search-prefilled title', async () => {
    const user = userEvent.setup()
    mount('/create/hacks/new?title=Chicken%20taco')
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('Chicken taco')
    expect(await screen.findByRole('combobox', { name: 'Restaurant' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Continue to order' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Order' })).toBeVisible()
    expect(screen.queryByRole('group', { name: 'Ingredients' })).toBeNull()
    expect(getContentItems()[0].kind).toBe('hack')
  })

  it('sends a complete draft to review without publishing', async () => {
    const user = userEvent.setup()
    const blank = blankItemFor('recipe', 'admin.user')
    if (blank.kind !== 'recipe') throw new Error('Expected a recipe fixture')
    resetContentStoreForTests([{ ...blank, payload: { ...blank.payload, title: 'Crispy tofu', description: 'Crispy bowl', time: '20 min', image: '/img/food-cards-v2/01-chicken-bowl', calories: 420, ingredients: ['200 g tofu'], steps: ['Bake the tofu'] } }])
    mount(`/create/recipes/${blank.id}?step=review`)
    await user.click(screen.getByRole('button', { name: 'Send for review' }))
    expect(await screen.findByText('Sent for review. Nothing has been published.')).toBeVisible()
    expect(getContentItems()[0].status).toBe('in_review')
    await user.click(screen.getByRole('button', { name: 'Approve' }))
    expect(getContentItems()[0].status).toBe('approved')
    await user.click(screen.getByRole('button', { name: 'Publish' }))
    expect(getContentItems()[0].status).toBe('published')
  })

  it('resets the legacy editor at a clean content-type change', async () => {
    const user = userEvent.setup()
    const router = mount('/content/recipes/new')
    await user.click(screen.getByRole('button', { name: 'Next: Image' }))
    expect(screen.getByRole('heading', { name: 'Image' })).toBeVisible()
    await router.navigate('/content/hacks/new')
    expect(await screen.findByRole('combobox', { name: /restaurant/i })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'New fast hack' })).toBeVisible()
  })

  it('keeps optional details and the step menu out of the default view', async () => {
    const user = userEvent.setup()
    const blank = blankItemFor('recipe', 'admin.user')
    if (blank.kind !== 'recipe') throw new Error('Expected a recipe fixture')
    resetContentStoreForTests([{ ...blank, payload: { ...blank.payload, title: 'Lemon rice bowl' } }])
    mount('/create/recipes/' + blank.id)
    expect(await screen.findByRole('heading', { level: 1, name: 'Dish details' })).toBeVisible()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('group', { name: 'Difficulty' })).toBeNull()
    const timing = screen.getByRole('button', { name: /Timing and difficulty/ })
    await user.click(timing)
    expect(screen.getByRole('dialog', { name: 'Timing and difficulty' })).toBeVisible()
    fireEvent(screen.getByRole('dialog', { name: 'Timing and difficulty' }), new Event('cancel', { bubbles: true, cancelable: true }))
    expect(timing).toHaveFocus()
    await openStep(user, 'Method')
    expect(await screen.findByRole('heading', { level: 1, name: 'Method' })).toBeVisible()
  })

  it('opens app previews and checklist on demand', async () => {
    const user = userEvent.setup()
    const blank = blankItemFor('recipe', 'admin.user')
    if (blank.kind !== 'recipe') throw new Error('Expected a recipe fixture')
    resetContentStoreForTests([{ ...blank, payload: { ...blank.payload, title: 'Lemon rice bowl', ingredients: ['1 cup rice', '1 lemon'], steps: ['Cook the rice.'] } }])
    mount('/create/recipes/' + blank.id + '?step=preview')
    expect(await screen.findByRole('heading', { level: 1, name: 'Preview your recipe' })).toBeVisible()
    expect(screen.queryByText('Cook the rice.')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'App preview' }))
    const preview = screen.getByRole('dialog', { name: 'App preview' })
    await user.click(within(preview).getByRole('button', { name: 'Detail page' }))
    expect(within(preview).getByText('Cook the rice.')).toBeVisible()
    await user.click(within(preview).getByRole('button', { name: 'Close' }))
    await user.click(screen.getByRole('button', { name: 'Open checklist' }))
    await user.click(screen.getByRole('button', { name: 'Fix Time' }))
    expect(await screen.findByRole('dialog', { name: 'Timing and difficulty' })).toBeVisible()
    expect(within(screen.getByRole('dialog', { name: 'Timing and difficulty' })).getByRole('textbox', { name: 'Time' })).toHaveFocus()
  })

  it('keeps Fast Hack ordering notes separate without losing the generated line', async () => {
    const user = userEvent.setup()
    const blank = blankItemFor('hack', 'admin.user')
    if (blank.kind !== 'hack') throw new Error('Expected a hack fixture')
    resetContentStoreForTests([{ ...blank, payload: { ...blank.payload, title: 'Quick bowl' } }])
    mount('/create/hacks/' + blank.id + '?step=order')
    await user.type(screen.getByRole('textbox', { name: 'What are you starting with?' }), 'Rice bowl')
    const line = screen.getByRole('textbox', { name: 'Ordering line' })
    expect((line as HTMLTextAreaElement).value).toMatch(/Rice bowl/i)
    expect(screen.queryByRole('textbox', { name: 'Pro tip' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Extra order instructions and tip' }))
    await user.type(screen.getByRole('textbox', { name: 'Pro tip' }), 'Ask for sauce separately.')
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect((line as HTMLTextAreaElement).value).toMatch(/Rice bowl/i)
    await user.click(screen.getByRole('button', { name: 'Continue to benefits' }))
    expect(getContentItems()[0].payload).toMatchObject({ proTip: 'Ask for sauce separately.' })
  })

  it('shows only one filled primary button on the preview step', async () => {
    const blank = blankItemFor('recipe', 'admin.user')
    if (blank.kind !== 'recipe') throw new Error('Expected a recipe fixture')
    resetContentStoreForTests([{ ...blank, payload: { ...blank.payload, title: 'Lemon rice bowl' } }])
    mount('/create/recipes/' + blank.id + '?step=preview')
    await screen.findByRole('heading', { level: 1, name: 'Preview your recipe' })
    expect(screen.getAllByRole('button', { name: /Send for review|Approve|Publish/ })).toHaveLength(1)
  })

  it('starts a draft from a pasted recipe and lets the creator place unclear lines', async () => {
    const user = userEvent.setup()
    mount('/create/recipes/new')
    await user.click(screen.getByText('Paste a recipe instead'))
    await user.click(screen.getByLabelText('Paste the recipe'))
    await user.paste('Toast\nIngredients\n2 slices bread\nMethod\n1. Toast it.')
    await user.click(screen.getByRole('button', { name: 'Read the recipe' }))
    await user.click(screen.getByRole('button', { name: 'Start draft from this' }))
    await waitFor(() => expect(getContentItems()).toHaveLength(1))
    const [item] = getContentItems()
    expect(item.kind === 'recipe' && [item.payload.title, item.payload.ingredients, item.payload.steps]).toEqual(['Toast', ['2 slices bread'], ['Toast it.']])
  })

  it('warns what will not carry over before making a fast hack, and keeps the recipe', async () => {
    const user = userEvent.setup()
    const blank = blankItemFor('recipe', 'admin.user')
    if (blank.kind !== 'recipe') throw new Error('Expected a recipe fixture')
    resetContentStoreForTests([{ ...blank, payload: { ...blank.payload, title: 'Lemon rice bowl', ingredients: ['1 lemon'] } }])
    mount('/create/recipes/' + blank.id)
    await user.click(await screen.findByRole('button', { name: 'Make this a Fast Hack instead' }))
    expect(screen.getByRole('dialog', { name: 'Start a Fast Hack from this?' })).toHaveTextContent('Ingredients')
    await user.click(screen.getByRole('button', { name: 'Start the Fast Hack' }))
    await waitFor(() => expect(getContentItems()).toHaveLength(2))
    const hack = getContentItems().find(item => item.kind === 'hack')
    expect(hack?.kind === 'hack' && hack.payload.title).toBe('Lemon rice bowl')
    const recipe = getContentItems().find(item => item.id === blank.id)
    expect(recipe?.kind === 'recipe' && recipe.payload.ingredients).toEqual(['1 lemon'])
  })

  it('offers a fast hack that is not tied to one restaurant', async () => {
    const blank = blankItemFor('hack', 'admin.user')
    if (blank.kind !== 'hack') throw new Error('Expected a hack fixture')
    resetContentStoreForTests([{ ...blank, payload: { ...blank.payload, title: 'Extra protein bowl' } }])
    mount('/create/hacks/' + blank.id)
    expect(await screen.findByRole('option', { name: 'Not tied to one restaurant' })).toBeInTheDocument()
  })

  it('shows whole-recipe totals only when asked', async () => {
    const user = userEvent.setup()
    const blank = blankItemFor('recipe', 'admin.user')
    if (blank.kind !== 'recipe') throw new Error('Expected a recipe fixture')
    resetContentStoreForTests([{ ...blank, payload: { ...blank.payload, title: 'Bowl', calories: 200, protein: 10, carbs: 20, fat: 5, nutritionInputs: { ingredients: '', servings: '4' } } }])
    mount('/create/recipes/' + blank.id + '?step=nutrition')
    expect(within(await screen.findByRole('group', { name: 'Per serving' })).getByText('200')).toBeVisible()
    await user.click(screen.getByRole('radio', { name: 'Whole recipe' }))
    expect(within(screen.getByRole('group', { name: 'Whole recipe' })).getByText('800')).toBeVisible()
  })

  it('saves an edit by itself a moment later and says so', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(screen.getByRole('link', { name: 'Recipe' }))
    await user.type(screen.getByRole('textbox', { name: 'Title' }), 'Lemon rice bowl')
    await user.click(screen.getByRole('button', { name: 'Save draft' }))
    expect(await screen.findByRole('heading', { name: 'Dish details' })).toBeVisible()
    await user.type(screen.getByRole('textbox', { name: /Description/ }), 'Fresh and bright')
    expect(screen.getByText('Saving…')).toBeVisible()
    await waitFor(() => expect(getContentItems()[0].payload).toMatchObject({ description: 'Fresh and bright' }), { timeout: 4000 })
    await waitFor(() => expect(screen.getByText('Draft saved.')).toBeVisible())
  })
})
