import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LocationSetup, emptyLocation, type LocationBrief } from './LocationSetup'
import { restaurantSetups } from '../promptSystem/restaurantSetups'

function Fixture({initial=emptyLocation(),onUse=vi.fn(),modal=false}:{initial?:LocationBrief;onUse?:(v:LocationBrief)=>void;modal?:boolean}){
  const [draft,setDraft]=useState(initial)
  return <LocationSetup modal={modal} draft={draft} onChange={setDraft} onUse={onUse} onUseExisting={()=>{}} onCancel={()=>{}} options={[]} />
}
describe('Restaurant conversation controls',()=>{
  it('keeps desktop preview visible, updates its selected form, and leaves choices in stable order',async()=>{
    const user=userEvent.setup()
    vi.stubGlobal('matchMedia',vi.fn().mockReturnValue({matches:true,addEventListener:vi.fn(),removeEventListener:vi.fn()}))
    try {
      render(<Fixture initial={{...emptyLocation(),name:'North Fork Test',dish:'Chicken bowl'}}/>)
      const group=screen.getByRole('group',{name:'Suggested food types'})
      const order=within(group).getAllByRole('button').map(button=>button.textContent)
      const profile=screen.getByRole('complementary',{name:'Restaurant profile preview'})
      expect(within(profile).getByText(/Bowl · Overhead/)).toBeVisible()
      expect(screen.queryByRole('button',{name:'Show profile'})).not.toBeInTheDocument()
      const wrap=within(group).getByRole('button',{name:'Wrap'})
      await user.click(wrap)
      expect(wrap).toHaveAttribute('aria-pressed','true')
      expect(wrap).toHaveClass('bg-accent-button','text-on-accent-button')
      expect(within(group).getByRole('button',{name:'Bowl'})).toHaveAttribute('aria-pressed','false')
      expect(within(group).getAllByRole('button').map(button=>button.textContent)).toEqual(order)
      expect(within(profile).getByText(/Wrap · Low three-quarter/)).toBeVisible()
      expect(within(profile).getByText('Suggested packaging · not yet accepted')).toBeVisible()
      expect(within(profile).getByText(/Plain unmarked greaseproof wrap/)).toBeVisible()
      await user.click(within(profile).getByRole('button',{name:'Edit food type'}))
      expect(within(profile).getByText(/Wrap · Low three-quarter/)).toBeVisible()
    } finally {vi.unstubAllGlobals()}
  })

  beforeEach(()=>localStorage.clear())
  afterEach(()=>localStorage.clear())
  it('moves focus from the keyboard reply to required food type choices, then back to the composer and finally Save',async()=>{
    const user=userEvent.setup(),use=vi.fn()
    render(<Fixture onUse={use} initial={{...emptyLocation(),name:'North Fork Test'}}/>)
    const input=screen.getByLabelText('Restaurant reply')
    await user.type(input,'A special dish{Enter}')
    const group=screen.getByRole('group',{name:'Suggested food types'})
    const bowl=within(group).getByRole('button',{name:'Bowl'})
    await waitFor(()=>expect(bowl).toHaveFocus())
    await user.keyboard('{Enter}')
    expect(bowl).toHaveAttribute('aria-pressed','true')
    await waitFor(()=>expect(input).toHaveFocus())
    await user.type(input,'Plain kraft bowl{Enter}')
    await user.type(input,'Verified against supplied photo{Enter}')
    const save=screen.getByRole('button',{name:'Save Restaurant & Use'})
    await waitFor(()=>expect(save).toHaveFocus())
    expect(restaurantSetups()).toHaveLength(0)
    await user.keyboard('{Enter}')
    expect(use).toHaveBeenCalledOnce()
  })
  it('links the mobile profile disclosure with its panel and directs a missing food type edit to the earlier dish question',async()=>{
    const user=userEvent.setup()
    render(<Fixture initial={{...emptyLocation(),name:'North Fork Test'}}/>)
    const open=screen.getByRole('button',{name:'Show profile'})
    const id=open.getAttribute('aria-controls')
    expect(id).toBeTruthy()
    expect(document.getElementById(id!)).toBeInTheDocument()
    await user.click(open)
    expect(open).toHaveAttribute('aria-expanded','true')
    await user.click(screen.getByRole('button',{name:'Edit food type'}))
    expect(screen.getByText('Editing reference dish')).toBeVisible()
    await waitFor(()=>expect(screen.getByLabelText('Restaurant reply')).toHaveFocus())
  })
})

it('keeps the profile collapsed by default, uses the shared composer, and supports clickable replies and corrections',async()=>{
  const user=userEvent.setup()
  render(<Fixture initial={{...emptyLocation(),name:'North Fork Test'}}/>)
  const input=screen.getByLabelText('Restaurant reply')
  const composer=input.closest('.ui-composer-surface')
  expect(composer).toBeInTheDocument()
  const disclosure=screen.getByRole('button',{name:'Show profile'})
  expect(disclosure).toHaveAttribute('aria-expanded','false')
  expect(screen.queryByRole('button',{name:'Edit reference dish'})).not.toBeInTheDocument()
  await user.type(input,'unsent dish')
  await user.click(disclosure)
  expect(input).toHaveValue('unsent dish')
  await user.click(screen.getByRole('button',{name:'Hide profile'}))
  expect(input).toHaveValue('unsent dish')
  await user.clear(input)
  await user.click(screen.getByRole('button',{name:'Choose chicken bowl'}))
  await user.click(screen.getByRole('button',{name:'Edit answer: reference dish'}))
  expect(input).toHaveValue('Chicken bowl')
  await user.clear(input)
  await user.type(input,'Chicken wrap{Enter}')
  expect(screen.getByRole('button',{name:'Edit answer: reference dish'})).toHaveTextContent('Chicken wrap')
  await user.click(screen.getByRole('button',{name:'Use neutral suggestion'}))
  expect(screen.getByRole('button',{name:'Save Restaurant & Use'})).toBeEnabled()
})

describe('Research-first local restaurant prototype',()=>{
  beforeEach(()=>localStorage.clear())
  afterEach(()=>localStorage.clear())
  it('prepares editable simulated findings, requires a packaging choice and approves a reusable local profile',async()=>{
    const user=userEvent.setup(),use=vi.fn()
    vi.stubGlobal('matchMedia',vi.fn().mockReturnValue({matches:true,addEventListener:vi.fn(),removeEventListener:vi.fn()}))
    try {
      render(<Fixture onUse={use}/>)
      await user.click(screen.getByRole('button',{name:'Try Juniper & Grain example'}))
      expect(screen.getByRole('button',{name:'Research restaurant'})).toBeEnabled()
      await user.click(screen.getByRole('button',{name:'Research restaurant'}))
      expect(screen.queryByRole('button',{name:'Approve profile & continue to photo'})).not.toBeInTheDocument()
      expect(screen.getByLabelText('Research progress')).toBeVisible()
      await screen.findByText('Example findings ready',{}, {timeout:3000})
      expect(screen.getByRole('heading',{name:'Food presentation'})).toBeVisible()
      expect(screen.getByText('Food type and camera')).toBeVisible()
      expect(screen.getByText('No live source verification')).toBeVisible()
      expect(restaurantSetups()).toHaveLength(0)
      const choices=screen.getByRole('group',{name:'Packaging direction'})
      const kraft=within(choices).getByRole('button',{name:/Kraft fibre bowl/})
      const white=within(choices).getByRole('button',{name:/White fibre bowl/})
      await user.click(kraft)
      expect(kraft).toHaveAttribute('aria-pressed','true')
      expect(white).toHaveAttribute('aria-pressed','false')
      const profile=screen.getByRole('complementary',{name:'Restaurant profile preview'})
      expect(within(profile).getByText(/Shallow unmarked kraft fibre bowl/)).toBeVisible()
      expect(within(profile).queryByRole('button',{name:'Edit food type'})).not.toBeInTheDocument()
      expect(screen.getByRole('heading',{name:'Review the restaurant profile'})).toBeVisible()
      expect(screen.getByRole('img',{name:/Illustrative lemon herb chicken bowl in kraft/})).toHaveAttribute('src','/img/create/restaurant-preview-kraft.webp')
      expect(screen.getByRole('button',{name:'Refine details'})).toBeVisible()

      await user.click(white)
      expect(white).toHaveAttribute('aria-pressed','true')
      expect(kraft).toHaveAttribute('aria-pressed','false')
      expect(screen.getByRole('img',{name:/Illustrative lemon herb chicken bowl in white/})).toHaveAttribute('src','/img/create/restaurant-preview-white.webp')
      await user.clear(screen.getByLabelText('Presentation guidance'))
      expect(screen.queryByRole('button',{name:'Approve profile & continue to photo'})).not.toBeInTheDocument()
      await user.type(screen.getByLabelText('Presentation guidance'),'Natural, visible food presentation.')
      await user.click(screen.getByRole('button',{name:'Approve profile & continue to photo'}))
      expect(use).toHaveBeenCalledOnce()
      const saved=restaurantSetups()[0]
      expect(saved).toMatchObject({name:'Juniper & Grain Kitchen',foodType:'bowl',researchMode:'demo',packaging:expect.stringContaining('white fibre bowl'),evidence:expect.stringContaining('No live restaurant research'),researchPrompt:expect.stringContaining('Natural, visible food presentation.')})
    } finally {vi.unstubAllGlobals()}
  })
  it('starts over without persisting or discarding the previous manual draft',async()=>{
    const user=userEvent.setup()
    render(<Fixture initial={{...emptyLocation(),name:'North Fork Test',dish:'Chicken wrap',foodType:'wrap',packaging:'My existing manual packaging'}}/>)
    await user.click(screen.getByRole('button',{name:'Research restaurant'}))
    await user.click(screen.getByRole('button',{name:'Switch to manual setup'}))
    expect(screen.getByRole('button',{name:'Edit answer: packaging'})).toHaveTextContent('My existing manual packaging')
    expect(screen.getByLabelText('Restaurant reply')).toBeVisible()
    expect(restaurantSetups()).toHaveLength(0)
  })
})

it('accepts a loose brief and only asks for missing facts, withholding save until review-ready', async()=>{
  const user=userEvent.setup()
  render(<Fixture/>)
  expect(screen.getByText('Tell us about the restaurant')).toBeVisible()
  expect(screen.queryByRole('button',{name:/Save|Approve/})).not.toBeInTheDocument()
  await user.type(screen.getByLabelText('Restaurant brief'),'Restaurant: Test Kitchen\nLocation: Toronto\nDish: Chicken bowl\nPackaging: Kraft bowl')
  await user.click(screen.getByRole('button',{name:'Continue'}))
  expect(screen.getByLabelText('Restaurant name')).toHaveValue('Test Kitchen')
  expect(screen.getByLabelText('Branch or area')).toHaveValue('Toronto')
  await user.click(screen.getByRole('button',{name:'Research restaurant'}))
  expect(screen.queryByRole('button',{name:/Save|Approve/})).not.toBeInTheDocument()
  await screen.findByText('Example findings ready',{}, {timeout:3000})
  expect(screen.getByRole('button',{name:'Approve profile & continue to photo'})).toBeEnabled()
  expect(screen.getByText('No matching example preview available')).toBeVisible()
})


it('starts the real modal with an attachment-first brief even when launched from a typed restaurant search',async()=>{
 const user=userEvent.setup();render(<Fixture modal initial={{...emptyLocation(),name:'North Fork',dish:'Chicken bowl'}}/>);
 expect(screen.getByText('Tell us about the restaurant')).toBeVisible();
 expect(screen.getByLabelText('Restaurant brief')).toHaveValue('Restaurant: North Fork\nDish: Chicken bowl');
 expect(screen.getByRole('button',{name:'Add photos'})).toBeEnabled();
 expect(screen.queryByRole('button',{name:/Save|Approve/})).not.toBeInTheDocument();
 await user.click(screen.getByRole('button',{name:'Continue'}));
 expect(screen.getByLabelText('Restaurant name')).toHaveValue('North Fork');
 expect(screen.getByRole('button',{name:'Research restaurant'})).toBeEnabled();
 await user.click(screen.getByRole('button',{name:'Manual setup'}));
 expect(screen.getByRole('button',{name:'Edit answer: reference dish'})).toHaveTextContent('Chicken bowl');
 expect(screen.getByLabelText('Restaurant reply')).toBeVisible();
})

it('starts with one focused welcome composer, adds a URL locally and reveals the profile after submission',async()=>{
 const user=userEvent.setup()
 render(<Fixture/>)
 expect(screen.getByRole('heading',{name:'Tell us about the restaurant'})).toBeVisible()
 expect(screen.queryByRole('complementary',{name:'Restaurant profile preview'})).not.toBeInTheDocument()
 expect(screen.queryByRole('button',{name:'Cancel'})).not.toBeInTheDocument()
 await user.click(screen.getByRole('button',{name:'Add link'}))
 await user.type(screen.getByRole('textbox',{name:'Website or menu URL'}),'https://example.com/menu')
 await user.click(screen.getByRole('button',{name:'Add'}))
 expect(screen.getByLabelText('Restaurant brief')).toHaveValue('Website: https://example.com/menu')
 await user.click(screen.getByRole('button',{name:'Continue'}))
 expect(screen.getByRole('complementary',{name:'Restaurant profile preview'})).toBeVisible()
 expect(screen.getByLabelText('Restaurant name')).toBeVisible()
 expect(screen.queryByRole('button',{name:/Save|Approve/})).not.toBeInTheDocument()
 expect(screen.getByRole('button',{name:'Edit answer: restaurant brief'})).toBeVisible()
})
