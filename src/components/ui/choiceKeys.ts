import type { KeyboardEvent } from 'react'

/** Roving focus for a single-selection set. Native form controls keep their own keys. */
export function choiceKeys<T extends string>(event: KeyboardEvent<HTMLButtonElement>, enabled: T[], current: T, choose: (value: T) => void) {
  if (event.altKey || event.metaKey || event.ctrlKey || !enabled.length) return
  const index = enabled.indexOf(current)
  const rtl = getComputedStyle(event.currentTarget).direction === 'rtl'
  let next: number
  if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = enabled.length - 1
  else if (event.key === 'ArrowDown' || event.key === (rtl ? 'ArrowLeft' : 'ArrowRight')) next = (index + 1) % enabled.length
  else if (event.key === 'ArrowUp' || event.key === (rtl ? 'ArrowRight' : 'ArrowLeft')) next = (index - 1 + enabled.length) % enabled.length
  else return
  event.preventDefault()
  const group = event.currentTarget.parentElement
  const target = group?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')[next]
  choose(enabled[next])
  target?.focus()
}
