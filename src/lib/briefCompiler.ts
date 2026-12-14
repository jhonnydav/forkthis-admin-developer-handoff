import { RULEBOOK_VERSION, type DishFacts } from '@/lib/photoBrief'

/**
 * The guide's normalised photo brief. It is checked before anything is sent to
 * a provider and stored on the run, so what was asked for stays on record.
 */
export type PhotoRequest = {
  mode: 'generate' | 'edit'
  contentType: 'recipe' | 'fast_hack'
  dishRevisionId: string | null
  rulebookVersion: string
  food: { name: string; visible: string[] }
  camera: 'overhead' | 'eye_level'
  vessel: { type: 'white_bowl' | 'clear_takeaway' | 'approved_packaging'; foodInside: boolean }
  canvas: { background: 'white'; cropPreset: 'app_card' }
  preferences: string[]
  referenceAssetIds: string[]
  parentImageVersionId: string | null
}

export function compileRequest(input: {
  facts: DishFacts
  kind: 'recipe' | 'hack'
  revision: string | null
  fallbackName?: string
  preferences?: string[]
  referenceIds?: string[]
  parentId?: string
}): PhotoRequest {
  const hack = input.kind === 'hack'
  return {
    mode: input.parentId ? 'edit' : 'generate',
    contentType: hack ? 'fast_hack' : 'recipe',
    dishRevisionId: input.revision,
    rulebookVersion: RULEBOOK_VERSION,
    food: { name: (input.facts.name || input.fallbackName || '').trim(), visible: input.facts.ingredients },
    camera: input.facts.camera ?? (hack ? 'eye_level' : 'overhead'),
    vessel: { type: hack ? (input.facts.hasPackagingReference ? 'approved_packaging' : 'clear_takeaway') : 'white_bowl', foodInside: true },
    canvas: { background: 'white', cropPreset: 'app_card' },
    preferences: (input.preferences ?? []).map(entry => entry.trim()).filter(Boolean),
    referenceAssetIds: input.referenceIds ?? [],
    parentImageVersionId: input.parentId ?? null,
  }
}

/** Why a brief cannot be sent; empty when it can. */
export function requestProblems(brief: PhotoRequest): string[] {
  const problems: string[] = []
  if (!brief.food.name) problems.push('Say what the dish is.')
  if (brief.rulebookVersion !== RULEBOOK_VERSION) problems.push('The photo rules have changed. Reload and try again.')
  if (brief.mode === 'edit' && !brief.parentImageVersionId) problems.push('Choose the photo to edit.')
  if (brief.referenceAssetIds.length > 3) problems.push('Use at most 3 reference images.')
  return problems
}
