import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { countScale, CountColumns } from '@/components/chart/CountColumns'

describe('count columns', () => {
  it('marks real zero and uses five readable integer ticks for these search counts', () => {
    expect(countScale([0, 11, 18])).toEqual({ ceiling: 20, ticks: [20, 15, 10, 5, 0] })
    expect(countScale([0])).toEqual({ ceiling: 1, ticks: [1, 0] })
  })

  it('keeps filtered charts on the original scale and labels zero-value bars without false height', () => {
    render(<CountColumns rows={[{ label: 'Taco Bell', value: 0 }]} scaleRows={[{ label: 'Other', value: 5 }]}
      label="Coverage" unit={{ singular: 'fast hack', plural: 'fast hacks' }} onSelect={() => {}} />)
    const chart = screen.getByRole('list', { name: 'Coverage' })
    expect(within(chart).getByRole('button', { name: 'Taco Bell, 0 fast hacks' })).toBeInTheDocument()
    expect(chart.querySelector('[data-count-column]')).toHaveStyle({ height: '0%' })
    expect(chart.querySelector('[data-count-column]')).toHaveAttribute('data-scale-maximum', '6')
  })
})
