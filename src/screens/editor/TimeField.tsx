import { Button } from "@/components/ui/Button"
import { useState } from 'react'
import { Input } from '@/components/ui'
import { formatMinutes, isMinutesValue, minutesOf } from '@/lib/timeField'

/**
 * Recipe time. Minutes for the usual "35 min", raw text for anything else
 * ("5 min + overnight" is in the seed) — so opening the form never rewrites
 * a stored value. `id` / `aria-describedby` arrive from the wrapping `Field`.
 */
export function TimeField({
  id,
  value,
  onChange,
  invalid,
  'aria-describedby': describedBy,
}: {
  id?: string
  value: string
  onChange: (v: string) => void
  invalid?: boolean
  'aria-describedby'?: string
}) {
  /** Chosen custom text. Derived custom (an unparseable stored value) needs
   * no state: it follows the value. */
  const [preferCustom, setPreferCustom] = useState(false)
  const custom = preferCustom || !isMinutesValue(value)

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {custom ? (
        <Input
          id={id}
          aria-describedby={describedBy}
          invalid={invalid}
          value={value}
          onChange={(e) => {
            // Pin custom mode on the first edit: trimming "5 min + overnight"
            // down to "5 min" must not swap the input out from under the
            // cursor. Only the toggle leaves custom mode.
            setPreferCustom(true)
            onChange(e.target.value)
          }}
          placeholder="e.g. 5 min + overnight"
          className="min-w-[8rem] flex-1"
        />
      ) : (
        <div className="relative min-w-[8rem] flex-1">
          <Input
            id={id}
            aria-describedby={describedBy}
            invalid={invalid}
            inputMode="numeric"
            value={minutesOf(value)}
            onChange={(e) => onChange(formatMinutes(e.target.value))}
            placeholder="0"
            className="pr-11 tabular-nums"
          />
          <span aria-hidden className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[12px] text-text-tertiary">
            min
          </span>
        </div>
      )}
      <Button variant="plain"
        type="button"
        onClick={() => {
          if (custom) {
            setPreferCustom(false)
            if (!isMinutesValue(value)) onChange('')
          } else {
            setPreferCustom(true)
          }
        }}
        className="h-8 shrink-0 rounded-lg px-2 text-[12px] font-semibold text-text-secondary outline-none hover:bg-background-warm hover:text-text-primary focus-visible:ring-2 focus-visible:ring-focus"
      >
        {custom ? 'Use minutes' : 'Use custom text'}
      </Button>
    </div>
  )
}
