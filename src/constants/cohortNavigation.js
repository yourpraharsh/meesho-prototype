/** URL params for cohort user-test navigation. */
export const COHORT_PARAM = 'cohort'
export const COHORT_TAG_PARAM = 'tag'

/** Minimum PLP products per cohort variant (user-test scroll depth). */
export const MIN_COHORT_PRODUCTS = 50

/** No cohort param — interleaved mixed feed; no nav chip selected. */
export const MIXED_COHORT_ID = null

/** @typedef {'speed' | 'price' | 'quality' | 'fast' | 'buy-now'} CohortTagId */

/** @typedef {{ id: string, label: string, categoryIds: string[], tags: CohortTagId[] | null, description?: string, sort?: 'popular' | 'discount' | 'price-high' | 'rating' }} CohortDef */

/** @typedef {{ id: CohortTagId, label: string }} CohortTagDef */

export const COHORT_TAGS = /** @type {Record<CohortTagId, CohortTagDef>} */ ({
  speed: { id: 'speed', label: 'Speed related tags' },
  price: { id: 'price', label: 'Price related tags' },
  quality: { id: 'quality', label: 'Quality related tags' },
  fast: { id: 'fast', label: 'Fast tags' },
  'buy-now': { id: 'buy-now', label: 'Buy Now' },
})

/**
 * Six user-test cohorts — each maps to one or more catalog categoryIds.
 * Pools smaller than 50 are expanded by stable cycling in cohortFeed.js.
 */
/** every catalogue category (the all-category feeds: Deals, Popular near you) */
const ALL_CATEGORY_IDS = [
  'mens_shirts',
  'kitchen_water_bottle',
  'mens_shoes',
  'beauty_lipstick',
  'baby_diaper',
  'women_kurti',
  'women_saree',
  'home_bedsheets',
  'kitchen_cooker',
  'kitchen_cooker_volume',
  'lod_top_bottom_sets',
]

export const COHORTS = /** @type {CohortDef[]} */ ([
  {
    id: 'fashion-kurti',
    label: 'Fashion - Kurti',
    categoryIds: ['women_kurti'],
    tags: null,
  },
  {
    id: 'fashion-shirts',
    label: 'Fashion - Shirts',
    categoryIds: ['mens_shirts'],
    tags: null,
  },
  {
    id: 'western-tags',
    label: 'WESTERN wear With tags',
    categoryIds: ['lod_top_bottom_sets'],
    tags: null,
  },
  {
    id: 'shoes-tags',
    label: 'Shoes with tags',
    categoryIds: ['mens_shoes'],
    tags: null,
  },
  {
    id: 'fmcg-mall',
    label: 'Diapers, shampoo - Mall & non Mall',
    categoryIds: ['baby_diaper', 'beauty_lipstick'],
    tags: null,
    description: 'FMCG — Mall-eligible beauty + diapers',
  },
  {
    id: 'home-decor',
    label: 'Home Decor - bottles & cookers',
    categoryIds: [
      'kitchen_water_bottle',
      'kitchen_cooker',
      'kitchen_cooker_volume',
    ],
    tags: null,
    description: 'Bottles and cookers grouped as Home Decor',
  },
  /* 22 Dec: the parallel-feed row's theme feeds, with their 3D icons ("use these 3d icons for
     PF"; he picked the screenshot's feeds: For You · Ganesh Chaturthi · Sarees · Trending ·
     Friendship Day). The catalogue has no pooja or gift items, so each draws on what it has. */
  {
    id: 'ganesh-chaturthi',
    label: 'Ganesh Chaturthi',
    categoryIds: ['women_saree', 'women_kurti', 'home_bedsheets', 'kitchen_cooker', 'kitchen_cooker_volume'],
    tags: null,
    description: 'Festive wear and the home for the festival',
  },
  {
    id: 'sarees',
    label: 'Sarees',
    categoryIds: ['women_saree'],
    tags: null,
  },
  {
    id: 'trending',
    label: 'Trending',
    categoryIds: [
      'mens_shirts',
      'kitchen_water_bottle',
      'mens_shoes',
      'beauty_lipstick',
      'baby_diaper',
      'women_kurti',
      'women_saree',
      'home_bedsheets',
      'kitchen_cooker',
      'kitchen_cooker_volume',
      'lod_top_bottom_sets',
    ],
    tags: null,
    sort: 'popular',
    description: 'Every category, the most-reviewed first',
  },
  {
    id: 'friendship-day',
    label: 'Friendship Day',
    categoryIds: ['kitchen_water_bottle', 'beauty_lipstick', 'mens_shirts', 'mens_shoes'],
    tags: null,
    description: 'Things to gift a friend',
  },
  /* 23 Dec: more feeds from the Parallel Feeds file ("add more"), each drawn from what the
     catalogue has */
  {
    id: 'tops',
    label: 'Tops',
    categoryIds: ['lod_top_bottom_sets', 'women_kurti'],
    tags: null,
    description: 'Tops, co-ord sets and kurtis',
  },
  {
    id: 'kurtis',
    label: 'Kurtis',
    categoryIds: ['women_kurti'],
    tags: null,
  },
  {
    id: 'deals',
    label: 'Deals',
    categoryIds: ALL_CATEGORY_IDS,
    tags: null,
    sort: 'discount',
    description: 'Every category, the biggest discount first',
  },
  {
    id: 'brands',
    label: 'Brands',
    categoryIds: ['beauty_lipstick', 'beauty_shampoo', 'beauty_hair_oil', 'baby_diaper'],
    tags: null,
    description: 'Branded beauty and baby care (the Mall categories)',
  },
  {
    id: 'premium',
    label: 'Premium',
    categoryIds: ['women_saree', 'lod_top_bottom_sets', 'women_kurti', 'mens_shirts', 'mens_shoes'],
    tags: null,
    sort: 'price-high',
    description: 'Fashion, the higher-priced first',
  },
  {
    id: 'popular-near-you',
    label: 'Popular near you',
    categoryIds: ALL_CATEGORY_IDS,
    tags: null,
    sort: 'rating',
    description: 'Every category, the best rated first',
  },
])

const COHORT_BY_ID = new Map(COHORTS.map((c) => [c.id, c]))

/** Old cohort URLs still resolve after renames. */
export const LEGACY_COHORT_ALIASES = /** @type {Record<string, string>} */ ({
  electronics: 'home-decor',
})

export function resolveCohortId(raw) {
  if (!raw) return null
  const id = LEGACY_COHORT_ALIASES[raw] ?? raw
  return isValidCohortId(id) ? id : null
}

export function isValidCohortId(id) {
  return COHORT_BY_ID.has(id)
}

export function isMixedCohort(id) {
  return id == null
}

export function getCohortById(id) {
  if (isMixedCohort(id)) return null
  return COHORT_BY_ID.get(id) ?? null
}

export function isValidCohortTag(tagId, cohort) {
  if (!tagId || !cohort?.tags?.length) return false
  return cohort.tags.includes(tagId)
}
