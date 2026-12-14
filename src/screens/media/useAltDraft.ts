import { useEffect, useRef, useState } from 'react'
import { useBlocker } from 'react-router-dom'
import type { Asset } from '@/models/asset'
import { setAssetAlt } from '@/state/assetStore'

export type AltDraft = {
  text: string
  setText: (text: string) => void
  /** The field, trimmed, differs from the saved alt text. */
  dirty: boolean
  empty: boolean
  /** Just saved, and not edited since. */
  saved: boolean
  save: () => boolean
  /** An unsaved edit is holding back a move — to another image, a close, or
   * a route change the router blocked. */
  pending: boolean
  /** Every in-screen way out of the current image goes through here. */
  request: (to: string | null) => void
  saveAndContinue: () => void
  discard: () => void
  /** Dismiss the question and stay on the edit. */
  cancel: () => void
  /** Drop the draft without asking — for when the image itself is gone. */
  release: () => void
}

const assetParam = (search: string) => new URLSearchParams(search).get('asset')

/**
 * The inspector's alt-text draft, held by the screen rather than the
 * inspector so that *every* way of leaving an image meets the same guard:
 * Previous/Next, Close, Escape, another tile, and — through `useBlocker` —
 * browser Back or the sidebar. Discarding an edit silently is not acceptable
 * (brief §5), so a dirty draft turns a move into "Save changes to alt text?".
 * Reload and tab close, which the router never sees, get `beforeunload`.
 */
export function useAltDraft(open: Asset | undefined, go: (to: string | null) => void): AltDraft {
  const [draft, setDraft] = useState<{ id: string; text: string } | null>(null)
  const [pending, setPending] = useState<{ from: string; to: string | null } | null>(null)
  const [savedId, setSavedId] = useState<string | null>(null)

  const text = draft && open && draft.id === open.id ? draft.text : (open?.alt ?? '')
  // Whitespace around the text is not an edit — the store trims it anyway.
  const dirty = open !== undefined && text.trim() !== open.alt
  const empty = text.trim() === ''
  const holding = pending !== null && open !== undefined && pending.from === open.id

  /**
   * The blocker reads a ref, not `dirty`, for the reason ContentEditor gives:
   * it decides at navigation time but closes over the last render, and this
   * screen's own moves clear the draft and navigate in one handler. Clearing
   * the ref synchronously keeps them from being blocked by a stale answer.
   * Only leaving the image counts — a filter chip changed mid-edit is not.
   */
  const dirtyRef = useRef(dirty)
  useEffect(() => {
    dirtyRef.current = dirty
  }, [dirty])
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirtyRef.current &&
      (currentLocation.pathname !== nextLocation.pathname ||
        assetParam(currentLocation.search) !== assetParam(nextLocation.search)),
  )
  const blocked = blocker.state === 'blocked'

  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  const clear = () => {
    dirtyRef.current = false
    setPending(null)
    setDraft(null)
    setSavedId(null)
  }
  const move = (to: string | null) => {
    clear()
    go(to)
  }

  const save = (): boolean => {
    if (!open || !dirty || empty) return false
    try {
      setAssetAlt(open.id, text)
    } catch {
      return false
    }
    dirtyRef.current = false
    setDraft(null)
    setSavedId(open.id)
    return true
  }

  return {
    text,
    setText: (next) => {
      if (!open) return
      setDraft({ id: open.id, text: next })
      setSavedId(null)
    },
    dirty,
    empty,
    saved: open !== undefined && savedId === open.id && !dirty,
    save,
    pending: holding || blocked,
    request: (to) => {
      if (open && to === open.id) return
      if (open && dirty) setPending({ from: open.id, to })
      else move(to)
    },
    saveAndContinue: () => {
      if (blocked) {
        if (save()) {
          setPending(null)
          blocker.proceed?.()
        }
      } else if (holding && save()) move(pending.to)
    },
    discard: () => {
      if (blocked) {
        clear()
        blocker.proceed?.()
      } else if (holding) move(pending.to)
    },
    cancel: () => {
      setPending(null)
      if (blocked) blocker.reset?.()
    },
    release: clear,
  }
}
