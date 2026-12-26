import { fireEvent, render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import userEvent from '@testing-library/user-event'
import { Support } from './Support'

function enter() {
  render(<Support />)
  fireEvent.click(screen.getByRole('button',{name:'Report an issue'}))
}
async function fill() {
  fireEvent.click(screen.getByRole('radio',{name:'Bug'}))
  fireEvent.change(screen.getByLabelText('Title *'),{target:{value:'Editor not saving'}})
  fireEvent.change(screen.getByLabelText('What happened? *'),{target:{value:'Save button did not save the draft.'}})
  await userEvent.click(screen.getByRole('combobox',{name:'Impact *'})); await userEvent.click(await screen.findByRole('option',{name:'I can still work'}))
  await userEvent.click(screen.getByRole('combobox',{name:'Page or feature *'})); await userEvent.click(await screen.findByRole('option',{name:'Recipe or Fast Hack editor'}))
}
describe('local Support workflow',()=>{
  it('preselects a topic and restores the draft on returning to Support',()=>{
    render(<Support />)
    fireEvent.click(screen.getByRole('button',{name:/System error A page/}))
    expect(screen.getByRole('radio',{name:'System error'})).toBeChecked()
    fireEvent.change(screen.getByLabelText('Title *'),{target:{value:'Import stalled'}})
    fireEvent.click(screen.getByRole('button',{name:'Back to Support'}))
    fireEvent.click(screen.getByRole('button',{name:'Resume report'}))
    expect(screen.getByLabelText('Title *')).toHaveValue('Import stalled')
  })
  it('shows all types and focuses the first missing field',()=>{
    enter()
    expect(screen.getAllByRole('radio')).toHaveLength(3)
    fireEvent.click(screen.getByRole('button',{name:'Send demo report'}))
    expect(screen.getAllByRole('alert')).toHaveLength(5)
    expect(screen.getByRole('radio',{name:'Bug'})).toHaveFocus()
  })
  it('locks duplicate submissions and confirms a demo receipt only',async()=>{
    enter(); await fill()
    fireEvent.click(screen.getByRole('button',{name:'Send demo report'}))
    expect(screen.getByRole('button',{name:'Sending…'})).toBeDisabled()
    await screen.findByRole('heading',{name:'Demo report received'})
    expect(screen.getByText(/^DEMO-/)).toBeInTheDocument()
    expect(screen.getByText('No Jira ticket was created and nothing was sent.')).toBeInTheDocument()
  })
  it('retains input after failure and permits retry',async()=>{
    enter(); await fill()
    fireEvent.click(screen.getByText('Preview controls'))
    fireEvent.click(screen.getByRole('checkbox',{name:'Simulate a failed submission'}))
    fireEvent.click(screen.getByRole('button',{name:'Send demo report'}))
    await screen.findByRole('button',{name:'Try again'})
    expect(screen.getByLabelText('Title *')).toHaveValue('Editor not saving')
    fireEvent.click(screen.getByRole('button',{name:'Try again'}))
    await screen.findByRole('heading',{name:'Demo report received'})
  })
})
