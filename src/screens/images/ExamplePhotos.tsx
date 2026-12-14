import { useState } from 'react'
import { AppImage } from '@/components/AppImage'
import { Button, Field, LiveMessage, Select } from '@/components/ui'
import { Notice } from '@/components/ui/Feedback'
import { titleFor } from '@/lib/contentDisplay'
import { tagsForItem } from '@/lib/generationSlots'
import { assetRef } from '@/models/asset'
import type { ContentItem } from '@/models/content'
import { addAsset } from '@/state/assetStore'
import { useContentItems } from '@/state/contentStore'

type Dish = Exclude<ContentItem, { kind: 'restaurant' }>

/**
 * Existing catalogue photos, offered when no image service is connected.
 *
 * They are examples, not images made for this dish, and say so. The reader
 * picks the closest match, optionally crops it to a square, and uses it.
 */
export function ExamplePhotos({ dish, hint, onUse }: { dish: Dish; hint: string; onUse: (ref: string) => void }) {
  const content = useContentItems()
  const [selected, setSelected] = useState('')
  const [crop, setCrop] = useState<'original' | 'square'>('original')
  const [showAll, setShowAll] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const name = titleFor(dish).trim()
  const words = `${name} ${dish.payload.description}`.toLocaleLowerCase().match(/[a-z0-9]+/g) ?? []
  const score = (title: string) => words.filter(word => word.length > 2 && title.toLocaleLowerCase().includes(word)).length
  const photos = [...new Map(content.flatMap(candidate => {
    const src = candidate.payload.image
    return candidate.kind !== 'restaurant' && src?.startsWith('/img/') ? [[src, { src, title: titleFor(candidate), id: candidate.id }] as const] : []
  })).values()].sort((a, b) => Number(b.id === dish.id) - Number(a.id === dish.id) || score(b.title) - score(a.title)).slice(0, 12)

  async function use() {
    if (!selected || busy) return
    if (crop === 'original') { onUse(selected); return }
    setBusy(true)
    setError('')
    try {
      const image = new Image()
      image.src = /\.(?:webp|png|jpe?g|avif)$/i.test(selected) ? selected : `${selected}-1024.webp`
      await image.decode()
      const side = Math.min(image.naturalWidth, image.naturalHeight)
      if (!side) throw new Error('Image is empty')
      const canvas = document.createElement('canvas')
      canvas.width = side
      canvas.height = side
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Image editing is unavailable')
      context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, side, side)
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
      if (!blob) throw new Error('Image could not be saved')
      const id = `asset_${crypto.randomUUID()}`
      await addAsset({ id, state: 'library', alt: photos.find(photo => photo.src === selected)?.title || name, mime: blob.type, width: side, height: side, bytes: blob.size, imageSource: { kind: 'path' }, tags: tagsForItem(dish), createdAt: new Date().toISOString(), createdBy: dish.author }, blob)
      onUse(assetRef(id))
    } catch {
      setError('Could not crop this photo. Try again or use the original.')
    } finally { setBusy(false) }
  }

  return <section className="ig-block" aria-labelledby="ig-examples-title">
    <div><h3 id="ig-examples-title">Example photos</h3><p>{hint}</p></div>
    {photos.length ? <div className="ig-grid" role="group" aria-label="Example food photos">
      {(showAll ? photos : photos.slice(0, 4)).map(photo => <Button variant="plain" type="button" key={photo.src} aria-pressed={selected === photo.src} onClick={() => setSelected(photo.src)} className="ig-option">
        <AppImage src={photo.src} alt="" className="ig-thumb" /><span>{photo.title}</span>
      </Button>)}
    </div> : <p className="ig-muted">No example photos are available. Upload or choose one from the library.</p>}
    {photos.length > 4 && <div><Button variant="ghost" size="sm" onClick={() => setShowAll(!showAll)} aria-expanded={showAll}>{showAll ? 'Show fewer photos' : 'Show more photos'}</Button></div>}
    {selected && <div className="ig-use">
      <AppImage src={selected} alt={photos.find(photo => photo.src === selected)?.title || name} className={(crop === 'square' ? 'aspect-square' : 'aspect-[4/3]') + ' ig-preview'} />
      <Field label="Crop"><Select value={crop} onChange={event => setCrop(event.target.value as 'original' | 'square')} disabled={busy}><option value="original">Original</option><option value="square">Square</option></Select></Field>
      <div><Button loading={busy} onClick={() => void use()}>Use selected photo</Button></div>
    </div>}
    {busy && <LiveMessage as="p" role="status" className="ig-muted">Working on the photo…</LiveMessage>}
    {error && <Notice tone="error">{error}</Notice>}
  </section>
}
