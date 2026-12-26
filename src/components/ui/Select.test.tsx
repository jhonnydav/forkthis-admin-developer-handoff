import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { Select, Field } from './Field'

const options = <><option value="a">Alpha</option><option disabled value="b">Beta</option><option value="c">Charlie</option></>
describe('Admin custom select',()=>{
  it('uses the shared visible combobox not a native select, and commits the form field value',async()=>{
    const user=userEvent.setup(), onSubmit=vi.fn()
    function Example(){const [value,setValue]=useState('a');return <form onSubmit={event=>{event.preventDefault();onSubmit(new FormData(event.currentTarget).get('type'))}}><Field label="Type" hint="Pick one" required><Select name="type" value={value} onChange={event=>setValue(event.target.value)}>{options}</Select></Field><button type="submit">Save</button></form>}
    const {container}=render(<Example/>)
    const trigger=screen.getByRole('combobox',{name:'Type'})
    expect(trigger.tagName).toBe('BUTTON')
    expect(container.querySelector('select')).toBeNull()
    expect(trigger).toHaveAccessibleDescription('Pick one')
    expect(trigger).toHaveTextContent('Alpha')
    await user.click(trigger)
    const list=await screen.findByRole('listbox')
    expect(within(list).getByRole('option',{name:'Alpha'})).toHaveAttribute('aria-selected','true')
    expect(within(list).getByRole('option',{name:'Beta'})).toHaveAttribute('aria-disabled','true')
    await user.click(within(list).getByRole('option',{name:'Charlie'}))
    expect(trigger).toHaveTextContent('Charlie')
    expect(trigger).toHaveFocus()
    await user.click(screen.getByRole('button',{name:'Save'}))
    expect(onSubmit).toHaveBeenCalledWith('c')
  })
  it('supports arrow navigation, Escape, disabled and validation states',async()=>{
    const user=userEvent.setup()
    render(<><Field label="Valid"><Select defaultValue="a">{options}</Select></Field><Field label="Disabled"><Select disabled defaultValue="a">{options}</Select></Field><Field label="Invalid" error="Choose a value"><Select defaultValue="">{options}</Select></Field></>)
    expect(screen.getByRole('combobox',{name:'Disabled'})).toBeDisabled()
    expect(screen.getByRole('combobox',{name:'Invalid'})).toHaveAttribute('aria-invalid','true')
    const trigger=screen.getByRole('combobox',{name:'Valid'})
    trigger.focus()
    await user.keyboard('{ArrowDown}')
    expect(await screen.findByRole('listbox')).toBeVisible()
    await user.keyboard('{Escape}')
    expect(trigger).toHaveFocus()
    expect(trigger).toHaveAttribute('aria-expanded','false')
    await user.keyboard('{Enter}{ArrowDown}{Enter}')
    expect(trigger).toHaveTextContent('Charlie')
    trigger.focus(); await user.keyboard('{Enter}{Home}{Enter}'); expect(trigger).toHaveTextContent('Alpha')
    await user.keyboard('{Enter}{End}{Enter}'); expect(trigger).toHaveTextContent('Charlie')
    await user.keyboard('a{Enter}'); expect(trigger).toHaveTextContent('Alpha')
    await user.keyboard('{Enter}{Tab}'); expect(trigger).toHaveAttribute('aria-expanded','false')
  })
  it('required form validation targets the visible trigger, and resets an uncontrolled value', async()=>{
    const user=userEvent.setup(), submit=vi.fn()
    render(<form onSubmit={event=>{event.preventDefault();submit()}}><Field label="Required" required><Select name="required" defaultValue=""><option value="">Choose</option>{options}</Select></Field><button type="submit">Submit</button><button type="reset">Reset</button></form>)
    const trigger=screen.getByRole('combobox',{name:'Required'})
    await user.click(screen.getByRole('button',{name:'Submit'})); expect(submit).not.toHaveBeenCalled();expect(trigger).toHaveFocus();expect(trigger).toHaveAttribute('aria-invalid','true')
    await user.click(trigger);await user.click(screen.getByRole('option',{name:'Charlie'}));expect(trigger).not.toHaveAttribute('aria-invalid')
    await user.click(screen.getByRole('button',{name:'Submit'}));expect(submit).toHaveBeenCalledOnce()
    await user.click(screen.getByRole('button',{name:'Reset'}));expect(trigger).toHaveTextContent('Choose')
  })
})
