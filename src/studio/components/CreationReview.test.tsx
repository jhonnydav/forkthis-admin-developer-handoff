import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LocationSetup, RestaurantStyleConfirmation, emptyLocation, type LocationBrief } from './LocationSetup'
import { restaurantSetups, getRestaurantSetup } from '../promptSystem/restaurantSetups'
import { customRestaurants, findPackaging } from '../promptSystem/restaurantStore'
import { FastHackComparisonStep, orderDraft } from './FastHackOrderStep'

const brief:LocationBrief={...emptyLocation(),name:'North Fork Test Kitchen',dish:'Chicken bowl',foodType:'bowl',packaging:'Oval brown fibre bowl with a plain rim.',evidence:'Verified against the kitchen reference.'}
describe('Proposed creation review only',()=>{
  beforeEach(()=>localStorage.clear())
  afterEach(()=>localStorage.clear())
  function Chat({initial=emptyLocation(),onUse=vi.fn(),onUseExisting=vi.fn(),onCancel=vi.fn(),options=[]}:{initial?:LocationBrief;onUse?: (brief:LocationBrief)=>void;onUseExisting?:(name:string,brief?:LocationBrief)=>void;onCancel?:()=>void; options?:string[]}){const [draft,setDraft]=useState(initial);return <LocationSetup draft={draft} onChange={setDraft} onUse={onUse} onUseExisting={onUseExisting} onCancel={onCancel} options={options}/>}
  it('captures conversational answers and interactive choices and saves without approving a reusable style',async()=>{
    const user=userEvent.setup(),use=vi.fn();render(<Chat onUse={use}/>)
    expect(screen.queryByText(/Question 1 of 6|Prompt 1/)).toBeNull()
    await user.click(screen.getByRole('button',{name:'Manual setup'}))
    async function reply(value:string){await user.type(screen.getByLabelText('Restaurant reply'),value);await user.click(screen.getByRole('button',{name:'Send reply'}))}
    await reply(brief.name);await user.click(screen.getByRole('button',{name:'Add branch (optional)'}));await reply('Downtown');await reply('Chicken bowl');await reply('Oval brown fibre bowl');await reply('Kitchen reference')
    const profile=screen.getByRole('complementary',{name:'Restaurant profile preview'})
    expect(within(profile).getByText('Ready for dish photo')).toBeInTheDocument()
    expect(within(profile).getByText('North Fork Test Kitchen')).toBeInTheDocument()
    expect(restaurantSetups()).toHaveLength(0)
    await user.click(screen.getByRole('button',{name:'Save Restaurant & Use'}))
    expect(use).toHaveBeenCalledOnce();expect(restaurantSetups()).toHaveLength(1)
    expect(getRestaurantSetup(brief.name)).toMatchObject({name:brief.name,branch:'Downtown',dish:'Chicken bowl',foodType:'bowl',evidence:'Kitchen reference',recordId:expect.any(String),researchPrompt:expect.stringContaining('EDITOR INPUT')})
    expect(findPackaging(brief.name,brief.dish)).toBeUndefined();expect(customRestaurants()).toHaveLength(0)
  })
  it('allows structured food answers and an unverified neutral starter',async()=>{
    const user=userEvent.setup();render(<Chat/>)
    await user.click(screen.getByRole('button',{name:'Manual setup'}))
    await user.type(screen.getByLabelText('Restaurant reply'),brief.name);await user.click(screen.getByRole('button',{name:'Send reply'}));await user.type(screen.getByLabelText('Restaurant reply'),brief.dish);await user.click(screen.getByRole('button',{name:'Send reply'}))
    expect(screen.getByText('Neutral studio suggestion')).toBeInTheDocument()
    await user.click(screen.getByRole('button',{name:'Use neutral suggestion'}));await user.click(screen.getByRole('button',{name:'Save Restaurant & Use'}))
    expect(getRestaurantSetup(brief.name)?.evidence).toContain('No live restaurant research');expect(customRestaurants()).toHaveLength(0)
  })
  it('blocks duplicate normalized names, offers existing selection and never saves on cancel',async()=>{
    const user=userEvent.setup(),existing=vi.fn(),cancel=vi.fn()
    render(<Chat initial={{...emptyLocation(),name:'North Fork Test Kitchen'}} options={['NORTH FORK TEST KITCHEN']} onUseExisting={existing} onCancel={cancel}/>)
    expect(screen.getByText('Already in the restaurant list')).toBeInTheDocument()
    await user.click(screen.getByRole('button',{name:/Use existing/i}));expect(existing).toHaveBeenCalledWith('NORTH FORK TEST KITCHEN',undefined)
    await user.click(screen.getByRole('button',{name:'Cancel'}));expect(cancel).toHaveBeenCalledOnce();expect(restaurantSetups()).toHaveLength(0)
  })
  it('withholds saving until the profile is complete and preserves the same record on reload',async()=>{
    const user=userEvent.setup(),use=vi.fn();const {unmount}=render(<Chat initial={{...emptyLocation(),name:'North Fork'}} onUse={use}/>);
    expect(screen.queryByRole('button',{name:/Save|Approve/})).not.toBeInTheDocument();expect(restaurantSetups()).toHaveLength(0);
    await user.type(screen.getByLabelText('Restaurant reply'),'Chicken bowl{Enter}');
    await user.click(screen.getByRole('button',{name:'Use neutral suggestion'}));await user.click(screen.getByRole('button',{name:'Save Restaurant & Use'}));
    expect(use).toHaveBeenCalledOnce();const record=getRestaurantSetup('north-fork')!;expect(record.recordId).toBeTruthy();expect(record.dish).toBe('Chicken bowl');
    unmount();render(<Chat initial={{...emptyLocation(),name:'North-Fork'}}/>);expect(screen.getByRole('button',{name:/Use existing/})).toBeInTheDocument();expect(getRestaurantSetup('North Fork')?.recordId).toBe(record.recordId);expect(restaurantSetups()).toHaveLength(1)
  })
  it('retains the input when existing storage is malformed',async()=>{
    localStorage.setItem('forkthis-restaurant-setups-v1','not-json');const user=userEvent.setup();render(<Chat initial={{...brief,name:'North Fork'}}/>);
    await user.click(screen.getByRole('button',{name:'Save Restaurant & Use'}));expect(screen.getByRole('alert')).toBeInTheDocument();expect(within(screen.getByRole('complementary',{name:'Restaurant profile preview'})).getByText('North Fork')).toBeInTheDocument();expect(localStorage.getItem('forkthis-restaurant-setups-v1')).toBe('not-json')
  })
  it('edits the profile without resetting unrelated fields and invalidates stale packaging on dish changes',async()=>{
    const user=userEvent.setup();render(<Chat initial={brief}/>)
    await user.click(screen.getByRole('button',{name:'Edit answer: reference dish'}));await user.clear(screen.getByLabelText('Restaurant reply'));await user.type(screen.getByLabelText('Restaurant reply'),'Chicken wrap');await user.click(screen.getByRole('button',{name:'Send reply'}))
    const profile=screen.getByRole('complementary',{name:'Restaurant profile preview'})
    await user.click(screen.getByRole('button',{name:'Show profile'}))
    expect(within(profile).getByText('Chicken wrap')).toBeInTheDocument()
    expect(within(profile).queryByText(brief.packaging)).not.toBeInTheDocument()
    expect(screen.queryByRole('button',{name:'Save Restaurant & Use'})).not.toBeInTheDocument()
    expect(restaurantSetups()).toHaveLength(0)
  })
  it('updates suggested food types while leaving the restaurant identity intact',async()=>{
    const user=userEvent.setup();render(<Chat initial={{...emptyLocation(),name:brief.name,dish:'Chicken bowl'}}/>)
    await user.click(screen.getByRole('button',{name:'Wrap'}))
    const profile=screen.getByRole('complementary',{name:'Restaurant profile preview'})
    await user.click(screen.getByRole('button',{name:'Show profile'}))
    expect(within(profile).getByText(/Wrap ·/)).toBeInTheDocument()
    expect(within(profile).getByText(brief.name)).toBeInTheDocument()
  })
  it('does not save the reusable style until reference and approval are selected; stores a dish-variable local v1',async()=>{
    const user=userEvent.setup(),saved=vi.fn()
    render(<RestaurantStyleConfirmation brief={brief} photo="/photos/sample.webp" photoSrc="/review-studio-api/photos/sample.webp" onSaved={saved}/>)
    const save=screen.getByRole('button',{name:'Save Restaurant Style Locally'})
    expect(save).toBeDisabled();await user.click(screen.getByRole('button',{name:'Current dish photo'}));expect(save).toBeDisabled()
    await user.click(screen.getByRole('checkbox'));await user.click(save);expect(saved).toHaveBeenCalledWith(brief.name)
    expect(customRestaurants()[0]).toMatchObject({name:brief.name,status:'active',reviewStyle:{version:1,approvedReference:'/photos/sample.webp',style:expect.stringContaining('{verified_visible_ingredients}')}})
    await user.click(save);expect(screen.getByRole('alert')).toHaveTextContent('already exists');expect(customRestaurants()).toHaveLength(1)
  })
  it('does not silently apply a branch-approved style to unknown locations',async()=>{
    const user=userEvent.setup();render(<RestaurantStyleConfirmation brief={{...brief,branch:'Downtown'}} photo="/photos/sample.webp" photoSrc="/review-studio-api/photos/sample.webp" onSaved={()=>{}}/>);
    await user.click(screen.getByRole('button',{name:'Current dish photo'}));await user.click(screen.getByRole('checkbox'));await user.click(screen.getByRole('button',{name:'Save Restaurant Style Locally'}));
    expect(findPackaging(brief.name,brief.dish)).toBeUndefined();expect(findPackaging(brief.name,brief.dish,'Uptown')).toBeUndefined();expect(findPackaging(brief.name,brief.dish,'Downtown')?.packaging).toBe(brief.packaging)
  })
  it('keeps verified zero separate from unsupported usual sodium/fiber/sugar',()=>{
    render(<FastHackComparisonStep fullComparison draft={{...orderDraft(),usualName:'Regular',usualCalories:'0',usualProtein:'0'}} totals={{calories:120,protein_g:0,carbs_g:12,fat_g:3,fiber_g:2}} macroReady onOrder={()=>{}}/>)
    const grid=within(screen.getByRole('table'));expect(grid.getByRole('row',{name:/Fiber/})).toHaveTextContent('Not available2g—Not comparable');expect(grid.queryByLabelText('Fiber (g)')).not.toBeInTheDocument()
    expect(grid.getByRole('row',{name:/Protein/})).toHaveTextContent('0g0g');expect(grid.getByLabelText('Usual order protein (g)')).toHaveValue(0)
    expect(grid.queryByRole('row',{name:/Sodium/})).not.toBeInTheDocument()
  })
})
