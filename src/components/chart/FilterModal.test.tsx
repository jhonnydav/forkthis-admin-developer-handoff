import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { FilterBar } from '@/components/chart/FilterBar'
import { getFilters, resetFiltersForTests, toSearchParams } from '@/state/filtersStore'

beforeEach(() => resetFiltersForTests())

const setup = () =>
  render(
    <MemoryRouter>
      <FilterBar families={['audience']} />
    </MemoryRouter>,
  )

describe('Filters modal', () => {
  it('stages changes and only applies them on Apply', async () => {
    setup()
    await userEvent.click(screen.getByRole('button', { name: /^Filters/ }))
    const dialog = screen.getByRole('dialog', { name: 'Filters' })
    expect(within(dialog).getByRole('combobox', { name: 'Entry point' })).toBeInTheDocument()

    await userEvent.selectOptions(within(dialog).getByRole('combobox', { name: 'Devices' }), 'ios')
    expect(getFilters().platform).toBeNull()

    await userEvent.click(within(dialog).getByRole('button', { name: /^Apply/ }))
    expect(getFilters().platform).toBe('ios')
    expect(toSearchParams(getFilters()).get('platform')).toBe('ios')
    expect(toSearchParams(getFilters()).has('devices')).toBe(false)
    expect(screen.getByTitle('Clear devices filter')).toHaveTextContent('Devices')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('Cancel discards the draft', async () => {
    setup()
    await userEvent.click(screen.getByRole('button', { name: /^Filters/ }))
    const dialog = screen.getByRole('dialog', { name: 'Filters' })
    await userEvent.selectOptions(within(dialog).getByRole('combobox', { name: 'Country' }), 'UK')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(getFilters().country).toBeNull()
  })

  it('a date range is a dropdown that applies straight from the bar', async () => {
    setup()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Date range' }), 'p7')
    expect(getFilters().range).toEqual({ kind: 'preset', days: 7 })
  })

  it('a date range can also be staged in the dialog and applied', async () => {
    setup()
    await userEvent.click(screen.getByRole('button', { name: /^Filters/ }))
    const dialog = screen.getByRole('dialog', { name: 'Filters' })
    await userEvent.selectOptions(within(dialog).getByRole('combobox', { name: 'Date range' }), 'p14')
    expect(getFilters().range).toEqual({ kind: 'preset', days: 30 })
    await userEvent.click(within(dialog).getByRole('button', { name: /^Apply/ }))
    expect(getFilters().range).toEqual({ kind: 'preset', days: 14 })
  })

  it('choosing a custom range opens the dialog with date inputs', async () => {
    setup()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Date range' }), 'custom')
    const dialog = screen.getByRole('dialog', { name: 'Filters' })
    expect(within(dialog).getByLabelText('From')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('To')).toBeInTheDocument()
  })
})
