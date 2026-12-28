import type { CardIngredient, ConsumerCard, UsdaFoodItem } from './types'

type Kind = ConsumerCard['card_type']
type Totals = ConsumerCard['totals']
const nutrientKeys = ['calories', 'protein_g', 'carbs_g', 'fat_g', 'fiber_g'] as const
const rounded = (value: number) => Math.round(value * 10) / 10
const food = (name: string, calories: number, protein_g: number, carbs_g: number, fat_g: number, fiber_g: number): UsdaFoodItem =>
  ({ name, calories, protein_g, carbs_g, fat_g, fiber_g })

// Illustrative measured portions using the existing offline demo food estimates.
// Cucumber has an explicit local manual estimate, not a live nutrition lookup.
const chicken = food('Chicken breast, cooked', 165, 31, 0, 3.6, 0)
const quinoa = food('Quinoa, cooked', 120, 4.4, 21.3, 1.9, 2.8)
const potato = food('Sweet potato, baked', 90, 2, 20.7, .2, 3.3)
const greens = food('Romaine lettuce', 17, 1.2, 3.3, .3, 2.1)
const cucumber = food('Cucumber, raw (demo estimate)', 15, .65, 3.63, .11, .5)
const avocado = food('Avocado', 160, 2, 8.5, 14.7, 6.7)
const pork = food('Pork carnitas, braised shredded', 212, 26.5, .5, 11.2, 0)
const rice = food('White rice, cooked', 130, 2.7, 28.2, .3, .4)
const beans = food('Black beans, cooked', 132, 8.9, 23.7, .5, 8.7)
const cheese = food('Monterey Jack cheese, shredded', 373, 24.5, .7, 30.3, 0)
const corn = food('Roasted corn salsa', 86, 3.2, 19, 1.2, 2.7)
const tomato = food('Tomatoes (fresh salsa estimate)', 18, .9, 3.9, .2, 1.2)
const guacamole = food('Mashed avocado (guacamole estimate)', 160, 2, 8.5, 14.7, 6.7)

type Portion = readonly [UsdaFoodItem, number]
function measured(prefix: string, portions: readonly Portion[]): CardIngredient[] {
  return portions.map(([base, grams], index) => ({
    id: `${prefix}-${index + 1}`,
    name: base.name,
    grams,
    unit_label: `${grams}g`,
    calories: rounded(base.calories * grams / 100),
    protein_g: rounded(base.protein_g * grams / 100),
    carbs_g: rounded(base.carbs_g * grams / 100),
    fat_g: rounded(base.fat_g * grams / 100),
    fiber_g: rounded(base.fiber_g * grams / 100),
    base_per_100g: { ...base },
    source: 'manual',
  }))
}
function totals(ingredients: readonly CardIngredient[]): Totals {
  return Object.fromEntries(nutrientKeys.map(key => [key, rounded(ingredients.reduce((sum, item) => sum + item[key], 0))])) as Totals
}

/** Fresh, editable examples for the local demo. No real restaurant nutrition is implied. */
export function creatorDemoPreset(kind: Kind): ConsumerCard {
  if (kind === 'recipe') {
    const ingredients = measured('creator-demo-recipe', [[chicken, 120], [quinoa, 100], [potato, 90], [greens, 40], [cucumber, 50], [avocado, 40]])
    return {
      id: 'creator-demo-recipe',
      card_type: 'recipe',
      title: 'Grilled Chicken & Quinoa Bowl',
      subtitle: 'A colourful homemade bowl of grilled chicken, quinoa, roasted sweet potato, crisp greens, cucumber and avocado. Nutrition uses illustrative measured demo portions.',
      chain_or_prep: '',
      image_url: '/photos/grains-square-0.webp',
      dietary_tags: [],
      ingredients,
      steps: [
        'Bake the diced sweet potato until tender and lightly golden.',
        'Season and grill the chicken until cooked through; rest, then slice. Cook the quinoa separately.',
        'Arrange the cooked chicken, quinoa and roasted sweet potato with the greens, sliced cucumber and avocado in one bowl.',
      ],
      why_it_works: ['Prepare the cooked ingredients separately so you can weigh each portion before assembling.', 'The bowl combines chicken, quinoa and vegetables in one measured serving.'],
      goal_benefits: ['Easy to portion and assemble ahead.', 'The individual ingredients can be adjusted to suit the meal plan.'],
      totals: totals(ingredients),
      review_category: 'lunch',
      prep_minutes: 25,
    }
  }
  const ingredients = measured('creator-demo-hack', [[pork, 120], [rice, 90], [beans, 90], [cheese, 20], [corn, 45], [tomato, 70], [guacamole, 50]])
  // The comparison is another explicitly fictional serving of the same ingredients,
  // calculated using the same offline estimate method; no restaurant data is claimed.
  const exampleUsual = totals(measured('creator-demo-usual', [[pork, 120], [rice, 150], [beans, 60], [cheese, 35], [corn, 45], [tomato, 40], [guacamole, 35]]))
  return {
    id: 'creator-demo-food-hack',
    card_type: 'food_hack',
    title: 'Carnitas & Black Bean Bowl',
    subtitle: 'Fictional takeaway bowl with carnitas, black beans, rice, fresh tomato and corn salsa, cheese and guacamole. Nutrition and usual-order comparison are illustrative portion estimates, not restaurant data.',
    chain_or_prep: 'Juniper Taqueria (demo)',
    image_url: '/img/create/carnitas-bowl.webp',
    dietary_tags: [],
    ingredients,
    steps: [
      'Start with the carnitas rice bowl, keeping the example portion of carnitas unchanged.',
      'Ask for a smaller rice portion, extra black beans, extra tomato salsa and guacamole.',
      'Choose a light portion of cheese rather than extra cheese; keep the corn salsa.',
    ],
    fast_hack_order: {
      order_name: 'Carnitas rice bowl',
      additions: ['Extra black beans', 'Extra fresh tomato salsa', 'Extra guacamole'],
      removals: ['Extra rice (retain a smaller portion)', 'Extra cheese (retain a light portion)'],
      order_tip: 'Use the measured demo portions to illustrate the ordering changes; actual restaurant portions would need verification.',
      comparison: { name: 'Fictional usual bowl · estimated portions', ...exampleUsual },
    },
    why_it_works: ['Keeps the measured carnitas portion unchanged while adjusting the rice and cheese portions.', 'Extra black beans and salsa replace some of the rice in the illustrative serving.'],
    goal_benefits: ['A clearly described order with editable portions and toppings.', 'Compare two measured example bowls without implying a real restaurant nutrition claim.'],
    totals: totals(ingredients),
    review_category: 'lunch',
  }
}
