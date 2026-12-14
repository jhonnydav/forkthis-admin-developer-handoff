import { useRef, useState } from 'react'
import { Button, Input, LiveMessage } from '@/components/ui'
import { splitSteps } from '@/lib/stepSplit'

/**
 * Type a step, press Enter, it becomes step 1; type the next, Enter, step 2.
 * Pasting a numbered list or a paragraph adds each step. Steps can be edited
 * in place, moved and removed, and a removal can be undone.
 */
export function StepEntry({ steps, onChange }: { steps: string[]; onChange: (next: string[]) => void }) {
  const box = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [editing, setEditing] = useState<number | null>(null)
  const [removed, setRemoved] = useState<{ index: number; text: string } | null>(null)
  const filled = steps.filter(step => step.trim())

  const commit = () => {
    const value = text.trim()
    if (!value) return
    const next = [...filled]
    if (editing !== null) next.splice(editing, 0, value)
    else next.push(value)
    onChange(next)
    setText(''); setEditing(null); setRemoved(null)
    box.current?.focus()
  }
  const move = (from: number, to: number) => {
    if (to < 0 || to >= filled.length) return
    const next = [...filled]
    const [row] = next.splice(from, 1)
    next.splice(to, 0, row)
    onChange(next); setRemoved(null)
  }
  const remove = (index: number) => { setRemoved({ index, text: filled[index] }); onChange(filled.filter((_, position) => position !== index)) }
  const edit = (index: number) => { setText(filled[index]); setEditing(index); onChange(filled.filter((_, position) => position !== index)); box.current?.focus() }
  const undo = () => {
    if (!removed) return
    const next = [...filled]
    next.splice(Math.min(removed.index, next.length), 0, removed.text)
    onChange(next); setRemoved(null)
  }

  return <div className="grid gap-3">
    <div className="creator-step-input">
      <span className="creator-step-badge" aria-hidden>{(editing ?? filled.length) + 1}</span>
      <Input
        ref={box}
        aria-label={editing !== null ? `Edit step ${editing + 1}` : `Step ${filled.length + 1}`}
        placeholder={filled.length ? 'Type the next step and press Enter' : 'Type the first step and press Enter'}
        value={text}
        onChange={event => setText(event.target.value)}
        onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); commit() } }}
        onPaste={event => {
          const pasted = event.clipboardData.getData('text')
          const pieces = splitSteps(pasted)
          if (pieces.length > 1) {
            event.preventDefault()
            const next = [...filled]
            next.splice(editing ?? filled.length, 0, ...pieces)
            onChange(next); setText(''); setEditing(null); setRemoved(null)
          }
        }}
      />
      <Button size="sm" disabled={!text.trim()} onClick={commit}>{editing !== null ? 'Save step' : 'Add step'}</Button>
    </div>
    {filled.length > 0 && <ol className="creator-steps-list" aria-label="Steps">
      {filled.map((step, index) => <li key={index + step}>
        <span className="creator-step-badge" aria-hidden>{index + 1}</span>
        <span className="creator-step-text">{step}</span>
        <Button size="sm" variant="ghost" aria-label={`Edit step ${index + 1}`} onClick={() => edit(index)}>Edit</Button>
        <Button size="sm" variant="ghost" aria-label={`Move step ${index + 1} up`} disabled={index === 0} onClick={() => move(index, index - 1)}>↑</Button>
        <Button size="sm" variant="ghost" aria-label={`Move step ${index + 1} down`} disabled={index === filled.length - 1} onClick={() => move(index, index + 1)}>↓</Button>
        <Button size="sm" variant="ghost" aria-label={`Remove step ${index + 1}`} onClick={() => remove(index)}>✕</Button>
      </li>)}
    </ol>}
    {removed && <div className="flex flex-wrap items-center gap-3 text-sm text-text-secondary">
      <LiveMessage as="span" role="status">Removed step “{removed.text.length > 40 ? removed.text.slice(0, 40) + '…' : removed.text}”.</LiveMessage>
      <Button size="sm" variant="ghost" onClick={undo}>Undo</Button>
    </div>}
  </div>
}
