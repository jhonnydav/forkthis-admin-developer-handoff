import { FoodArtwork } from "./FoodArtwork";
import { useState, type CSSProperties } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppIcons } from '@/theme/icons'
import { useAssetUrl } from '@/lib/useAssetUrl'
import { Skeleton } from '@/components/ui/Feedback'

/**
 * Every image in the admin console goes through here (design-qa #6 bans a
 * bare `<img>`). Two reference forms:
 *
 * - a **path** into `app-web`'s built images (`/img/food-cards-v2/01-…`),
 *   vendored into this workspace's `public/img/` so the same reference
 *   resolves in both apps — an asset removed from one and not the other
 *   still degrades to the placeholder instead of a broken-image glyph or a
 *   silent blank cell;
 * - an **`asset:` reference** to a generated image held in this browser.
 *
 * The branch lives in `useAssetUrl` and the parse in `models/asset.ts` — one
 * place each, so a third form later is one change rather than a hunt.
 */
export function AppImage({
  src,
  alt,
  className,
  style,
  foodArtwork = false,
}: {
  src: string
  alt: string
  className?: string
  style?: CSSProperties
  foodArtwork?: boolean
}) {
  const { url, loading, missing } = useAssetUrl(src)
  /**
   * Which URL failed to load, not a bare boolean.
   *
   * A boolean would stay true after `src` changed, hiding the next image
   * too; comparing the URL lets the state reset itself without an effect
   * watching props. This fallback is the component's original reason for
   * existing — an `app-web` path that this workspace does not vendor must
   * degrade to the placeholder, never to a broken-image glyph.
   */
  const [failedUrl, setFailedUrl] = useState<string | null>(null)

  if (loading) {
    return <Skeleton style={style} className={`animate-pulse ${foodArtwork?'bg-[#F7F7F7]':'bg-background-warm'} ${className ?? ''}`} />
  }

  const broken = !url || missing || failedUrl === url

  if (broken) {
    return (
      <div
        role="img"
        aria-label={missing ? `${alt} — image data missing` : alt}
        title={missing ? 'The stored image for this item could not be found.' : undefined}
        style={style}
        className={`flex items-center justify-center ${foodArtwork?'bg-[#F7F7F7]':'bg-background-warm'} ${className ?? ''}`}
      >
        <HugeiconsIcon icon={AppIcons.recipe} size={16} strokeWidth={1.6} />
      </div>
    )
  }

  if(foodArtwork)return <FoodArtwork src={url} alt={alt} className={className} style={style} loading="lazy" onError={()=>setFailedUrl(url)}/>
  return (
    <img
      src={url}
      alt={alt}
      className={className}
      style={style}
      loading="lazy"
      onError={() => setFailedUrl(url)}
    />
  )
}
