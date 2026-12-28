import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CardStudioView from './CardStudioView'
import { comparisonError, orderDraft } from './FastHackOrderStep'
import { getContentItems, resetContentStoreForTests } from '@/state/contentStore'
import type { ConsumerCard } from '../types'

const { studioFetch } = vi.hoisted(() => ({ studioFetch: vi.fn() }))
vi.mock('../demoApi', () => ({ STUDIO_DEMO: true, studioFetch }))
const base: ConsumerCard = {
  id: 'old-card', card_type: 'food_hack', title: 'Chicken bowl', subtitle: 'Old description', chain_or_prep: 'Chipotle',
  image_url: '/img/create/carnitas-bowl.webp', dietary_tags: [], steps: ['Ask for the dressing on the side'],
  ingredients: [{ id: 'chicken', name: 'Chicken', unit_label: '120 g', grams: 120, calories: 220, protein_g: 31, carbs_g: 0, fat_g: 4, fiber_g: 0, source: 'manual' }],
  totals: { calories: 220, protein_g: 31, carbs_g: 0, fat_g: 4, fiber_g: 0 },
}
const settings = { libraryItems: [], catalog: [], catalogStatus: 'ready' as const, onToast: vi.fn(), onOpenImageStudio: vi.fn() }
const progress = () => within(screen.getByRole('navigation', { name: 'Creation progress' }))
const selectedStep = (name: string) => expect(progress().getByRole('button', { name: new RegExp(name, 'i') })).toHaveAttribute('aria-current', 'step')
const savedBody = () => JSON.parse(studioFetch.mock.calls.find(([, opt]) => opt?.method === 'POST')?.[1].body ?? '{}')

beforeEach(() => {
  resetContentStoreForTests([])
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  studioFetch.mockReset()
  studioFetch.mockImplementation(async (_url: string, opts: { body: string }) => Response.json({ card: JSON.parse(opts.body) }))
})

afterEach(() => vi.unstubAllGlobals())

describe('Fast Hack and Recipe authoring sequence', () => {
  it('preserves legacy instructions while adding accessible order metadata, comparison and photo approval', async () => {
    const user = userEvent.setup()
    render(<CardStudioView {...settings} selectedCard={base} />)
    expect(screen.getByRole('heading', { name: 'Fast Food Hack details' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Location' })).toHaveValue('Chipotle')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    selectedStep('start your order')
    expect(screen.getByLabelText('Order name')).toHaveValue('Chicken bowl')
    expect(screen.getByLabelText('Order instruction 1')).toHaveValue(base.steps[0])
    await user.click(screen.getByRole('button', { name: 'Add modification to include' }))
    expect(screen.getByLabelText('Add item 1')).toHaveFocus()
    await user.keyboard('Black beans')
    await user.click(screen.getByRole('button', { name: 'Remove modification from the usual order' }))
    expect(screen.getByLabelText('Remove item 1')).toHaveFocus()
    await user.keyboard('Sour cream')
    expect(screen.getByRole('heading', { name: 'More instructions' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    selectedStep('compared to the usual')
    await user.type(screen.getByLabelText('Why it works 1'), 'Beans add fiber.')
    await user.click(within(screen.getByRole('group', { name: 'Why it works' })).getByRole('button', { name: 'Add item' }))
    await user.type(screen.getByLabelText('Why it works 2'), 'Protein comes from chicken.')
    await user.type(screen.getByLabelText('Gold benefits 1'), 'More fiber per serving.')
    await user.type(screen.getByLabelText('Usual order name'), 'Regular bowl')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/leave all three blank/)
    await user.type(screen.getByLabelText('Usual order calories (kcal)'), '350')
    await user.type(screen.getByLabelText('Usual order protein (g)'), '40')
    expect(within(screen.getByRole('row',{name:/Calories/})).getByText('−130 kcal')).toBeInTheDocument()
    expect(within(screen.getByRole('row',{name:/Protein/})).getByText('−9g')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    selectedStep('dish photo')
    expect(screen.getByRole('button', { name: 'Generate image' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Approve & save' }))
    expect(await screen.findByText('Card saved in this browser.')).toBeInTheDocument()
    expect(savedBody()).toMatchObject({
      id: 'old-card', steps: base.steps, totals: base.totals,
      why_it_works: ['Beans add fiber.', 'Protein comes from chicken.'], goal_benefits: ['More fiber per serving.'],
      fast_hack_order: { order_name: 'Chicken bowl', additions: ['Black beans'], removals: ['Sour cream'], order_tip: '',
        comparison: { name: 'Regular bowl', calories: 350, protein_g: 40 } },
    })
  }, 15000)

  it('keeps the recipe order and sends no Fast Hack-only fields', async () => {
    const user = userEvent.setup()
    render(<CardStudioView {...settings} selectedCard={{ ...base, card_type: 'recipe', why_it_works: ['Uses pantry staples.'], goal_benefits: ['Adds fiber.'] }} />)
    expect(screen.getByRole('heading', { name: 'Recipe details' })).toBeInTheDocument()
    expect(progress().getAllByRole('button')).toHaveLength(4)
    expect(screen.getByLabelText('Why it works 1')).toHaveValue('Uses pantry staples.')
    expect(screen.getByLabelText('Gold benefits 1')).toHaveValue('Adds fiber.')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    selectedStep('instructions')
    expect(screen.getByLabelText('Step 1')).toHaveValue(base.steps[0])
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await user.click(screen.getByRole('button', { name: 'Approve & save' }))
    expect(await screen.findByText('Card saved in this browser.')).toBeInTheDocument()
    expect(savedBody()).not.toHaveProperty('fast_hack_order')
    expect(savedBody().steps).toEqual(base.steps)
    expect(savedBody().why_it_works).toEqual(['Uses pantry staples.'])
    expect(savedBody().goal_benefits).toEqual(['Adds fiber.'])
  })

  it('offers equal photo source controls and keeps a photo-less local draft out of review', async () => {
    const user=userEvent.setup();render(<CardStudioView {...settings} proposed selectedCard={{...base,image_url:''}}/>);
    await user.click(progress().getByRole('button',{name:/dish photo/i}));selectedStep('dish photo')
    const choices=screen.getByRole('button',{name:'Generate image'}).parentElement!
    expect(within(choices).getByLabelText('Upload a dish photo')).toBeInTheDocument()
    expect(within(choices).getByRole('button',{name:'Choose from library'})).toBeInTheDocument()
    await user.click(progress().getByRole('button',{name:/review & save/i}));selectedStep('dish photo')
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a photo to review')
    await user.click(screen.getByRole('button',{name:'Save Draft'}))
    expect(await screen.findByText('Draft saved in this browser without a photo.')).toBeInTheDocument()
    expect(getContentItems().find(item=>item.studioCardId==='old-card')?.status).toBe('draft')
    expect(savedBody()).toMatchObject({image_url:''})
  })

  it('allows an unknown usual order but rejects partial or implausible values; photo selection returns to the right step', async () => {
    expect(comparisonError(orderDraft())).toBeNull()
    expect(comparisonError({ ...orderDraft(), usualName: 'Regular', usualCalories: '-1', usualProtein: '0' })).toMatch(/Enter valid calories/)
    const view = render(<CardStudioView {...settings} selectedCard={base} />)
    view.rerender(<CardStudioView {...settings} selectedCard={base} selectedPhoto={{ image_url: '/img/create/crispy-chicken.webp', nonce: 1 }} />)
    expect(await screen.findByRole('button', { name: 'Generate image' })).toBeInTheDocument()
    selectedStep('dish photo')
  })
})


describe('empty dish photo launcher',()=>{
  for(const name of ['Fast-Food Hack','Home Recipe']){
    it(`opens image studio before entering a title for ${name}`,async()=>{
      const user=userEvent.setup(),open=vi.fn()
      render(<CardStudioView {...settings} proposed onOpenImageStudio={open}/>)
      await user.click(screen.getByRole('button',{name:new RegExp(name==='Fast-Food Hack'?'Fast-Food Hack Customize':'Home Recipe Create')}))
      await user.click(progress().getByRole('button',{name:/dish photo/i}))
      const launch=screen.getByRole('button',{name:'Generate image'})
      expect(launch).toBeEnabled()
      await user.click(launch)
      expect(open).toHaveBeenCalledWith(expect.objectContaining({title:'',description:'',promptOverride:'',autoGenerate:false}))
    })
  }
})

describe('Search and reuse saved content as a template', () => {
  it('finds a Fast Hack by ingredient and creates an independent copy including the order, photo, and editorial fields', async () => {
    const user = userEvent.setup();
    const source: ConsumerCard = {
      ...structuredClone(base),
      fast_hack_order: {
        order_name: 'Café chicken bowl', additions: ['Black beans'], removals: ['Sour cream'], order_tip: 'Keep the sauce apart.',
        comparison: { name: 'Regular bowl', calories: 355, protein_g: 24 },
      },
      why_it_works: ['Extra greens are filling.'],
      goal_benefits: ['More protein.'],
    };
    const before = structuredClone(source);
    render(<CardStudioView {...settings} catalog={[source]} />);
    const search = screen.getByRole('searchbox', { name: 'Search recipes and Fast Hacks' });
    await user.type(search, 'CAFE Chipotle');
    const choice = screen.getByRole('button', { name: 'Use Chicken bowl as a template' });
    choice.focus();
    await user.keyboard('{Enter}');
    expect(screen.getByLabelText('Dish Name')).toHaveFocus();
    expect(screen.getByRole('combobox', { name: 'Location' })).toHaveValue(source.chain_or_prep);
    expect(studioFetch).not.toHaveBeenCalled();
    await user.clear(screen.getByLabelText('Dish Name'));
    await user.type(screen.getByLabelText('Dish Name'), 'Independent copy');
    await user.click(progress().getByRole('button', { name: /start your order/i }));
    expect(screen.getByLabelText('Order name')).toHaveValue('Café chicken bowl');
    expect(screen.getByLabelText('Add item 1')).toHaveValue('Black beans');
    expect(screen.getByLabelText('Remove item 1')).toHaveValue('Sour cream');
    await user.click(progress().getByRole('button', { name: /compared to the usual/i }));
    expect(screen.getByLabelText('Why it works 1')).toHaveValue(source.why_it_works![0]);
    expect(screen.getByLabelText('Gold benefits 1')).toHaveValue(source.goal_benefits![0]);
    expect(screen.getByLabelText('Usual order name')).toHaveValue('Regular bowl');
    await user.click(progress().getByRole('button', { name: /dish photo/i }));
    expect(screen.getByAltText('Independent copy dish photo')).toHaveAttribute('src', source.image_url);
    await user.click(screen.getByRole('button', { name: 'Approve & save' }));
    expect(await screen.findByText('Card saved in this browser.')).toBeInTheDocument();
    expect(savedBody()).toMatchObject({
      id: null, title: 'Independent copy', ingredients: before.ingredients, totals: before.totals,
      fast_hack_order: before.fast_hack_order, steps: before.steps, why_it_works: before.why_it_works,
      goal_benefits: before.goal_benefits, image_url: before.image_url,
    });
    expect(source).toEqual(before);
  });

  it('prefers a saved recipe over its duplicate quick starter and keeps quick starters accessible', async () => {
    const user = userEvent.setup();
    const recipe: ConsumerCard = {
      ...base, id: 'existing-salmon', title: 'Lemon Herb Salmon', card_type: 'recipe',
      dietary_tags: ['Gluten-Free'], why_it_works: ['Uses one pan.'], fast_hack_order: null,
    };
    render(<CardStudioView {...settings} catalog={[recipe]} />);
    const search = screen.getByRole('searchbox');
    await user.type(search, 'no-such-dish');
    expect(screen.getByRole('status')).toHaveTextContent('No matches.');
    expect(screen.getByRole('heading', { name: 'Quick templates' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Clear template search' }));
    expect(search).toHaveFocus();
    expect(search).toHaveValue('');
    await user.type(search, 'lemon salmon');
    const matches = screen.getByRole('list', { name: 'Matching templates' });
    expect(within(matches).getAllByRole('button')).toHaveLength(1);
    await user.click(within(matches).getByRole('button', { name: 'Use Lemon Herb Salmon as a template' }));
    expect(screen.getByRole('heading', { name: 'Recipe details' })).toBeVisible();
    expect(screen.getByLabelText('Why it works 1')).toHaveValue('Uses one pan.');
  });

  it('keeps all search cards accessible in one horizontal rail with arrow-key selection', async () => {
    const user = userEvent.setup();
    render(<CardStudioView {...settings} proposed catalog={[]} />);
    await user.type(screen.getByRole('searchbox'), 'chicken');
    const rail = screen.getByRole('list', {name:'Matching templates'});
    expect(rail).toHaveClass('overflow-x-auto');
    const results=within(rail).getAllByRole('button');
    expect(results.length).toBeGreaterThan(1);
    results[0].focus();
    await user.keyboard('{ArrowRight}');
    expect(results[1]).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(results[0]).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('list',{name:'Matching templates'})).not.toBeInTheDocument();
  });

  it('still searches quick templates when the saved catalog is unavailable', async () => {
    const user = userEvent.setup();
    render(<CardStudioView {...settings} catalogStatus="unavailable" />);
    await user.type(screen.getByRole('searchbox'), 'overnight oats');
    expect(screen.getByRole('status')).toHaveTextContent('Saved workbench cards are unavailable.');
    await user.click(screen.getByRole('button', { name: 'Use Overnight Oats & Apple as a template' }));
    expect(screen.getByLabelText('Dish Name')).toHaveValue('Overnight Oats & Apple');
    expect(studioFetch).not.toHaveBeenCalled();
  });
});

describe('one-click review-only examples',()=>{
 it('loads coherent editable Recipe and Fast Hack examples without saving anything',async()=>{
   const user=userEvent.setup(); const recipe=render(<CardStudioView {...settings} proposed/>);
   await user.click(screen.getByRole('button',{name:'Try Recipe demo'}));
   expect(screen.getByLabelText('Dish Name')).toHaveValue('Grilled Chicken & Quinoa Bowl');
   await user.click(progress().getByRole('button',{name:/review.*save/i}));
   expect(screen.getByRole('button',{name:'Send to Review'})).toBeEnabled();
   expect(studioFetch).not.toHaveBeenCalled();recipe.unmount();
   render(<CardStudioView {...settings} proposed/>);
   await user.click(screen.getByRole('button',{name:'Try Fast Hack demo'}));
   expect(screen.getByLabelText('Order Name')).toHaveValue('Carnitas & Black Bean Bowl');
   await user.click(progress().getByRole('button',{name:/review.*save/i}));
   expect(screen.getByRole('button',{name:'Send to Review'})).toBeEnabled();
   expect(studioFetch).not.toHaveBeenCalled();
 })
})

describe('recipe difficulty is retired', () => {
  it('omits the field in details, expanded review and new recipe submission', async () => {
    const user = userEvent.setup()
    const recipe: ConsumerCard = {...base, card_type: 'recipe', id: 'template-recipe', title: 'Recipe QA template', prep_minutes: 15, difficulty: 'Medium'}
    render(<CardStudioView {...settings} proposed catalog={[recipe]} />)
    await user.type(screen.getByRole('searchbox'), recipe.title)
    await user.click(screen.getByRole('button', {name:'Use '+recipe.title+' as a template'}))
    expect(screen.queryByLabelText('Difficulty')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Meal Category')).toBeVisible()
    expect(screen.getByLabelText('Total Time (min)')).toHaveValue(15)
    await user.click(progress().getByRole('button',{name:/review.*save/i}))
    await user.click(screen.getByText('Details', {selector:'summary',exact:false}))
    expect(screen.queryByText('Difficulty')).not.toBeInTheDocument()
    expect(screen.queryByText('Medium')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button',{name:'Send to Review'}))
    expect(await screen.findByText('Sent to Review. Nothing has been published.')).toBeVisible()
    expect(savedBody()).not.toHaveProperty('difficulty')
    expect(getContentItems()[0]).toMatchObject({status:'in_review',kind:'recipe',payload:{difficulty:''}})
  })
  it('preserves a stored legacy value when editing without displaying or requiring it', async () => {
    const user = userEvent.setup()
    render(<CardStudioView {...settings} proposed selectedCard={{...base,card_type:'recipe',prep_minutes:15,difficulty:'Hard'}} />)
    expect(screen.queryByLabelText('Difficulty')).not.toBeInTheDocument()
    await user.click(progress().getByRole('button',{name:/review.*save/i}))
    await user.click(screen.getByRole('button',{name:'Send to Review'}))
    expect(await screen.findByText('Sent to Review. Nothing has been published.')).toBeVisible()
    expect(savedBody()).toMatchObject({difficulty:'Hard'})
  })
})

describe('admin-authored tags in the proposed editor', () => {
  beforeEach(() => localStorage.clear())
  for (const card_type of ['food_hack','recipe'] as const) {
    it('can select, add and remove tags on a saved '+card_type+' and persist just the selections', async () => {
      const user = userEvent.setup()
      render(<CardStudioView {...settings} proposed selectedCard={{ ...base, card_type, dietary_tags:['Original'] }} existingAdminTags={['Seasonal','Vegetarian']} />)
      await user.click(screen.getByRole('button',{name:'Remove Original'}))
      const entry=screen.getByRole('textbox',{name:'Search or create a tag'})
      await user.type(entry,'seas')
      await user.click(screen.getByRole('button',{name:'Select Seasonal'}))
      await user.type(entry,'Fresh    Pick{Enter}')
      expect(screen.getByRole('button',{name:'Remove Fresh Pick'})).toBeVisible()
      await user.type(entry,'fresh PICK{Enter}')
      expect(screen.getByText('That tag is already selected.')).toBeVisible()
      expect(within(screen.getByRole('list',{name:'Selected tags'})).getAllByRole('button')).toHaveLength(2)
      await user.click(progress().getByRole('button',{name:/review.*save/i}))
      await user.click(screen.getByRole('button',{name:'Send to Review'}))
      expect(await screen.findByText('Sent to Review. Nothing has been published.')).toBeVisible()
      expect(getContentItems()[0]).toMatchObject({status:'in_review',studioCardId:'old-card'})
      expect(savedBody().dietary_tags).toEqual(['Seasonal','Fresh Pick'])
    })
  }
  it('creates a recipe from a saved item with no inferred or copied tags and offers previously typed tags for explicit reuse',async()=>{
    const user=userEvent.setup()
    const {unmount}=render(<CardStudioView {...settings} proposed selectedCard={base}/>)
    await user.type(screen.getByRole('textbox',{name:'Search or create a tag'}),'House Favorite{Enter}')
    unmount()
    const recipe:ConsumerCard={...base,id:'recipe-starter',title:'Unique Recipe Fixture',card_type:'recipe',dietary_tags:['Original']}
    render(<CardStudioView {...settings} proposed catalog={[recipe]}/>)
    await user.type(screen.getByRole('searchbox'),'Unique Recipe')
    await user.click(screen.getByRole('button',{name:'Use Unique Recipe Fixture as a template'}))
    expect(screen.queryByRole('list',{name:'Selected tags'})).toBeNull()
    await user.click(screen.getByRole('button',{name:'Browse saved tags'}))
    await user.click(screen.getByRole('button',{name:'Select House Favorite'}))
    expect(screen.getByRole('button',{name:'Remove House Favorite'})).toBeVisible()
  })
})

describe('template food card text limits', () => {
  it('keeps a full accessible long template title and location while clamping display text', async () => {
    const user = userEvent.setup()
    const title = 'Extra long grilled chicken grain bowl with fresh herbs and roasted vegetables'
    const location = 'A very long restaurant location name with multiple branches and delivery options'
    render(<CardStudioView {...settings} proposed catalog={[{...base,id:'long-template',title,chain_or_prep:location}]} />)
    await user.type(screen.getByRole('searchbox'), 'Extra long grilled')
    const result = screen.getByRole('button',{name:'Use '+title+' as a template'})
    expect(within(result).getByText(title)).toHaveClass('truncate')
    expect(within(result).getByText(title)).toHaveAttribute('title',title)
    const subtext = within(result).getByText(new RegExp(location))
    expect(subtext).toHaveClass('line-clamp-2')
    expect(subtext).toHaveAttribute('title',expect.stringContaining(location))
  })
  it('uses the existing square catalogue image in a neutral result card without recoloring arbitrary supplied art',async()=>{
    const user=userEvent.setup(); const known='/img/food-cards-v2/01-chicken-bowl-640.webp';const supplied='https://example.test/restaurant-photo.jpg';
    render(<CardStudioView {...settings} proposed catalog={[{...base,id:'known-matte',title:'Unique chicken matte',image_url:known},{...base,id:'uploaded-photo',title:'Unique supplied chicken',image_url:supplied}]}/>);
    await user.type(screen.getByRole('searchbox'),'Unique');
    const knownCard=screen.getByRole('button',{name:'Use Unique chicken matte as a template'});const suppliedCard=screen.getByRole('button',{name:'Use Unique supplied chicken as a template'});
    const knownImg=knownCard.querySelector('img')!;const suppliedImg=suppliedCard.querySelector('img')!;
    expect(knownImg).toHaveAttribute('src',known);expect(knownImg).toHaveClass('object-contain','mix-blend-multiply');expect(knownImg.parentElement).toHaveClass('aspect-square');
    expect(suppliedImg).toHaveAttribute('src',supplied);expect(suppliedImg).toHaveClass('object-contain');expect(suppliedImg).not.toHaveClass('mix-blend-multiply');
  });
  it('clamps the quick-template food titles and secondary text without changing their accessible names', () => {
    render(<CardStudioView {...settings} proposed />)
    const rail = screen.getByTestId('quick-templates-rail')
    const template = within(rail).getByRole('button',{name:/Double Carnitas Bowl.*Chipotle/})
    expect(within(template).getByText('Double Carnitas Bowl')).toHaveClass('truncate')
    expect(within(template).getByText('Double Carnitas Bowl')).toHaveAttribute('title','Double Carnitas Bowl')
    expect(template).toHaveAttribute('aria-label','Double Carnitas Bowl · Chipotle')
    expect(template).toHaveClass('rounded-full')
    expect(within(rail).getAllByRole('button')).toHaveLength(12)
    expect(within(template).queryByRole('img')).not.toBeInTheDocument()
  })
})
