import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LocationSetup, RestaurantStyleConfirmation, emptyLocation, type LocationBrief } from './LocationSetup'
import { customRestaurants } from '../promptSystem/restaurantStore'
import { FastHackComparisonStep, orderDraft } from './FastHackOrderStep'

const brief:LocationBrief={...emptyLocation(),name:'North Fork Test Kitchen',dish:'Chicken bowl',foodType:'bowl',packaging:'Oval brown fibre bowl with a plain rim.',evidence:'Verified against the kitchen reference.'}
describe('Proposed creation review only',()=>{
  beforeEach(()=>localStorage.clear())
  afterEach(()=>localStorage.clear())
  it('blocks an incomplete brief and does not invent a packaging description',async()=>{
    const user=userEvent.setup(),use=vi.fn()
    const {rerender}=render(<LocationSetup draft={{...brief,packaging:''}} onChange={()=>{}} onUse={use} onCancel={()=>{}} options={[]} />)
    await user.click(screen.getByRole('button',{name:'Use Brief in This Draft'}))
    expect(use).not.toHaveBeenCalled();expect(screen.getByRole('alert')).toHaveTextContent('shape and material')
    rerender(<LocationSetup draft={brief} onChange={()=>{}} onUse={use} onCancel={()=>{}} options={[brief.name.toUpperCase()]} />)
    await user.click(screen.getByRole('button',{name:'Use Brief in This Draft'})); expect(screen.getByRole('alert')).toHaveTextContent('already exists')
    rerender(<LocationSetup draft={brief} onChange={()=>{}} onUse={use} onCancel={()=>{}} options={[]} />)
    await user.click(screen.getByRole('button',{name:'Use Brief in This Draft'}));expect(use).toHaveBeenCalledOnce()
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
  it('keeps verified zero separate from unsupported usual sodium/fiber/sugar',()=>{
    render(<FastHackComparisonStep fullComparison draft={{...orderDraft(),usualName:'Regular',usualCalories:'0',usualProtein:'0'}} totals={{calories:120,protein_g:0,carbs_g:12,fat_g:3,fiber_g:2}} macroReady onOrder={()=>{}}/>)
    const grid=within(screen.getByRole('table'));expect(grid.getByRole('row',{name:/Fiber/})).toHaveTextContent('2gNot available')
    expect(grid.getByRole('row',{name:/Protein/})).toHaveTextContent('0g0g')
    expect(grid.getByRole('row',{name:/Sodium/})).toHaveTextContent('Not availableNot available')
  })
})
