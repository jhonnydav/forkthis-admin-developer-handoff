import type { ContentItem } from '@/models/content'
import { dispatchContent, getContentItems } from '@/state/contentStore'
import { getSettings } from '@/state/settingsStore'
import { cardPhotoUrl } from './cardPhoto'
import { API_BASE, type ConsumerCard } from './types'

export const studioReviewId = (id: string) => 'studio-card:' + id
export function makeReviewItem(card: ConsumerCard, prior?: ContentItem, now = new Date().toISOString()): ContentItem {
  const id = studioReviewId(card.id)
  const base = { id, ...(prior?.localQaProjection ? {localQaProjection:prior.localQaProjection} : {}), status: 'draft' as const, studioCardId: card.id, studioSnapshot: { ingredients: card.ingredients, totals: card.totals, dietary_tags: card.dietary_tags, why_it_works: card.why_it_works, goal_benefits: card.goal_benefits, fast_hack_order: card.fast_hack_order }, author: prior?.author ?? 'Local Admin', createdAt: prior?.createdAt ?? now, updatedAt: now }
  const p = {
    id, title: card.title, description: card.subtitle, image: cardPhotoUrl(card.image_url, API_BASE),
    calories: card.totals.calories, protein: card.totals.protein_g, carbs: card.totals.carbs_g, fat: card.totals.fat_g,
    filterTags: [...card.dietary_tags], category: card.review_category ?? getSettings().defaultCategory,
  }
  if (card.card_type === 'recipe') return { ...base, kind: 'recipe', payload: {
    ...p, time: card.prep_minutes ? card.prep_minutes + 'min' : '', difficulty: card.difficulty ?? (prior?.kind === 'recipe' ? prior.payload.difficulty : ''),
    ingredients: card.ingredients.map(item => item.name + ' · ' + (item.unit_label || item.grams + 'g')), steps: card.steps,
  }}
  const order = card.fast_hack_order
  return { ...base, kind: 'hack', payload: {
    ...p, restaurant: card.chain_or_prep, tag: card.dietary_tags[0] ?? '', dietTag: card.dietary_tags[1] ?? '',
    distanceMi: 0, etaMinutes: 0, rating: 0, orderScript: [...card.steps], proTip: order?.order_tip ?? '',
    goalBenefits: card.goal_benefits ?? [], whyItWorks: card.why_it_works ?? [],
    comparisonName: order?.comparison?.name ?? '', comparisonCalories: order?.comparison?.calories ?? 0,
    comparisonProtein: order?.comparison?.protein_g ?? 0, orderBase: order?.order_name,
  }}
}
export function queueStudioCard(card: ConsumerCard, send: boolean) {
  // Only the localhost demo calls this bridge. Published and reviewed content
  // is not silently overwritten by an edit to a Studio card.
  const prior = getContentItems().find(item => item.id === studioReviewId(card.id))
  if (prior && prior.status !== 'draft') throw new Error('This item is already in the review workflow. Return it to draft before editing.')
  const item = makeReviewItem(card, prior)
  dispatchContent({ type: 'save', item })
  if (send) dispatchContent({ type: 'submit', id: item.id })
  return item.id
}
export function canEditStudioCard(id: string | null): boolean {
  if (!id) return true
  const prior = getContentItems().find(item => item.id === studioReviewId(id))
  return !prior || prior.status === 'draft'
}
