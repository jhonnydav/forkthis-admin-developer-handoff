import { useCallback, useEffect, useRef, useState } from 'react'
import { sectionId } from '@/screens/editor/sections'

/**
 * Which of `slugs` is being read: the topmost section in view under the
 * sticky header, tracked by an IntersectionObserver. Shared by the editor's
 * and the review screen's section rails.
 *
 * Returns the active slug and a setter, so a rail can highlight a link
 * immediately on click rather than waiting for the scroll to report it.
 *
 * Two cases the plain "first section in the band" rule got wrong on short
 * pages, found on Settings (2026-09-15): a clicked section that can't scroll
 * up to the header was immediately overwritten by the section above it, and
 * at the bottom of the page the last sections could never be highlighted.
 * A click now holds until the reader scrolls themselves, and once the page
 * is scrolled to the bottom the last section on screen wins.
 */
export function useActiveSection(slugs: string[]): [string, (slug: string) => void] {
  const [active, setActiveState] = useState(slugs[0] ?? '')
  const orderKey = slugs.join(',')
  /** Set by a rail click; cleared by the reader's own scrolling input. */
  const pinned = useRef(false)
  const setActive = useCallback((slug: string) => {
    pinned.current = true
    setActiveState(slug)
  }, [])

  useEffect(() => {
    const unpin = () => {
      pinned.current = false
    }
    const events = ['wheel', 'touchstart', 'keydown'] as const
    for (const e of events) window.addEventListener(e, unpin, { passive: true })
    return () => {
      for (const e of events) window.removeEventListener(e, unpin)
    }
  }, [])

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return // jsdom
    const order = orderKey.split(',')
    // Everything under the sticky header counts as "in view"; the viewport is
    // the root because the window is the page's scroll container.
    // Read once, when the observer is set up — it is not re-measured if the
    // header resizes. Safe only because both rails render at xl and up, where
    // the header is a single fixed-height row. Revisit if a rail's breakpoint
    // or the header's layout at xl changes.
    const headerHeight = document.querySelector('[data-editor-header]')?.getBoundingClientRect().height ?? 64
    const visible = new Map<string, boolean>()
    const pick = () => {
      if (pinned.current) return
      const root = document.documentElement
      // scrollY > 0 keeps an unscrollable page (and jsdom) on the band rule.
      const atBottom = window.scrollY > 0 && window.scrollY + window.innerHeight >= root.scrollHeight - 2
      if (atBottom) {
        const onScreen = order.filter((slug) => {
          const top = document.getElementById(sectionId(slug))?.getBoundingClientRect().top
          return top !== undefined && top < window.innerHeight
        })
        const last = onScreen[onScreen.length - 1]
        if (last) return setActiveState(last)
      }
      const first = order.find((slug) => visible.get(sectionId(slug)))
      if (first) setActiveState(first)
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) visible.set(entry.target.id, entry.isIntersecting)
        pick()
      },
      // The band under the sticky header, down to a little under half the
      // screen: whichever section's top is in it is the one being read.
      { rootMargin: `-${Math.round(headerHeight)}px 0px -55% 0px` },
    )
    // Reaching the bottom doesn't always cross an observer threshold (a short
    // page may already be there), so scrolling re-checks too.
    window.addEventListener('scroll', pick, { passive: true })
    for (const slug of order) {
      const el = document.getElementById(sectionId(slug))
      if (el) observer.observe(el)
    }
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', pick)
    }
  }, [orderKey])

  return [active, setActive]
}
