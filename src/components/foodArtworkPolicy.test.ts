import { expect,it } from 'vitest'
import { foodArtworkClass,hasWhiteFoodMatte } from './foodArtworkPolicy'
it('applies neutral matte compositing only to exact reviewed near-white food artwork paths',()=>{
 expect(hasWhiteFoodMatte('/img/food-cards-v2/01-chicken-bowl-640.webp')).toBe(true)
 expect(hasWhiteFoodMatte('/img/figma-2026-10/97568-1024.webp')).toBe(false)
 expect(hasWhiteFoodMatte('/img/create/lettuce-wrap-burger.webp')).toBe(false)
 expect(hasWhiteFoodMatte('/img/create/home-recipe-hero.webp')).toBe(false)
 expect(hasWhiteFoodMatte('/review-studio-api/photos/grains-square-0.webp')).toBe(false)
 expect(hasWhiteFoodMatte('/review-studio-api/photos/salad-square-0.webp')).toBe(false)
 expect(hasWhiteFoodMatte('/img/brand/ft-logo-640.webp')).toBe(false)
 expect(hasWhiteFoodMatte('https://unrelated.test/img/food-cards-v2/01-chicken-bowl-640.webp')).toBe(false)
 expect(foodArtworkClass('data:image/jpeg;base64,abc')).toContain('object-contain')
 expect(foodArtworkClass('data:image/jpeg;base64,abc')).not.toContain('mix-blend')
})
