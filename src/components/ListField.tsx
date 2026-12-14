import { useEffect, useId, useRef, useState, type ClipboardEvent, type DragEvent, type KeyboardEvent } from 'react'

import clsx from 'clsx'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppIcons, type IconName } from '@/theme/icons'
import { Badge, Button, Input } from '@/components/ui'

/**
 * §7: "Every array field uses one shared repeatable-row component with add,
 * remove and reorder." It replaced `RepeatableRow` so a list can be typed the
 * way people write lists: Enter for the next line, Backspace on an empty line
 * to take it back, and a pasted list lands as rows instead of one long line.
 */

const MARKER = /^\s*(?:[-*•]|\d+[.)])\s+/

/** Split pasted text into list items: one per line, markers stripped. */
export function splitPastedList(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(MARKER, '').trim())
    .filter(Boolean)
}

type FocusTarget = 'input' | 'Move up' | 'Move down'

export function ListField({
  label,
  values,
  onChange,
  placeholder,
  numbered = false,
  id,
  itemName,
  error,
  describedBy,
}: {
  label: string
  values: string[]
  onChange: (next: string[]) => void
  placeholder?: string
  numbered?: boolean
  id?: string
  /** Singular noun for the empty state ("Add the first ingredient"). */
  itemName?: string
  /** Shown only after a blocked submit/publish. */
  error?: string
  /** Extra description ids for the group (e.g. a "Required to publish" marker). */
  describedBy?: string
}) {
  const generatedId = useId()
  const baseId = id ?? generatedId
  const noun = itemName ?? label.toLowerCase().replace(/s$/, '')
  /** Rows are found through the container rather than a ref per input: the
   * shared `Input` does not forward refs, and it does not need to for this. */
  const root = useRef<HTMLDivElement | null>(null)
  /** What should take focus once the parent re-renders with the new values —
   * a row's input, or the same move button on the row that moved. A ref, not
   * state: applying it must not cause another render. */
  const pendingFocus = useRef<{ index: number; target: FocusTarget } | null>(null)
  const dragFrom = useRef<number | null>(null)
  const [dropAt, setDropAt] = useState<number | null>(null)

  useEffect(() => {
    const pending = pendingFocus.current
    if (pending === null) return
    pendingFocus.current = null
    const row = root.current?.querySelector<HTMLElement>(`[data-row-item="${pending.index}"]`)
    if (!row) return
    if (pending.target !== 'input') {
      const button = row.querySelector<HTMLButtonElement>(`button[aria-label="${pending.target}"]`)
      // A row moved to the end can't move further down: fall back to its input.
      if (button && !button.disabled) {
        button.focus()
        return
      }
    }
    const input = row.querySelector<HTMLInputElement>('input')
    if (!input) return
    input.focus()
    const end = input.value.length
    input.setSelectionRange?.(end, end)
  })

  const commit = (next: string[], focus?: number, target: FocusTarget = 'input') => {
    if (focus !== undefined) pendingFocus.current = { index: focus, target }
    onChange(next)
  }

  const set = (i: number, v: string) => commit(values.map((x, idx) => (idx === i ? v : x)))
  const insertAfter = (i: number, items: string[]) => [...values.slice(0, i + 1), ...items, ...values.slice(i + 1)]
  const remove = (i: number) => commit(values.filter((_, idx) => idx !== i))
  const move = (i: number, dir: -1 | 1, from: 'keyboard' | 'button') => {
    const j = i + dir
    if (j < 0 || j >= values.length) return
    const next = [...values]
    ;[next[i], next[j]] = [next[j], next[i]]
    commit(next, j, from === 'keyboard' ? 'input' : dir < 0 ? 'Move up' : 'Move down')
  }

  const onKeyDown = (i: number) => (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault()
      move(i, e.key === 'ArrowUp' ? -1 : 1, 'keyboard')
    } else if (e.key === 'Enter') {
      // Enter that confirms an IME composition is not "next line".
      if (e.nativeEvent.isComposing) return
      e.preventDefault()
      commit(insertAfter(i, ['']), i + 1)
    } else if (e.key === 'Backspace' && values[i] === '' && values.length > 1) {
      e.preventDefault()
      commit(
        values.filter((_, idx) => idx !== i),
        Math.max(i - 1, 0),
      )
    }
  }

  const onPaste = (i: number) => (e: ClipboardEvent<HTMLInputElement>) => {
    const lines = splitPastedList(e.clipboardData.getData('text'))
    if (lines.length <= 1) return // an ordinary paste
    e.preventDefault()
    if (values[i].trim() === '') {
      commit([...values.slice(0, i), ...lines, ...values.slice(i + 1)], i + lines.length - 1)
    } else {
      commit(insertAfter(i, lines), i + lines.length)
    }
  }

  const onRowDragOver = (i: number) => (e: DragEvent<HTMLDivElement>) => {
    if (dragFrom.current === null) return
    e.preventDefault()
    const rect = e.currentTarget.getBoundingClientRect()
    const at = e.clientY > rect.top + rect.height / 2 ? i + 1 : i
    if (at !== dropAt) setDropAt(at)
  }

  const endDrag = () => {
    dragFrom.current = null
    setDropAt(null)
  }

  /** On the list, not each row, so a drop in the gap between rows lands too. */
  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    const from = dragFrom.current
    const at = dropAt
    endDrag()
    if (from === null || at === null) return
    e.preventDefault()
    const to = at > from ? at - 1 : at
    if (to === from) return
    const next = [...values]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item)
    commit(next)
  }

  const labelId = `${baseId}-label`
  const errorId = `${baseId}-error`
  const groupDescribedBy = [describedBy, error ? errorId : undefined].filter(Boolean).join(' ') || undefined

  return (
    <div ref={root} role="group" aria-labelledby={labelId} aria-describedby={groupDescribedBy}>
      <div className="mb-1.5 flex items-center gap-2">
        <span id={labelId} className="text-[12px] font-semibold text-text-primary">
          {label}
        </span>
        {values.length > 0 && <Badge variant="count">{values.length}</Badge>}
      </div>

      {values.length === 0 ? (
        <Button variant="plain"
          type="button"
          onClick={() => commit([''], 0)}
          className={clsx(
            'flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed bg-surface-white text-[13px] font-semibold text-text-secondary outline-none transition-colors hover:text-text-primary focus-visible:ring-2 focus-visible:ring-focus',
            error ? 'border-error-red' : 'border-border-strong',
          )}
        >
          <HugeiconsIcon icon={AppIcons.add} size={14} strokeWidth={1.8} aria-hidden />
          Add the first {noun}
        </Button>
      ) : (
        <div
          className="flex flex-col gap-1.5"
          onDragOver={(e) => dragFrom.current !== null && e.preventDefault()}
          onDrop={onDrop}
          onDragLeave={(e) => {
            // Leaving one row for the next is not leaving the list.
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropAt(null)
          }}
        >
          {values.map((v, i) => (
            <div key={i} data-row-item={i} onDragOver={onRowDragOver(i)} className="group relative flex items-center gap-1.5">
              {dropAt === i && <span aria-hidden className="absolute inset-x-0 -top-1 h-0.5 rounded-full bg-indicator" />}
              {dropAt === values.length && i === values.length - 1 && (
                <span aria-hidden className="absolute inset-x-0 -bottom-1 h-0.5 rounded-full bg-indicator" />
              )}
              <span
                aria-hidden
                draggable
                onDragStart={(e) => {
                  dragFrom.current = i
                  e.dataTransfer.effectAllowed = 'move'
                  e.dataTransfer.setData('text/plain', String(i))
                }}
                onDragEnd={endDrag}
                className="flex h-9 w-4 shrink-0 cursor-grab items-center justify-center text-text-tertiary active:cursor-grabbing"
              >
                <HugeiconsIcon icon={AppIcons.drag} size={14} strokeWidth={1.8} />
              </span>
              {numbered && (
                <span className="w-5 shrink-0 text-right text-[12px] tabular-nums text-text-tertiary">{i + 1}.</span>
              )}
              <Input
                value={v}
                aria-label={`${label} ${i + 1}`}
                invalid={Boolean(error)}
                onChange={(e) => set(i, e.target.value)}
                onKeyDown={onKeyDown(i)}
                onPaste={onPaste(i)}
                placeholder={placeholder}
                className="min-w-0 flex-1"
              />
              <div className="flex shrink-0 items-center transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                <RowAction icon="up" label="Move up" disabled={i === 0} onClick={() => move(i, -1, 'button')} />
                <RowAction
                  icon="down"
                  label="Move down"
                  disabled={i === values.length - 1}
                  onClick={() => move(i, 1, 'button')}
                />
                <RowAction icon="remove" label="Remove" onClick={() => remove(i)} danger />
              </div>
            </div>
          ))}
        </div>
      )}

      {error && (
        <p id={errorId} className="mt-1 text-[11px] font-semibold text-error-red">
          {error}
        </p>
      )}

      {values.length > 0 && (
        <Button
          variant="ghost"
          size="sm"
          icon="add"
          aria-label={`Add ${noun}`}
          onClick={() => commit([...values, ''], values.length)}
          className="mt-1.5"
        >
          Add
        </Button>
      )}
    </div>
  )
}

function RowAction({
  icon,
  label,
  onClick,
  disabled,
  danger,
}: {
  icon: IconName
  label: string
  onClick: () => void
  disabled?: boolean
  danger?: boolean
}) {
  return (
    <Button variant="plain"
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={clsx(
        'flex size-8 items-center justify-center rounded-md outline-none hover:bg-background-warm focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-30',
        danger ? 'text-text-tertiary hover:text-error-red' : 'text-text-secondary',
      )}
    >
      <HugeiconsIcon icon={AppIcons[icon]} size={14} strokeWidth={2} />
    </Button>
  )
}
