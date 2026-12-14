import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { ReviewRail } from '@/screens/review/ReviewRail'
import { sectionId } from '@/screens/editor/sections'
import type { ReviewSectionDef } from '@/screens/review/sections'

/** Same stand-in as SectionRail.test.tsx: jsdom has no IntersectionObserver,
 * so the test plays the browser's part. */
class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = []
  observed: Element[] = []
  disconnected = false
  readonly root = null
  readonly rootMargin: string
  readonly thresholds: number[] = []
  constructor(
    readonly callback: IntersectionObserverCallback,
    options?: IntersectionObserverInit,
  ) {
    this.rootMargin = options?.rootMargin ?? ''
    FakeIntersectionObserver.instances.push(this)
  }
  observe(el: Element) {
    this.observed.push(el)
  }
  unobserve() {}
  disconnect() {
    this.disconnected = true
  }
  takeRecords(): IntersectionObserverEntry[] {
    return []
  }
  fire(states: Record<string, boolean>) {
    const entries = Object.entries(states).map(([slug, isIntersecting]) => ({
      target: document.getElementById(sectionId(slug))!,
      isIntersecting,
    })) as unknown as IntersectionObserverEntry[]
    act(() => this.callback(entries, this as unknown as IntersectionObserver))
  }
}

const def = (slug: string, nav: string, note: string | null = null, attention = false): ReviewSectionDef => ({
  slug,
  title: nav,
  nav,
  description: '',
  note,
  attention,
})

const sections = [
  def('summary', 'Summary'),
  def('nutrition', 'Nutrition', 'Macros off', true),
  def('recipe', 'Recipe'),
  def('checks', 'Checks', '2 missing', true),
]

function renderRail() {
  return render(
    <>
      <ReviewRail sections={sections} />
      {sections.map((s) => (
        <section key={s.slug} id={sectionId(s.slug)} />
      ))}
    </>,
  )
}

const link = (name: string) => screen.getByRole('link', { name: new RegExp(`^${name}`) })

beforeEach(() => {
  FakeIntersectionObserver.instances = []
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ReviewRail', () => {
  it('shows each section note, or that there is nothing to flag', () => {
    renderRail()
    // jsdom's name computation puts a space between sibling spans; browsers
    // do not. Either way the note is part of the link's name.
    expect(link('Nutrition')).toHaveAccessibleName(/^Nutrition ?, Macros off$/)
    expect(link('Summary')).toHaveAccessibleName(/^Summary ?, nothing to flag$/)
  })

  it('observes every section, under the header', () => {
    renderRail()
    expect(FakeIntersectionObserver.instances).toHaveLength(1)
    const observer = FakeIntersectionObserver.instances[0]
    expect(observer.observed.map((el) => el.id)).toEqual(sections.map((s) => sectionId(s.slug)))
    expect(observer.rootMargin).toMatch(/^-\d+px 0px -55% 0px$/)
  })

  it('marks the topmost section in view as the current location, and follows it', () => {
    renderRail()
    const observer = FakeIntersectionObserver.instances[0]
    expect(link('Summary')).toHaveAttribute('aria-current', 'location')

    observer.fire({ summary: false, nutrition: true, recipe: true })
    expect(link('Nutrition')).toHaveAttribute('aria-current', 'location')
    expect(link('Summary')).not.toHaveAttribute('aria-current')

    observer.fire({ nutrition: false, recipe: false, checks: true })
    expect(link('Checks')).toHaveAttribute('aria-current', 'location')
  })

  it('disconnects the observer on unmount', () => {
    const { unmount } = renderRail()
    const observer = FakeIntersectionObserver.instances[0]
    unmount()
    expect(observer.disconnected).toBe(true)
  })
})
