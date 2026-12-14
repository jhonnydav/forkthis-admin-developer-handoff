import { restaurantNameFor, titleFor } from '@/lib/contentDisplay'
import type { DishFacts } from '@/lib/photoBrief'
import { restaurantStyleFor } from '@/lib/imageRequest'
import type { ContentItem } from '@/models/content'

/** What the photo rules may assume about a saved dish. */
export function dishFactsFor(dish: Exclude<ContentItem, { kind: 'restaurant' }>): DishFacts {
  return {
    name: titleFor(dish).trim(),
    ingredients: (dish.kind === 'recipe' ? dish.payload.ingredients : dish.payload.orderScript).map(line => line.toLowerCase()),
    camera: dish.kind === 'hack' ? 'eye_level' : 'overhead',
    hasPackagingReference: !!restaurantStyleFor(restaurantNameFor(dish) ?? ''),
  }
}
