import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LocationSetup, emptyLocation, type LocationBrief } from './LocationSetup'
import { restaurantSetups } from '../promptSystem/restaurantSetups'

function Fixture({initial=emptyLocation(),onUse=vi.fn()}:{initial?:LocationBrief;onUse?:(v:LocationBrief)=>void}){
  const [draft,setDraft]=useState(initial)
  return <LocationSetup draft={draft} onChange={setDraft} onUse={onUse} onUseExisting={()=>{}} onCancel={()=>{}} options={[]} />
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
