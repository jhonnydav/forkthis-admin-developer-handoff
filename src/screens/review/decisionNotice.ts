/** What the review screens pass through router state after a decision, so
 * the next screen can say what just happened. */
export type DecisionState = {
  decided?: { action: 'approved' | 'sent back'; title: string }
  /** Approve found the item already off `in_review` (e.g. another tab). */
  movedOn?: boolean
  title?: string
  /** Nothing was left to review, so the reviewer landed on the queue. */
  caughtUp?: boolean
}

export function asDecisionState(state: unknown): DecisionState {
  return state && typeof state === 'object' ? (state as DecisionState) : {}
}

/** The sentence for a decision, or `null` when the state carries none. */
export function decisionNotice(state: unknown): string | null {
  const s = asDecisionState(state)
  if (s.movedOn && s.title) return `${s.title} had already moved on.`
  if (s.decided?.action === 'approved') return `Approved ${s.decided.title}.`
  if (s.decided?.action === 'sent back') return `Sent ${s.decided.title} back to its author.`
  return null
}
