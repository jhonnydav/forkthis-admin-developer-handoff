import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { AnimatedFigure, splitFigure } from '@/components/chart/AnimatedFigure'

describe('splitFigure', () => {
  it('reads prefix, number, decimals and suffix', () => {
    expect(splitFigure('54.1%')).toEqual({ prefix: '', value: 54.1, decimals: 1, suffix: '%', grouped: false })
    expect(splitFigure('1,271')).toMatchObject({ value: 1271, grouped: true })
    expect(splitFigure('$0.42')).toMatchObject({ prefix: '$', value: 0.42, decimals: 2 })
  })

  it('has nothing to animate in a dash', () => {
    expect(splitFigure('—')).toBeNull()
  })
})

describe('AnimatedFigure', () => {
  it('always has the final value in the text, for assistive tech and copy', () => {
    render(<AnimatedFigure text="281" />)
    expect(screen.getByText('281')).toBeInTheDocument()
  })

  it('leaves a non-numeric figure alone', () => {
    render(<AnimatedFigure text="—" />)
    expect(screen.getByText('—')).toBeInTheDocument()
  })
})
