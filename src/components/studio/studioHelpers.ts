import type { AssetId, TemplateId } from '@/models/asset'
import type { GenerationJob } from '@/models/generation'
import { composePrompt, type Vessel } from '@/lib/prompt'

/** The only inputs the house style leaves open — see `lib/prompt.ts`. */
export type Slots = { dish: string; components: string; vessel: Vessel; cuisine: string }

export function promptFor(template: TemplateId, s: Slots, references: number): string {
  return template === 'restaurant'
    ? composePrompt({ template: 'restaurant', slots: { cuisine: s.cuisine }, references })
    : composePrompt({
        template: template === 'hack' ? 'hack' : 'recipe',
        slots: { dish: s.dish, components: s.components, vessel: s.vessel },
        references,
      })
}

export function withReferences(summary: string, referenceIds: AssetId[] | undefined): string {
  const n = referenceIds?.length ?? 0
  return n > 0 ? `${summary} · ${n} reference${n === 1 ? '' : 's'}` : summary
}

export function slotsFromJob(job: GenerationJob): Slots {
  return {
    dish: job.slots.dish ?? '',
    components: job.slots.components ?? '',
    vessel: job.slots.vessel === 'bowl' ? 'bowl' : 'plate',
    cuisine: job.slots.cuisine ?? '',
  }
}

export function summaryOf(template: string, s: Slots): string {
  return template === 'restaurant' ? `${s.cuisine} interior` : `${s.dish} · ${s.vessel}`
}

export function cameraLabel(template: string, vessel: Vessel): string {
  if (template === 'restaurant') return 'Eye level'
  return vessel === 'bowl' ? 'Overhead 90°' : '45° three-quarter'
}

/** The four steps the studio walks through, derived from what is on screen. */
export type StudioStep = 'describe' | 'generate' | 'compare' | 'approve'

export const STEPS: { id: StudioStep; label: string }[] = [
  { id: 'describe', label: 'Describe' },
  { id: 'generate', label: 'Generate' },
  { id: 'compare', label: 'Compare' },
  { id: 'approve', label: 'Approve' },
]

export function stepOf(state: { pending: boolean; runs: number; selected: boolean }): StudioStep {
  if (state.selected) return 'approve'
  if (state.pending) return 'generate'
  return state.runs > 0 ? 'compare' : 'describe'
}

/** The review checks a person must make by eye. The rest of `checksFor` is
 * either visible at a glance (house style, crop safety — the crop strip shows
 * it) or is the alt text, which has its own field. */
export const EYE_CHECKS = [
  'Recipe fidelity',
  'Subject fidelity',
  'Portion integrity',
  'Artifact check',
  'Logo and identity check',
]
