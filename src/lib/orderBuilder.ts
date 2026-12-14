/**
 * Turns "what to change" into the ordering line a customer reads, so a creator
 * names each change once. Pure: the component only holds state and shows this.
 */

export type ModKind = 'add' | 'remove' | 'swap' | 'side'

export type Modification = {
  id: string
  kind: ModKind
  item: string
  /** Only for a swap: what replaces the item. */
  replacement: string
}

export const MOD_LABEL: Record<ModKind, string> = { add: 'Add', remove: 'Remove', swap: 'Swap', side: 'On the side' }

const lower = (text: string) => text.trim().replace(/\s+/g, ' ')

/** Why a change cannot yet be written into the order, or null when it is complete. */
export function modificationError(mod: Modification): string | null {
  if (!lower(mod.item)) return 'Name the item.'
  if (mod.kind === 'swap' && !lower(mod.replacement)) return `Say what replaces ${lower(mod.item)}.`
  return null
}

function join(parts: string[]): string {
  if (parts.length <= 1) return parts[0] ?? ''
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}

function phrase(mod: Modification): string {
  const item = lower(mod.item)
  if (mod.kind === 'add') return `extra ${item}`.replace(/^extra (extra|no) /, 'extra ')
  if (mod.kind === 'remove') return `no ${item}`
  if (mod.kind === 'swap') return `${lower(mod.replacement)} instead of ${item}`
  return `the ${item} on the side`
}

/**
 * "Order the crispy chicken sandwich with extra pickles on the side." Changes
 * that are incomplete are left out, never guessed. Without a base item there is
 * nothing to order yet, so the line is empty.
 */
export function orderSentence(base: string, mods: readonly Modification[]): string {
  const typed = lower(base)
  if (!typed) return ''
  // Menu names come capitalised; mid-sentence they read in lower case.
  const item = /^[A-Z][a-z]/.test(typed) ? typed.charAt(0).toLowerCase() + typed.slice(1) : typed
  const ready = mods.filter(mod => modificationError(mod) === null)
  const parts = [
    ...ready.filter(mod => mod.kind === 'add' || mod.kind === 'swap').map(phrase),
    ...ready.filter(mod => mod.kind === 'side').map(phrase),
    ...ready.filter(mod => mod.kind === 'remove').map(phrase),
  ]
  const body = parts.length ? ` with ${join(parts)}` : ''
  return `Order ${/^(the|a|an)\s/i.test(item) ? item : `the ${item}`}${body}.`.replace(/\s+/g, ' ')
}

let counter = 0
export const newModification = (kind: ModKind = 'add'): Modification => ({ id: `mod-${Date.now().toString(36)}-${counter++}`, kind, item: '', replacement: '' })
