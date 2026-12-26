import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PhotoChat, PhotoCanvas } from './PhotoRefinement'
import { API_BASE, type SessionAsset } from '../types'

const asset = { id:'sample-photo', item_name:'Garden bowl', filename:'sample.png', image_url:'/mockups/chipotle.png', metadata:{ aspect_ratio:'1:1', camera_angle:'overhead_90deg' } } as SessionAsset

describe('photo refinement conversation', () => {
  it('offers useful first-message suggestions that prepare a draft without sending unexpectedly', async () => {
    const user = userEvent.setup()
    const send = vi.fn(async (_value:string) => {})
    render(<PhotoChat asset={asset} history={[]} busy={false} canUndo={false} onSend={send} onUndo={vi.fn()} onSave={vi.fn()}/>)
    const log = screen.getByRole('log', {name:'Refinement history'})
    expect(within(log).getByText('Studio assistant')).toBeInTheDocument()
    await user.click(within(log).getByRole('button', {name:'Brighter'}))
    expect(screen.getByRole('textbox',{name:'Message to refine photo'})).toHaveValue('Brighter')
    expect(send).not.toHaveBeenCalled()
    await user.keyboard('{Enter}')
    expect(send).toHaveBeenCalledExactlyOnceWith('Brighter')
    await waitFor(()=>expect(screen.getByRole('textbox',{name:'Message to refine photo'})).toHaveValue(''))
  })

  it('keeps returned results and failures in readable conversation bubbles and allows retry and undo', async () => {
    const user = userEvent.setup()
    const send = vi.fn(async (_value:string) => {})
    const undo = vi.fn()
    render(<PhotoChat asset={asset} busy={false} canUndo={true} error="Service unavailable" history={[
      { id:'first', instruction:'Soften colors', status:'done', imageUrl:API_BASE+'/mockups/chipotle.png' },
      { id:'second', instruction:'More space', status:'failed', error:'Service unavailable' },
      { id:'other', instruction:'A stale reference', status:'done', imageUrl:'https://example.invalid/unknown.png' },
    ]} onSend={send} onUndo={undo} onSave={vi.fn()}/>)
    const log = screen.getByRole('log', {name:'Refinement history'})
    expect(within(log).getAllByText('You')).toHaveLength(3)
    expect(within(log).getAllByRole('img',{name:'Result of this refinement'})).toHaveLength(1)
    expect(within(log).getAllByText('Service unavailable')).toHaveLength(1)
    await user.click(within(log).getByRole('button',{name:'Try again'}))
    expect(screen.getByRole('textbox',{name:'Message to refine photo'})).toHaveValue('More space')
    expect(send).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button',{name:'Restore Previous'}))
    expect(undo).toHaveBeenCalledOnce()
  })

  it('preserves selected photo confirmation and cancellation controls', async () => {
    const user=userEvent.setup(), apply=vi.fn(), cancel=vi.fn(), back=vi.fn()
    render(<PhotoCanvas asset={asset} candidates={[asset]} busy={false} onSwitch={vi.fn()} onBack={back} onCancel={cancel} onApply={apply}/>)
    await user.click(screen.getByRole('button',{name:'Use Image'}))
    await user.click(screen.getByRole('button',{name:'Cancel Selection'}))
    await user.click(screen.getByRole('button',{name:'Back to Candidates'}))
    expect(apply).toHaveBeenCalledOnce()
    expect(cancel).toHaveBeenCalledOnce()
    expect(back).toHaveBeenCalledOnce()
  })
})
