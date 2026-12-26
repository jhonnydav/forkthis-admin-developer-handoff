import { useEffect, useRef, useState } from 'react'
import { animate as animateValue } from 'framer-motion'
import { useChartAnimation } from '@/components/chart/kit'

const DURATION = .7

/** "54.1%" → prefix "", number 54.1, suffix "%", 1 decimal. Anything that
 * is not led by a number ("—", "15m 43s") has no animation to give. */
export function splitFigure(
  text: string,
): { prefix: string; value: number; decimals: number; suffix: string; grouped: boolean } | null {
  const m = /^([^\d-]*)(-?[\d,]*\.?\d+)(.*)$/.exec(text)
  if (!m) return null
  const raw = m[2]
  const value = Number(raw.replace(/,/g, ''))
  if (!Number.isFinite(value)) return null
  const decimals = raw.includes('.') ? raw.split('.')[1].length : 0
  return { prefix: m[1], value, decimals, suffix: m[3], grouped: raw.includes(',') }
}

function format(n: number, decimals: number, grouped: boolean): string {
  return grouped
    ? n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
    : n.toFixed(decimals)
}

/**
 * A figure that counts up to its value, once, when it arrives or changes.
 *
 * The final value is always in the DOM for assistive tech (and for anyone who
 * copies the text) — the counting span is `aria-hidden`, so a screen reader
 * hears "281", not "0, 41, 130, 281". Under reduced motion, and for any figure
 * that is not a number, it simply shows the value.
 */
export function AnimatedFigure({ text, className }: { text: string; className?: string }) {
  const animate = useChartAnimation()
  const parts = splitFigure(text)
  const [shown, setShown] = useState<number | null>(null)
  const from = useRef(0)
  const target = parts?.value

  useEffect(() => {
    if (target === undefined) return
    if (!animate) { from.current = target; return }
    const playback = animateValue(from.current, target, {
      duration: DURATION,
      ease: 'easeOut',
      onUpdate: (value) => { setShown(value); from.current = value },
    })
    return () => playback.stop()
  }, [animate, target])

  if (!parts || !animate || shown === null || shown === target) {
    return <span className={className}>{text}</span>
  }
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {parts.prefix}
        {format(shown, parts.decimals, parts.grouped)}
        {parts.suffix}
      </span>
    </span>
  )
}
