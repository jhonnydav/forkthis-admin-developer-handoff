import { Input } from "@/components/ui/Field"
import { useEffect, useRef, type KeyboardEvent } from 'react'
import { Panel } from '@/components/ui'
import type { QueueFlag } from '@/lib/queueFlags'
import type { ContentItem } from '@/models/content'
import { QueueCard } from '@/screens/queue/QueueCard'

const TYPING = /^(INPUT|SELECT|TEXTAREA)$/

/**
 * The cards, plus "select all visible" for admins.
 *
 * Keyboard (on the list, never global): j/ArrowDown and k/ArrowUp move focus
 * between card links, Enter opens (the native link), x toggles the focused
 * card's selection.
 */
export function QueueList({
  queue,
  flagsById,
  canBulk,
  selected,
  onToggle,
  onToggleAll,
}: {
  queue: ContentItem[]
  flagsById: Map<string, QueueFlag[]>
  canBulk: boolean
  selected: Set<string>
  onToggle: (id: string) => void
  onToggleAll: () => void
}) {
  const visibleSelected = queue.filter((i) => selected.has(i.id)).length
  const allRef = useRef<HTMLInputElement | null>(null)
  // A DOM property with no attribute — written from the effect, not state.
  useEffect(() => {
    if (allRef.current) allRef.current.indeterminate = visibleSelected > 0 && visibleSelected < queue.length
  }, [visibleSelected, queue.length])

  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const target = e.target as HTMLElement
    // A card's own checkbox is part of the card, so the keys work from it;
    // text fields (and anything else that takes typing) keep their keys.
    const isCheckbox = target instanceof HTMLInputElement && target.type === 'checkbox'
    if (TYPING.test(target.tagName) && !isCheckbox) return
    const links = [...e.currentTarget.querySelectorAll<HTMLAnchorElement>('a[data-queue-id]')]
    const current = links.findIndex((l) => l.closest('li')?.contains(target))
    if (e.key === 'j' || e.key === 'ArrowDown') {
      e.preventDefault()
      links[Math.min(current + 1, links.length - 1)]?.focus()
    } else if (e.key === 'k' || e.key === 'ArrowUp') {
      e.preventDefault()
      links[Math.max(current - 1, 0)]?.focus()
    } else if (e.key === 'x' && canBulk && current >= 0) {
      e.preventDefault()
      const id = links[current].dataset.queueId
      if (id) onToggle(id)
    }
  }

  return (
    <div>
      {canBulk && (
        <label className="mb-2 inline-flex items-center gap-2 px-4 text-[12px] font-semibold text-text-secondary">
          <Input unstyled
            ref={allRef}
            type="checkbox"
            checked={queue.length > 0 && visibleSelected === queue.length}
            onChange={onToggleAll}
            className="size-4 accent-control-on"
          />
          {queue.length} visible
        </label>
      )}
      <Panel padding="none" className="overflow-hidden border-0 shadow-raised">
        <ul role="list" aria-label="Items in review" onKeyDown={onKeyDown} className="divide-y divide-border-divider">
          {queue.map((item) => (
            <QueueCard
              key={item.id}
              item={item}
              flags={flagsById.get(item.id) ?? []}
              canBulk={canBulk}
              checked={selected.has(item.id)}
              onToggle={() => onToggle(item.id)}
            />
          ))}
        </ul>
      </Panel>
    </div>
  )
}
