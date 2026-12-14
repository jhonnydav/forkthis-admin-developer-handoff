import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { AppImage } from '@/components/AppImage'
import { Notice, EmptyState } from '@/components/ui/Feedback'
import { KIND_ROUTE, titleFor } from '@/lib/contentDisplay'
import type { ContentItem } from '@/models/content'
import { ImageGenerator } from '@/screens/images/ImageGenerator'
import { dispatchContent, getContentItems, useContentItems } from '@/state/contentStore'
import { markStudioReview } from '@/state/studioReviews'

type Dish = Exclude<ContentItem, { kind: 'restaurant' }>

export function SimpleStudio() {
  const { dishId } = useParams()
  const [params] = useSearchParams()
  const items = useContentItems()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const dish = items.find((item): item is Dish => item.kind !== 'restaurant' && item.id === dishId)
  if (!dish) return <EmptyState title="Dish not found" description="This dish may have been removed." actions={<Link to="/studio">Back to image catalogue</Link>} />
  const back = params.get('from') === 'creator' ? `/create/${KIND_ROUTE[dish.kind]}/${encodeURIComponent(dish.id)}?step=photo` : '/studio'
  function usePhoto(ref: string) {
    const latest = getContentItems().find((item): item is Dish => item.kind !== 'restaurant' && item.id === dish?.id)
    if (!latest) { setError('This dish is no longer available.'); return }
    if (latest.status !== 'draft') { setError('This item is no longer a draft. Open the content editor to manage it.'); return }
    try {
      dispatchContent({ type: 'save', item: { ...latest, updatedAt: new Date().toISOString(), payload: { ...latest.payload, image: ref } } as Dish })
      markStudioReview(latest.id, { approvedAssetId: undefined, inReview: true })
      setError('')
      setMessage('Photo added to this dish. It still needs review.')
    } catch {
      setError('Could not add this photo. Please try again.')
    }
  }
  return <div className="mx-auto grid max-w-5xl gap-6 pb-12">
    <Link to={back} className="w-fit text-sm font-semibold text-primary hover:underline">← {params.get('from') === 'creator' ? 'Back to draft' : 'Image catalogue'}</Link>
    <header className="rounded-2xl bg-[#173a2c] px-6 py-5"><p className="text-sm text-[#d0e4d7]">Image for {dish.kind === 'hack' ? 'fast hack' : 'recipe'}</p><h1 className="mt-1 text-3xl font-bold text-white">{titleFor(dish) || 'Untitled dish'}</h1><p className="mt-2 text-sm text-[#d0e4d7]">Choose a photo from your library, or open Image Studio to create one.</p><Link to={`/studio/advanced/${encodeURIComponent(dish.id)}${params.get('from') === 'creator' ? '?from=creator' : ''}`} className="mt-3 inline-block rounded-lg bg-white px-3 py-2 text-sm font-semibold text-[#245b43]">Open Image Studio</Link></header>
    {error && <Notice tone="error">{error}</Notice>}
    {message && <Notice tone="success">{message}</Notice>}
    <div className="grid items-start gap-6 md:grid-cols-2">
      <section aria-labelledby="current-photo"><h2 id="current-photo" className="mb-3 text-base font-semibold text-text-primary">Current photo</h2>
        {dish.payload.image ? <AppImage src={dish.payload.image} alt={titleFor(dish)} className="aspect-[4/3] w-full rounded-xl object-cover" /> : <div className="flex aspect-[4/3] items-center justify-center rounded-xl bg-background-warm text-sm text-text-secondary">No photo selected yet</div>}
      </section>
      {dish.status === 'draft' ? <ImageGenerator lockedItem={dish} onUse={usePhoto} /> : <div className="rounded-xl border border-border-default bg-surface-card p-5"><h2 className="font-semibold text-text-primary">This item is {dish.status === 'in_review' ? 'in review' : dish.status}</h2><p className="mt-2 text-sm text-text-secondary">Open the content editor to manage changes to this item.</p><Link className="mt-3 inline-block text-sm font-semibold text-primary underline" to={`/content/${KIND_ROUTE[dish.kind]}/${encodeURIComponent(dish.id)}`}>Open content editor</Link></div>}
    </div>
  </div>
}
