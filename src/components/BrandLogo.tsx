import { AppImage } from '@/components/AppImage'

/**
 * The ForkThis! logo (the supplied logo suite, as used in the web app). The
 * artwork carries its own navy and orange; the box keeps its 640 by 473
 * proportion so nothing shifts while it loads.
 */
export function BrandLogo({ height = 68 }: { height?: number }) {
  return (
    <AppImage
      src="/img/brand/ft-logo-640.webp"
      alt="ForkThis!"
      className="block object-contain"
      style={{ height, width: Math.round((height * 640) / 473) }}
    />
  )
}
