import { Link, useSearchParams } from 'react-router-dom'
import { attachImageToDraft, editorPathFor } from '@/lib/attachImage'
import { titleFor } from '@/lib/contentDisplay'
import type { ContentItem } from '@/models/content'
import { useContentItems } from '@/state/contentStore'
import { ConceptShelf } from './ConceptShelf'
import { ImageGenerator } from './ImageGenerator'

type Dish = Exclude<ContentItem, { kind: 'restaurant' }>

/** `/images/generate`: the same generator as the creator's Image step, as its own page. */
export function ImageGeneratorPage() {
  const [params] = useSearchParams()
  const items = useContentItems()
  const dish = items.find((item): item is Dish => item.kind !== 'restaurant' && item.id === params.get('item'))
  return <div className="mx-auto grid max-w-6xl gap-5 pb-12">
    <div>
      <Link to={dish ? editorPathFor(dish) + '?step=photo' : '/content/recipes'} className="text-sm font-semibold text-primary hover:underline">← {dish ? 'Back to ' + (titleFor(dish) || 'the dish') : 'Content'}</Link>
      <h1 className="mt-2 text-2xl font-bold text-brand-navy">Generate images</h1>
      <p className="mt-1 text-sm text-text-secondary">Make four image options for a dish, pick one, and ask for targeted edits.</p>
    </div>
    <ImageGenerator lockedItem={dish} onUse={(ref, picked) => picked ? attachImageToDraft(picked.id, ref, picked.updatedAt) : undefined} />
    <ConceptShelf />
  </div>
}
