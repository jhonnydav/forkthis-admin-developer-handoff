import type { Asset } from '@/models/asset'
import type { ContentItem } from '@/models/content'
import { ageDays, waitingSince } from '@/lib/reviewQueue'
import { imageProvenanceOf, type ImageProvenance } from '@/lib/imageProvenance'

/** The queue's page-local cuts — ways of working a backlog, not cuts of the
 * catalogue. They live in the URL (`age`, `source`, `image`) so "everything
 * overdue from imports" is a link. */
export type AgeBand = 'all' | 'aging' | 'overdue'
export type Source = 'all' | 'import' | 'authored'
/** Deliberately separate from `source`. An item can be hand-authored *and*
 * carry a generated image; one control would make those indistinguishable,
 * and the generated image is the thing this filter exists to surface. */
export type ImageCut = 'all' | ImageProvenance
export type Cuts = { age: AgeBand; source: Source; image: ImageCut }

export const isAge = (v: string | null): v is AgeBand => v === 'aging' || v === 'overdue'
export const isSource = (v: string | null): v is Source => v === 'import' || v === 'authored'
export const isImageCut = (v: string | null): v is ImageCut =>
  v === 'generated' || v === 'uploaded' || v === 'photograph' || v === 'none'

/** Invalid values are ignored, as they always were. */
export const cutsFrom = (params: URLSearchParams): Cuts => {
  const age = params.get('age')
  const source = params.get('source')
  const image = params.get('image')
  return {
    age: isAge(age) ? age : 'all',
    source: isSource(source) ? source : 'all',
    image: isImageCut(image) ? image : 'all',
  }
}

export const AGE_OPTIONS: { value: AgeBand; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'aging', label: 'Aging' },
  { value: 'overdue', label: 'Overdue' },
]
export const SOURCE_OPTIONS: { value: Source; label: string }[] = [
  { value: 'all', label: 'Any' },
  { value: 'authored', label: 'Hand-authored' },
  { value: 'import', label: 'From import' },
]
export const IMAGE_OPTIONS: { value: ImageCut; label: string }[] = [
  { value: 'all', label: 'Any' },
  { value: 'generated', label: 'Generated' },
  { value: 'uploaded', label: 'Uploaded' },
  { value: 'photograph', label: 'Photograph' },
  { value: 'none', label: 'No image' },
]

/** `aging` as a *filter* includes overdue (> 3 days); the backlog summary
 * counts the 4–14 day band separately so its chips never double count. */
export function applyCuts(items: ContentItem[], assets: Asset[], cuts: Cuts): ContentItem[] {
  return items
    .filter((i) => {
      if (cuts.age === 'all') return true
      const days = ageDays(waitingSince(i))
      return cuts.age === 'overdue' ? days > 14 : days > 3
    })
    .filter((i) => {
      if (cuts.source === 'all') return true
      return cuts.source === 'import' ? Boolean(i.sourceJobId) : !i.sourceJobId
    })
    .filter((i) => cuts.image === 'all' || imageProvenanceOf(i, assets) === cuts.image)
}

export type CutCounts = {
  age: Record<AgeBand, number>
  source: Record<Source, number>
  image: Record<ImageCut, number>
}

/** Per option: what you would see if you picked it, holding the *other*
 * page-local cuts where they are. */
export function cutCounts(items: ContentItem[], assets: Asset[], cuts: Cuts): CutCounts {
  const count = <K extends keyof Cuts>(key: K, options: { value: Cuts[K] }[]) =>
    Object.fromEntries(
      options.map((o) => [o.value, applyCuts(items, assets, { ...cuts, [key]: o.value }).length]),
    )
  return {
    age: count('age', AGE_OPTIONS) as CutCounts['age'],
    source: count('source', SOURCE_OPTIONS) as CutCounts['source'],
    image: count('image', IMAGE_OPTIONS) as CutCounts['image'],
  }
}

export const activeCutCount = (cuts: Cuts): number =>
  [cuts.age, cuts.source, cuts.image].filter((v) => v !== 'all').length
