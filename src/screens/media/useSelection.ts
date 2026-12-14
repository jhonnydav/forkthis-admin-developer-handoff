import { useState } from 'react'
import type { Asset } from '@/models/asset'

/**
 * Select-mode selection, with the queue's rule: only what is on screen is
 * ever acted on (`visible`), and "select all visible" adds or removes the
 * visible ids without dropping a selection made under another filter.
 */
export function useSelection(rows: Asset[]) {
  const [selected, setSelected] = useState<Set<string>>(new Set())
  return {
    selected,
    visible: rows.filter((a) => selected.has(a.id)).map((a) => a.id),
    toggle: (id: string) =>
      setSelected((prev) => {
        const next = new Set(prev)
        if (next.has(id)) next.delete(id)
        else next.add(id)
        return next
      }),
    toggleAllVisible: () =>
      setSelected((prev) => {
        const next = new Set(prev)
        const allVisible = rows.every((a) => prev.has(a.id))
        for (const a of rows) {
          if (allVisible) next.delete(a.id)
          else next.add(a.id)
        }
        return next
      }),
    drop: (ids: string[]) => setSelected((prev) => new Set([...prev].filter((s) => !ids.includes(s)))),
    clear: () => setSelected(new Set()),
  }
}
