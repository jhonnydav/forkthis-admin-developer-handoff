import { describe, expect, it } from 'vitest'
import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Field } from '@/components/ui'
import { OptionalUnitInput, UnitInput } from '@/screens/editor/NutritionFields'

function Harness({ initial }: { initial: number }) {
  const [value, setValue] = useState(initial)
  return (
    <>
      <Field label="Protein">
        <UnitInput unit="g" value={value} onChange={setValue} />
      </Field>
      <output data-testid="stored">{JSON.stringify(value)}</output>
    </>
  )
}

const stored = () => JSON.parse(screen.getByTestId('stored').textContent ?? 'null') as number

describe('UnitInput', () => {
  it('accepts a decimal typed character by character', async () => {
    render(<Harness initial={0} />)
    const input = screen.getByLabelText('Protein')
    await userEvent.type(input, '22.5')
    expect(input).toHaveValue('22.5')
    expect(stored()).toBe(22.5)
  })

  it('keeps a trailing dot on screen without committing it', async () => {
    render(<Harness initial={0} />)
    const input = screen.getByLabelText('Protein')
    await userEvent.type(input, '0.')
    expect(input).toHaveValue('0.')
    expect(stored()).toBe(0)
  })

  it('clearing stores 0', async () => {
    render(<Harness initial={31} />)
    const input = screen.getByLabelText('Protein')
    await userEvent.clear(input)
    expect(stored()).toBe(0)
    expect(input).toHaveValue('')
  })

  it('ignores characters that are not part of a number', async () => {
    render(<Harness initial={0} />)
    const input = screen.getByLabelText('Protein')
    await userEvent.type(input, '1a2')
    expect(stored()).toBe(12)
    expect(input).toHaveAttribute('inputmode', 'decimal')
  })
})

function OptionalHarness({ initial }: { initial: number | undefined }) {
  const [value, setValue] = useState<number | undefined>(initial)
  return (
    <>
      <Field label="Sodium">
        <OptionalUnitInput unit="mg" value={value} onChange={setValue} />
      </Field>
      <output data-testid="stored">{value === undefined ? 'unknown' : String(value)}</output>
    </>
  )
}

describe('OptionalUnitInput', () => {
  it('starts blank for an unknown figure and stores a typed number', async () => {
    render(<OptionalHarness initial={undefined} />)
    const input = screen.getByLabelText('Sodium')
    expect(input).toHaveValue('')
    await userEvent.type(input, '1100')
    expect(screen.getByTestId('stored')).toHaveTextContent('1100')
  })

  it('clearing makes it unknown again, never 0', async () => {
    render(<OptionalHarness initial={800} />)
    await userEvent.clear(screen.getByLabelText('Sodium'))
    expect(screen.getByTestId('stored')).toHaveTextContent('unknown')
  })

  it('keeps a real 0 as a value', async () => {
    render(<OptionalHarness initial={undefined} />)
    await userEvent.type(screen.getByLabelText('Sodium'), '0')
    expect(screen.getByTestId('stored')).toHaveTextContent('0')
  })
})
