import { activeStudioPresets, studioPresetKey } from '@/lib/studioPrompt'

/**
 * Pure helpers for the image generator: what a targeted edit says, how the
 * final request is assembled, and what a restaurant's style adds.
 */

/** One-tap edits. Each is a plain instruction the generator can act on. */
export const EDIT_OPTIONS = [
  { id: 'background', label: 'Cleaner white background', text: 'make the background seamless pure white with no shadows' },
  { id: 'protein', label: 'Show the protein more', text: 'make the main protein more prominent' },
  { id: 'garnish', label: 'Fewer garnishes', text: 'remove extra garnishes and props' },
  { id: 'angle', label: 'Fix the camera angle', text: 'correct the camera angle to match the brief' },
  { id: 'marks', label: 'Remove text or logos', text: 'remove any text, logos or stray marks' },
] as const
export type EditOptionId = (typeof EDIT_OPTIONS)[number]['id']

export const EDIT_NOTE_LIMIT = 240

/** The chips and the note, as one sentence. Empty when nothing was asked for. */
export function editInstruction(chips: readonly EditOptionId[], note: string): string {
  const picked = EDIT_OPTIONS.filter(option => chips.includes(option.id)).map(option => option.text)
  const typed = note.trim()
  return [...picked, ...(typed ? [typed] : [])].join('; ')
}

/** A short label for a round of options, for the version strip. */
export function editLabel(chips: readonly EditOptionId[], note: string): string {
  const picked = EDIT_OPTIONS.filter(option => chips.includes(option.id)).map(option => option.label)
  const typed = note.trim()
  const first = picked[0] ?? typed
  const extra = picked.length + (typed && picked.length ? 1 : 0) - 1
  return (first.length > 38 ? first.slice(0, 36) + '…' : first) + (extra > 0 ? ` +${extra}` : '')
}

/** Packaging and structure a restaurant's style adds to a pasted prompt. */
export function restaurantStyleFor(name: string): string {
  if (!name.trim()) return ''
  const preset = activeStudioPresets().find(candidate => studioPresetKey(candidate.name) === studioPresetKey(name))
  return [preset?.packaging, preset?.structure].filter((part): part is string => typeof part === 'string' && part.trim().length > 0).join('. ')
}

/** What is sent: the prompt, any edit, the restaurant style and the house negatives. */
export function buildImagePrompt({ prompt, edit = '', style = '', negative }: { prompt: string; edit?: string; style?: string; negative: string }): string {
  const positive = [prompt.trim(), style && `Restaurant style: ${style}`, edit && `Edit request: ${edit}. Keep everything else unchanged`].filter(Boolean).join('. ')
  return `${positive}\n\nNegative prompt: ${negative}`
}
