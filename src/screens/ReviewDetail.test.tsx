import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as contentStore from '@/state/contentStore'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { ReviewDetail } from '@/screens/ReviewDetail'
import { ReviewQueue } from '@/screens/ReviewQueue'
import { resetAssetsForTests } from '@/state/assetStore'
import { getContentItems, resetContentStoreForTests } from '@/state/contentStore'
import { resetSettingsForTests } from '@/state/settingsStore'
import { resetFiltersForTests } from '@/state/filtersStore'
import { resetByteStoreForTests } from '@/lib/assetBytes'
import { setRole } from '@/state/session'
import { initialContentItems } from '@/lib/hydrate'
import { titleFor } from '@/lib/contentDisplay'
import { comparisonSummary } from '@/lib/nutritionCheck'
import { assetRef, type Asset } from '@/models/asset'
import type { ContentItem } from '@/models/content'

vi.mock('@/studio/StudioApp', () => ({ default: ({editCardId,onSubmittedToReview}: {editCardId:string; onSubmittedToReview:(id:string)=>void}) => <button onClick={() => { contentStore.dispatchContent({type:'submit',id:`studio-card:${editCardId}`}); onSubmittedToReview(`studio-card:${editCardId}`) }}>Resubmit {editCardId}</button> }))

const recipe = initialContentItems().find((i) => i.kind === 'recipe')! as ContentItem & { kind: 'recipe' }
const hack = initialContentItems().find((i) => i.kind === 'hack')! as ContentItem & { kind: 'hack' }

const withImage = (image: string): ContentItem =>
  ({ ...recipe, status: 'in_review', payload: { ...recipe.payload, image } }) as ContentItem

/** An in-review copy of `seed`, `day` days into September — lower is older. */
const queued = (seed: ContentItem, id: string, day: number): ContentItem =>
  ({ ...seed, id, status: 'in_review', createdAt: `2026-09-0${day}T00:00:00.000Z` }) as ContentItem

const asset = (id: string, over: Partial<Asset> = {}): Asset => ({
  id,
  state: 'library',
  alt: 'A bowl of soup',
  mime: 'image/png',
  width: 1600,
  height: 1200,
  bytes: 200,
  imageSource: { kind: 'generated', prompt: 'p', template: 'recipe', model: 'mock', seed: 1 },
  tags: ['recipe'],
  createdAt: '2026-09-14T00:00:00.000Z',
  createdBy: 'admin.user',
  ...over,
})

/** A data router, as the app uses, with the real queue behind `/review`. */
const renderAt = (id: string) => {
  const router = createMemoryRouter(
    [
      { path: '/review/:id', element: <ReviewDetail /> },
      { path: '/review', element: <ReviewQueue /> },
    ],
    { initialEntries: [`/review/${id}`] },
  )
  render(<RouterProvider router={router} />)
  return router
}

const stored = (id: string) => getContentItems().find((i) => i.id === id)!

beforeEach(() => {
  resetByteStoreForTests()
  resetAssetsForTests()
  resetContentStoreForTests()
  // Default policy: title, description, image, calories.
  resetSettingsForTests()
  resetFiltersForTests()
  setRole('admin')
})

describe('ReviewDetail image review', () => {
  it('shows where an uploaded image came from and asks for the logo check', () => {
    resetAssetsForTests([
      asset('up_1', {
        imageSource: {
          kind: 'uploaded',
          filename: 'bowl.png',
          rightsConfirmedBy: 'admin',
          rightsConfirmedAt: '2026-09-14T10:00:00.000Z',
        },
      }),
    ])
    resetContentStoreForTests([withImage(assetRef('up_1'))])
    renderAt(recipe.id)

    expect(screen.getByText('bowl.png')).toBeInTheDocument()
    expect(screen.getByText(/Uploaded as/)).toHaveTextContent(/Uploaded as bowl\.png · rights confirmed by admin on/)
    expect(screen.getByText('Logo and identity check')).toBeInTheDocument()
  })

  it('shows surviving references and marks a deleted one', async () => {
    resetAssetsForTests([
      asset('gen_1', {
        imageSource: {
          kind: 'generated',
          prompt: 'p',
          template: 'recipe',
          model: 'mock',
          seed: 1,
          referenceIds: ['ref_kept', 'ref_gone'],
        },
      }),
      asset('ref_kept', { alt: 'The original bowl' }),
    ])
    resetContentStoreForTests([withImage(assetRef('gen_1'))])
    renderAt(recipe.id)

    expect(screen.getByText('Made from references')).toBeInTheDocument()
    expect(screen.getAllByText('Reference deleted')).toHaveLength(1)
    // No bytes are stored in this test, so the thumbnail resolves to its
    // placeholder — named after the referenced asset's alt text.
    expect(await screen.findByRole('img', { name: 'The original bowl — image data missing' })).toBeInTheDocument()
  })
})

describe('ReviewDetail content', () => {
  it('a recipe shows its ingredients and numbered steps', () => {
    resetContentStoreForTests([queued(recipe, 'r1', 1)])
    renderAt('r1')

    const ingredients = screen.getByRole('list', { name: 'Ingredients' })
    expect(within(ingredients).getAllByRole('listitem')).toHaveLength(recipe.payload.ingredients.length)
    const steps = screen.getByRole('list', { name: 'Steps' })
    expect(steps.tagName).toBe('OL')
    expect(within(steps).getAllByRole('listitem')).toHaveLength(recipe.payload.steps.length)
    expect(within(steps).getByText(recipe.payload.steps[0])).toBeInTheDocument()
  })

  it('a hack shows its order script and the comparison with the usual order', () => {
    resetContentStoreForTests([queued(hack, 'h1', 1)])
    renderAt('h1')

    const script = screen.getByRole('list', { name: 'Order script' })
    expect(script.tagName).toBe('OL')
    expect(within(script).getAllByRole('listitem')).toHaveLength(hack.payload.orderScript.length)
    expect(screen.getByRole('heading', { name: 'This hack vs the usual order' })).toBeInTheDocument()
    const p = hack.payload
    const summary = comparisonSummary(p.calories, p.protein, p.comparisonCalories, p.comparisonProtein)!
    expect(summary).not.toBeNull()
    expect(screen.getByText(`${summary.calories} · ${summary.protein}`)).toBeInTheDocument()
  })

  it('a real zero reads as a number, not as unset', () => {
    const lean = queued(hack, 'h1', 1) as ContentItem & { kind: 'hack' }
    resetContentStoreForTests([{ ...lean, payload: { ...lean.payload, fat: 0, comparisonProtein: 0, comparisonCalories: 0 } }])
    renderAt('h1')

    const nutrition = screen.getByRole('region', { name: 'Nutrition' })
    const usualCalories = within(nutrition).getAllByText('Calories').at(-1)!.nextElementSibling
    expect(usualCalories).toHaveTextContent('0 kcal')
    const fat = within(nutrition).getByText('Fat').nextElementSibling
    expect(fat).toHaveTextContent('0g')
    const usualProtein = within(nutrition).getAllByText('Protein').at(-1)!.nextElementSibling
    expect(usualProtein).toHaveTextContent('0g')
    expect(within(nutrition).queryByText('—')).toBeNull()
  })

  it('lists what is still needed before publishing for an incomplete item', () => {
    const incomplete = queued(recipe, 'r1', 1) as ContentItem & { kind: 'recipe' }
    resetContentStoreForTests([{ ...incomplete, payload: { ...incomplete.payload, description: '' } }])
    renderAt('r1')

    const needed = screen.getByRole('list', { name: 'Still needed before publishing' })
    expect(within(needed).getByText('Description')).toBeInTheDocument()
    expect(screen.queryByText('Nothing — this can be published once approved.')).toBeNull()
  })
})

describe('ReviewDetail decisions', () => {
  const three = () => resetContentStoreForTests([queued(recipe, 'r1', 1), queued(hack, 'h2', 2), queued(recipe, 'r3', 3)])

  it('an admin sees Approve and Reject', () => {
    three()
    renderAt('r1')
    expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Request changes' })).toBeInTheDocument()
    expect(screen.queryByText('Read-only — approving and rejecting are admin actions.')).toBeNull()
  })

  it('an editor sees neither, and is told why', () => {
    three()
    setRole('editor')
    renderAt('r1')
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Request changes' })).toBeNull()
    expect(screen.getByText('Read-only — approving and rejecting are admin actions.')).toBeInTheDocument()
  })

  it('shows the queue position, and Next moves along it', async () => {
    three()
    const router = renderAt('r1')
    expect(screen.getByText('1 of 3')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous in queue' })).toBeDisabled()

    await userEvent.click(screen.getByRole('button', { name: 'Next in queue' }))
    expect(router.state.location.pathname).toBe('/review/h2')
    expect(screen.getByText('2 of 3')).toBeInTheDocument()
  })

  it('approval stays in the same workspace and permits explicit publishing', async () => {
    three()
    const router = renderAt('r1')
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }))
    expect(router.state.location.pathname).toBe('/review/r1')
    expect(stored('r1').status).toBe('approved')
    expect(screen.getByText(`Approved ${titleFor(recipe)}. Ready to publish from this review.`)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Publish' }))
    expect(stored('r1').status).toBe('published')
    expect(router.state.location.pathname).toBe('/review/r1')
    expect(screen.getByText('Published in this browser only. Nothing was sent to production.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Review next item' }))
    expect(router.state.location.pathname).toBe('/review/h2')
  })

  it('approval of an incomplete item cannot publish; corrections invalidate approval', async () => {
    const incomplete = queued(recipe,'r1',1) as ContentItem & {kind:'recipe'}
    resetContentStoreForTests([{...incomplete,payload:{...incomplete.payload,description:''}}])
    const router = renderAt('r1')
    await userEvent.click(screen.getByRole('button',{name:'Approve'}))
    expect(router.state.location.pathname).toBe('/review/r1')
    expect(screen.getByRole('button',{name:'Publish'})).toBeDisabled()
    await userEvent.click(screen.getByRole('button',{name:'Return to Draft'}))
    expect(stored('r1').status).toBe('draft')
    expect(screen.queryByRole('button',{name:'Publish'})).toBeNull()
    const region=screen.getByRole('region',{name:'Quick corrections'})
    await userEvent.type(within(region).getByLabelText('Description'),'Corrected recipe description')
    await userEvent.click(within(region).getByRole('button',{name:'Save Corrections'}))
    await userEvent.click(within(region).getByRole('button',{name:'Send to Review'}))
    expect(stored('r1').status).toBe('in_review')
    expect(router.state.location.pathname).toBe('/review/r1')
    expect(screen.getByRole('button',{name:'Approve'})).toBeInTheDocument()
    expect(screen.queryByRole('button',{name:'Publish'})).toBeNull()
  })

  it('opens the source Studio editor inside the review route after reopening', async () => {
    resetContentStoreForTests([{...recipe,id:'studio-card:abc',studioCardId:'abc',status:'approved'}])
    const router=renderAt('studio-card:abc')
    await userEvent.click(screen.getByRole('button',{name:'Return to Draft'}))
    expect(stored('studio-card:abc').status).toBe('draft')
    expect(screen.getByRole('region',{name:'Edit submitted card'})).toBeInTheDocument()
    await userEvent.click(await screen.findByRole('button',{name:'Resubmit abc'}))
    expect(router.state.location.pathname).toBe('/review/studio-card:abc')
    expect(stored('studio-card:abc').status).toBe('in_review')
    expect(screen.getByRole('button',{name:'Approve'})).toBeInTheDocument()
    expect(screen.queryByRole('region',{name:'Edit submitted card'})).toBeNull()
  })

  it('a queue that is only empty because of a filter never claims to be caught up', () => {
    // Waiting, but not overdue — so `?age=overdue` hides it.
    resetContentStoreForTests([{ ...queued(recipe, 'r1', 1), createdAt: new Date().toISOString() } as ContentItem])
    const router = createMemoryRouter([{ path: '/review', element: <ReviewQueue /> }], {
      initialEntries: [
        {
          pathname: '/review',
          search: '?age=overdue',
          state: { caughtUp: true, decided: { action: 'approved', title: 'Something else' } },
        },
      ],
    })
    render(<RouterProvider router={router} />)
    expect(screen.getByText('Nothing matches these filters')).toBeInTheDocument()
    expect(screen.queryByText('All caught up')).toBeNull()
  })

  it('rejecting needs a reason, then sends the item back while preserving context', async () => {
    three()
    const router = renderAt('r1')
    const reject = screen.getByRole('button', { name: 'Request changes' })
    await userEvent.click(reject)
    const dialog = screen.getByRole('dialog', { name: `Send back to ${recipe.author}` })

    await userEvent.click(within(dialog).getByRole('button', { name: 'Send back' }))
    expect(within(dialog).getByText('A reason is required to reject.')).toBeInTheDocument()
    expect(stored('r1').status).toBe('in_review')

    await userEvent.type(within(dialog).getByLabelText('What needs to change?'), 'Needs a clearer photo')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send back' }))

    expect(router.state.location.pathname).toBe('/review/r1')
    expect(stored('r1').status).toBe('draft')
    expect(stored('r1').rejectionReason).toBe('Needs a clearer photo')
    expect(screen.getByRole('status')).toHaveTextContent(`Sent ${titleFor(recipe)} back to its author.`)
    await userEvent.click(screen.getByRole('button',{name:'Review next item'}))
    expect(router.state.location.pathname).toBe('/review/h2')
    // The panel does not follow the reviewer to the next item.
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('Escape closes the reject panel and returns focus to Reject', async () => {
    three()
    renderAt('r1')
    await userEvent.click(screen.getByRole('button', { name: 'Request changes' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('button', { name: 'Request changes' })).toHaveFocus()
  })

  describe('when another tab already moved the item', () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    const movedElsewhere = () =>
      vi.spyOn(contentStore, 'dispatchContent').mockImplementation(() => {
        throw new contentStore.IllegalTransitionError('Cannot move from approved to approved')
      })

    it('approving lands on the next item in review and says it had moved on', async () => {
      three()
      const router = renderAt('r1')
      const spy = movedElsewhere()
      await userEvent.click(screen.getByRole('button', { name: 'Approve' }))

      expect(spy).toHaveBeenCalledWith({ type: 'approve', id: 'r1' })
      expect(router.state.location.pathname).toBe('/review/h2')
      expect(screen.getByRole('status')).toHaveTextContent(`${titleFor(recipe)} had already moved on.`)
    })

    it('rejecting lands on the next item in review and says it had moved on', async () => {
      three()
      const router = renderAt('r1')
      await userEvent.click(screen.getByRole('button', { name: 'Request changes' }))
      await userEvent.type(screen.getByLabelText('What needs to change?'), 'Needs a clearer photo')
      const spy = movedElsewhere()
      await userEvent.click(screen.getByRole('button', { name: 'Send back' }))

      expect(spy).toHaveBeenCalledWith({ type: 'reject', id: 'r1', reason: 'Needs a clearer photo' })
      expect(router.state.location.pathname).toBe('/review/h2')
      expect(screen.getByRole('status')).toHaveTextContent(`${titleFor(recipe)} had already moved on.`)
      expect(screen.queryByRole('dialog')).toBeNull()
    })
  })

  it('an unknown id goes back to the queue', () => {
    three()
    const router = renderAt('nope')
    expect(router.state.location.pathname).toBe('/review')
  })
})
