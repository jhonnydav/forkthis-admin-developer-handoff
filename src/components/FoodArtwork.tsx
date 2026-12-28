import { type ImgHTMLAttributes } from 'react'
import { foodArtworkClass } from './foodArtworkPolicy'

/** A bounded neutral food-photo frame. The original source and aspect ratio
 * are retained; uploaded/unknown artwork is never blended or cropped. */
export function FoodArtwork({className='',imageClassName='',src='',alt='',...props}:ImgHTMLAttributes<HTMLImageElement>&{imageClassName?:string}) {
  return <span className={`inline-flex items-center justify-center overflow-hidden bg-[#F7F7F7] ${className}`}>
    <img {...props} src={src} alt={alt} className={foodArtworkClass(src,`block h-full w-full ${imageClassName}`)}/>
  </span>
}
