import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Button, Checkbox, Dialog, Field, Input, ModalSurface, Notice, Progress, Segmented, Switch, Tabs } from './index'
afterEach(cleanup)

describe('shared component states', () => {
  it('blocks a busy action and exposes a useful busy label', async () => {
    const onClick = vi.fn()
    render(<Button loading loadingLabel="Saving recipe…" onClick={onClick}>Save recipe</Button>)
    const button = screen.getByRole('button', { name: 'Saving recipe…' })
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(button).toBeDisabled()
    await userEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })
  it('links required and invalid fields without duplicating alert announcements', () => {
    render(<Field label="Dish title" htmlFor="dish-title" required error="Enter a dish title."><Input aria-describedby="external" /></Field>)
    const input = screen.getByRole('textbox', { name: 'Dish title' })
    expect(input).toBeRequired()
    expect(input).toHaveAttribute('id', 'dish-title')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAttribute('aria-describedby', 'external dish-title-msg')
    expect(input).toHaveAccessibleDescription('Enter a dish title.')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
  it('retains read-only values while disabled fields remain inert', async () => {
    render(<><Input aria-label="Read-only" readOnly value="Locked" /><Input aria-label="Disabled" disabled defaultValue="Unavailable" /></>)
    await userEvent.type(screen.getByLabelText('Read-only'), 'extra')
    expect(screen.getByLabelText('Read-only')).toHaveValue('Locked')
    expect(screen.getByLabelText('Disabled')).toBeDisabled()
  })
  it('keeps an explicit field label connected when its child had a different id', () => {
    render(<Field label="Recipe title" htmlFor="recipe-title"><Input id="old-title" /></Field>)
    expect(screen.getByRole('textbox', { name: 'Recipe title' })).toHaveAttribute('id', 'recipe-title')
  })
  it('renders partial selection and lets the native checkbox select the full group', async () => {
    function Example() {
      const [value, setValue] = useState<boolean | 'mixed'>('mixed')
      return <Checkbox aria-label="Select visible recipes" checked={value === true} indeterminate={value === 'mixed'} onChange={event => setValue(event.target.checked)} />
    }
    render(<Example />)
    const checkbox = screen.getByRole('checkbox', { name: 'Select visible recipes' })
    expect(checkbox).toBePartiallyChecked()
    await userEvent.click(checkbox)
    expect(checkbox).toBeChecked()
    expect(checkbox).not.toBePartiallyChecked()
  })
  it('uses roving tab focus, arrow keys and Home/End while skipping disabled tabs', async () => {
    function Example() {
      const [value, setValue] = useState('a')
      return <Tabs label="Sections" value={value} onChange={setValue} items={[{ value: 'a', label: 'Recipes' }, { value: 'b', label: 'Unavailable', disabled: true }, { value: 'c', label: 'Hacks' }]} />
    }
    render(<Example />)
    const user = userEvent.setup()
    await user.tab()
    expect(screen.getByRole('tab', { name: 'Recipes' })).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: 'Hacks' })).toHaveFocus()
    expect(screen.getByRole('tab', { name: 'Hacks' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: 'Recipes' })).toHaveAttribute('tabindex', '-1')
    await user.keyboard('{Home}')
    expect(screen.getByRole('tab', { name: 'Recipes' })).toHaveFocus()
    await user.keyboard('{End}')
    expect(screen.getByRole('tab', { name: 'Hacks' })).toHaveFocus()
  })
  it('supports keyboard radio choices and native switch changes', async () => {
    function Example() {
      const [value, setValue] = useState('a')
      const [checked, setChecked] = useState(false)
      return <><Segmented label="Mode" value={value} onChange={setValue} options={[{ value: 'a', label: 'List' }, { value: 'b', label: 'Grid' }]} /><Switch label="Notifications" checked={checked} onChange={setChecked} /></>
    }
    const user = userEvent.setup()
    render(<Example />)
    await user.tab()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('radio', { name: 'Grid' })).toHaveAttribute('aria-checked', 'true')
    await user.click(screen.getByRole('switch', { name: 'Notifications' }))
    expect(screen.getByRole('switch', { name: 'Notifications' })).toBeChecked()
  })
  it('gives feedback semantic roles and clamps progress to its real bounds', () => {
    render(<><Notice tone="error">Try generating again.</Notice><Notice tone="success">Image saved.</Notice><Progress label="Import progress" value={200} max={100} /></>)
    expect(screen.getByRole('alert')).toHaveTextContent('Try generating again.')
    expect(screen.getByRole('status')).toHaveTextContent('Image saved.')
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100')
    expect(screen.getByRole('progressbar')).toHaveTextContent('100 / 100')
  })
  it('traps a modal sheet focus and restores its trigger on close', async () => {
    function Example() {
      const [open, setOpen] = useState(false)
      return <><Button onClick={() => setOpen(true)}>Open sheet</Button>{open && <ModalSurface aria-label="Image sheet"><div style={{ display: 'none' }}><Input aria-label="Hidden panel field" /></div><Input autoFocus aria-label="Description" /><Button onClick={() => setOpen(false)}>Close sheet</Button></ModalSurface>}<Button>Outside action</Button></>
    }
    const user = userEvent.setup()
    render(<Example />)
    const trigger = screen.getByRole('button', { name: 'Open sheet' })
    await user.click(trigger)
    expect(screen.getByLabelText('Description')).toHaveFocus()
    await user.tab({ shift: true })
    expect(screen.getByRole('button', { name: 'Close sheet' })).toHaveFocus()
    await user.tab()
    expect(screen.getByLabelText('Description')).toHaveFocus()
    screen.getByRole('button', { name: 'Outside action' }).focus()
    expect(screen.getByLabelText('Description')).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Close sheet' }))
    expect(trigger).toHaveFocus()
  })
  it('uses the native dialog cancel event and restores focus', async () => {
    function Example() {
      const [open, setOpen] = useState(false)
      return <><Button onClick={() => setOpen(true)}>Open dialog</Button>{open && <Dialog aria-label="Confirmation" onDismiss={() => setOpen(false)}><Button>Keep changes</Button></Dialog>}</>
    }
    render(<Example />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Open dialog' }))
    fireEvent(screen.getByRole('dialog', { name: 'Confirmation' }), new Event('cancel', { cancelable: true }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open dialog' })).toHaveFocus()
  })
})
