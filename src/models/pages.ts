/**
 * Which part of the app people spend a visit in.
 *
 * The first population records only that a visit happened and how long it
 * lasted. This dataset splits each visit across the main pages of the
 * consumer app (`app-web/src/router.tsx`), so the console can answer which
 * areas people use and where their time goes. It is sample data, joined to
 * the existing sessions, and never changes them.
 *
 * Production needs one event for this, `page_view`: the page key, the session
 * id, and the seconds until the next page or the end of the visit. Nothing
 * about an individual dish or person beyond the session's own user id.
 */

export const APP_PAGES = ['home', 'hackthis', 'cookthis', 'trackthis', 'search', 'assistant', 'saved'] as const
export type AppPage = (typeof APP_PAGES)[number]

/** Names as the app shows them. */
export const PAGE_LABEL: Record<AppPage, string> = {
  home: 'Home',
  hackthis: 'HackThis (fast hacks)',
  cookthis: 'CookThis (recipes)',
  trackthis: 'TrackThis (logging)',
  search: 'Search',
  assistant: 'Assistant',
  saved: 'Saved',
}

/** One stay on a page inside a visit: `[sessionId, page, seconds]`. */
export type PageVisit = readonly [sessionId: string, page: AppPage, seconds: number]

export type PageViews = {
  seed: number
  generatedAt: string
  visits: PageVisit[]
}
