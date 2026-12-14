import { useEffect, useRef } from 'react'

/**
 * Where focus goes when the thing that had it disappears — a bulk bar that
 * unmounts after deleting, a tile that is filtered out of the grid, a view a
 * delete emptied: the status notice if one is showing, else the page heading.
 *
 * `fallback()` only marks the request; the effect applies it after the next
 * commit, once the notice set in the same handler actually exists. DOM focus
 * only — no state.
 */
export function useFocusReturn() {
  const headingRef = useRef<HTMLHeadingElement | null>(null)
  const noticeRef = useRef<HTMLDivElement | null>(null)
  const requested = useRef(false)
  useEffect(() => {
    if (!requested.current) return
    requested.current = false
    ;(noticeRef.current ?? headingRef.current)?.focus()
  })
  return {
    headingRef,
    noticeRef,
    fallback: () => {
      requested.current = true
    },
  }
}
