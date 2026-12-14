/**
 * What the web app lets people *do* beyond browsing: log food, water, weight,
 * activity and medication, and write their own recipes (PARITY-V2 #55–#56).
 * The first population (`models/population.ts`) predates all of it, so these
 * live in their own generated dataset, joined to the same users and sessions —
 * which keeps every number the console already showed unchanged.
 */

/** The six tabs of the web app's log sheet. */
export type LogKind = 'meal' | 'macros' | 'water' | 'weight' | 'activity' | 'medication'

/** Where a logged meal came from: a fast hack, a ForkThis recipe, the user's
 * own recipe, or picked from the full list. Meals only. */
export type MealSource = 'hack' | 'recipe' | 'custom' | 'list'

export type LogEvent = {
  id: string
  userId: string
  /** The visit it happened in, so Track shows up in feature usage. */
  sessionId: string
  at: string // ISO datetime
  kind: LogKind
  source?: MealSource
}

/** What a person did with custom recipes. Deliberately carries no recipe
 * text, title or ingredient: the admin only ever sees counts and cuisines
 * (requirements CR-23, "never an individual user's recipe"). */
export type CustomRecipeAction = 'created' | 'made_my_version' | 'saved_from_meal'

export type CustomRecipeEvent = {
  id: string
  userId: string
  at: string
  action: CustomRecipeAction
  cuisine: string
}

export type Tracking = {
  seed: number
  generatedAt: string
  logs: LogEvent[]
  customRecipes: CustomRecipeEvent[]
}
