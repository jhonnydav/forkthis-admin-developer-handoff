/** Native 4:3 landscape, per `AI-IMAGERY.md` — "composition must survive
 * center crops to 1:1 and 16:9". Fixed rather than a parameter: an aspect
 * the house style does not sanction is not an option. */
export const OUTPUT_WIDTH = 1024
export const OUTPUT_HEIGHT = 768

/** A reference passed to the provider (IMAGE-GENERATION-SPEC §19.4). */
export type ReferenceImage = { blob: Blob; mime: string }

export type StudioOutput = {
  ratio: '1:1' | '4:5'
  size: '1K' | '2K' | '4K'
  mode: 'recipe' | 'fast-hack'
  camera: 'side' | 'overhead'
  edit?: boolean
}

export type GenerateRequest = {
  studio?: StudioOutput
  prompt: string
  count: number
  seed: number
  references?: ReferenceImage[]
}

export type GeneratedImage = {
  blob: Blob
  width: number
  height: number
  mime: string
  /** The per-variant seed, so a variant can be reproduced or reported. */
  seed: number
  model?: string
  whiteEdgeVerified?: boolean
}

export interface ImageProvider {
  readonly id: string
  /** True when this provider bills real money. Drives the cost ceiling and
   * the banner wording. */
  readonly billable: boolean
  generate(req: GenerateRequest, signal?: AbortSignal): Promise<GeneratedImage[]>
}

export class ProviderError extends Error {}
