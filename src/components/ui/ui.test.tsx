import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Badge, Button, Chip, Field, Input, Panel, Segmented, Select, StatusBadge, Tabs, buttonClass } from '@/components/ui'

describe('Button', () => {
  it('primary is navy, with white text and a navy focus ring', () => {
    render(<Button>Save</Button>)
    const b = screen.getByRole('button', { name: 'Save' })
    expect(b.className).toContain('bg-primary')
    expect(b.className).toContain('hover:bg-primary-hover')
    expect(b.className).toContain('text-on-primary')
    expect(b).toHaveAttribute('data-ui', 'action')
    expect(b.className).not.toContain('focus-visible:ring')
    expect(b).toHaveAttribute('type', 'button')
  })
  it('no variant uses orange, and none paints the blue selection fill', () => {
    for (const variant of ['primary', 'secondary', 'ghost', 'danger'] as const) {
      expect(buttonClass({ variant })).not.toMatch(/orange/)
      expect(buttonClass({ variant })).not.toMatch(/bg-selected/)
    }
  })
  it('secondary acts in navy', () => {
    expect(buttonClass({ variant: 'secondary' })).toContain('text-primary')
  })
  it('passes through disabled and onClick', async () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick} disabled>Go</Button>)
    await userEvent.click(screen.getByRole('button', { name: 'Go' }))
    expect(onClick).not.toHaveBeenCalled()
  })
})

describe('Chip', () => {
  it('selected is the blue fill with white text and a check, exposed as aria-pressed', () => {
    const { container } = render(<Chip selected onClick={() => {}}>Live</Chip>)
    const c = screen.getByRole('button', { name: 'Live' })
    expect(c).toHaveAttribute('aria-pressed', 'true')
    expect(c.className).toContain('bg-selected')
    expect(c.className).toContain('text-on-selected')
    expect(c.className).not.toMatch(/orange|bg-primary/)
    const check = container.querySelector('[data-selected-check]')
    expect(check).not.toBeNull()
    expect(check).toHaveAttribute('aria-hidden', 'true')
  })
  it('unselected carries no check and no blue fill', () => {
    const { container } = render(<Chip onClick={() => {}}>Draft</Chip>)
    expect(container.querySelector('[data-selected-check]')).toBeNull()
    expect(screen.getByRole('button', { name: 'Draft' }).className).not.toMatch(/bg-selected/)
  })
  it('renders a count', () => {
    render(<Chip count={4} onClick={() => {}}>Needs attention</Chip>)
    expect(screen.getByRole('button', { name: /Needs attention\s*4/ })).toBeInTheDocument()
  })
  it('is static without onClick', () => {
    render(<Chip>4:3</Chip>)
    expect(screen.queryByRole('button')).toBeNull()
  })
})

describe('Tabs', () => {
  it('marks the current tab and changes on click', async () => {
    const onChange = vi.fn()
    render(
      <Tabs label="Kind" value="a" onChange={onChange} items={[{ value: 'a', label: 'Recipes' }, { value: 'b', label: 'Hacks' }]} />,
    )
    const current = screen.getByRole('tab', { name: 'Recipes' })
    expect(current).toHaveAttribute('aria-selected', 'true')
    expect(current.className).toContain('bg-selected')
    expect(current.querySelector('[data-selected-check]')).not.toBeNull()
    expect(screen.getByRole('tab', { name: 'Hacks' }).querySelector('[data-selected-check]')).toBeNull()
    // Selection is a fill and a check, never an underline.
    expect(current.className).not.toMatch(/border-b-2/)
    await userEvent.click(screen.getByRole('tab', { name: 'Hacks' }))
    expect(onChange).toHaveBeenCalledWith('b')
  })
})

describe('Segmented', () => {
  it('is a radiogroup with blue selection and a check', () => {
    render(
      <Segmented label="Vessel" value="bowl" onChange={() => {}} options={[{ value: 'bowl', label: 'Bowl' }, { value: 'plate', label: 'Plate' }]} />,
    )
    expect(screen.getByRole('radiogroup', { name: 'Vessel' })).toBeInTheDocument()
    const bowl = screen.getByRole('radio', { name: 'Bowl' })
    expect(bowl).toHaveAttribute('aria-checked', 'true')
    expect(bowl.className).toContain('bg-selected')
    expect(bowl.querySelector('[data-selected-check]')).not.toBeNull()
    expect(screen.getByRole('radio', { name: 'Plate' }).querySelector('[data-selected-check]')).toBeNull()
  })
})

describe('StatusBadge', () => {
  it.each([
    ['draft', 'Draft', 'bg-status-draft-dot'],
    ['in_review', 'In review', 'bg-status-review-dot'],
    ['approved', 'Approved', 'bg-status-approved-dot'],
    ['published', 'Published', 'bg-status-published-dot'],
  ] as const)('%s has a label and a filled dot', (status, label, dot) => {
    const { container } = render(<StatusBadge status={status} />)
    expect(screen.getByText(label)).toBeInTheDocument()
    expect(container.querySelector(`.${dot}`)).not.toBeNull()
  })
  it('unpublished is outlined with a hollow dot', () => {
    const { container } = render(<StatusBadge status="unpublished" />)
    expect(container.firstElementChild!.className).toContain('border-border-strong')
    expect(container.querySelector('.border-status-unpublished-dot')).not.toBeNull()
  })
})

describe('Field + Input', () => {
  it('links label to input and shows the error instead of the hint', () => {
    render(
      <Field label="Title" htmlFor="t" hint="Plain words" error="Required">
        <Input id="t" invalid />
      </Field>,
    )
    const input = screen.getByLabelText('Title')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('Required')).toBeInTheDocument()
    expect(screen.queryByText('Plain words')).toBeNull()
  })
  it('aria-describedby links input to error message', () => {
    render(
      <Field label="Title" htmlFor="t" error="Required">
        <Input id="t" />
      </Field>,
    )
    const input = screen.getByLabelText('Title')
    expect(input).toHaveAccessibleDescription('Required')
  })
  it('aria-describedby links input to hint message', () => {
    render(
      <Field label="Title" htmlFor="t" hint="Optional field">
        <Input id="t" />
      </Field>,
    )
    const input = screen.getByLabelText('Title')
    expect(input).toHaveAccessibleDescription('Optional field')
  })
  it('generates an id linking label to child when htmlFor is omitted', () => {
    render(
      <Field label="Name">
        <Input />
      </Field>,
    )
    expect(screen.getByLabelText('Name')).toBeInTheDocument()
  })
  it('leaves an existing aria-describedby untouched when there is no hint or error', () => {
    render(
      <Field label="Name">
        <Input aria-describedby="external-hint" />
      </Field>,
    )
    const input = screen.getByLabelText('Name')
    expect(input).toHaveAttribute('aria-describedby', 'external-hint')
  })
})

describe('Panel and Badge', () => {
  it('panel uses a soft shadow without an outline', () => {
    const { container } = render(<Panel>x</Panel>)
    expect(container.firstElementChild!.className).toContain('shadow-raised')
    expect(container.firstElementChild!.className).toContain('border-0')
  })
  it('count badge is neutral ink, not orange', () => {
    render(<Badge variant="count">4</Badge>)
    expect(screen.getByText('4').className).not.toMatch(/orange/)
  })
  it('className override replaces a conflicting base class instead of losing to it', () => {
    const { container } = render(<Panel className="p-6">x</Panel>)
    expect(container.firstElementChild!.className).toContain('p-6')
    expect(container.firstElementChild!.className).not.toMatch(/(?:^| )p-5(?: |$)/)
  })
})

describe('className merge (tailwind-merge)', () => {
  it('distinguishes standard field geometry from compact numeric fields', () => {
    render(<><Input aria-label="Search" type="search" /><Input aria-label="Quantity" type="number" /><Select aria-label="Compact select" density="compact" /></>)
    expect(screen.getByLabelText('Search')).toHaveAttribute('data-density', 'standard')
    expect(screen.getByLabelText('Quantity')).toHaveAttribute('data-density', 'compact')
    expect(screen.getByLabelText('Compact select')).toHaveAttribute('data-density', 'compact')
  })
  it('Select: a call-site width class replaces the base w-full', () => {
    render(<Select aria-label="k" className="w-auto" />)
    const select = screen.getByLabelText('k')
    expect(select.className).toContain('w-auto')
    expect(select.className).not.toMatch(/(?:^| )w-full(?: |$)/)
  })
  it('Input: merge does not eat unrelated custom tokens', () => {
    render(<Input aria-label="t" />)
    const input = screen.getByLabelText('t')
    expect(input.className).toContain('border-border-strong')
    expect(input.className).toContain('text-text-primary')
    expect(input.className).toContain('text-[14px]')
  })
  it('buttonClass: merge does not eat the variant/size tokens', () => {
    const cls = buttonClass({ variant: 'primary', className: 'w-full' })
    expect(cls).toContain('bg-primary')
    expect(cls).toContain('text-on-primary')
    expect(cls).toContain('text-[13px]')
  })
})
