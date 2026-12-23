import { publicUrl } from '../utils/publicUrl'
/* the feeds' 3D icons. 23 Dec: the originals from the Parallel Feeds file (DNpR1TQ0JnVInFG2tyIez6,
   section "Abstract" 2084:7448 — "you can take these for icons and add more"): For You, Tops,
   Kurtis, Deals, Brands, Premium, Trending, Popular near you and Women Saree. Ganesh Chaturthi and
   Friendship Day aren't in that file, so they keep the icons lifted from his live-app screenshots
   (22 Dec, Apple's subject lift). */
import forYouIcon from '../assets/home/feeds/for-you-3d.png'
import ganeshChaturthiIcon from '../assets/home/feeds/ganesh-chaturthi-3d.png'
import sareesIcon from '../assets/home/feeds/sarees-3d.png'
import trendingIcon from '../assets/home/feeds/trending-3d.png'
import friendshipDayIcon from '../assets/home/feeds/friendship-day-3d.png'
import topsIcon from '../assets/home/feeds/tops-3d.png'
import kurtisIcon from '../assets/home/feeds/kurtis-3d.png'
import dealsIcon from '../assets/home/feeds/deals-3d.png'
import brandsIcon from '../assets/home/feeds/brands-3d.png'
import premiumIcon from '../assets/home/feeds/premium-3d.png'
import popularNearYouIcon from '../assets/home/feeds/popular-near-you-3d.png'
/**
 * Home category icon nav — legacy browse chips + user-test cohort mapping.
 * Cohorts reuse the same home-cat-item visual; legacy rows kept for quick search jumps.
 */

export const CATEGORY_FALLBACK_IMG = publicUrl('/categories/Categories.png')

/** Shirt hero for Shirts cohort nav (Men.png not in public/). */
export const SEARCH_SHIRT_REFERENCE_IMG =
  'https://images.meesho.com/images/products/16896398/d92cd.jpg'

export const categoryImage = (filename) => publicUrl(`/categories/${encodeURIComponent(filename)}`)

/**
 * Meesho's category bar (Design SoT "Category Navigation 13px - rounded" 158:18092): two rows of six
 * arched tiles that scroll sideways together. Home shows it when the parallel feeds are off (the
 * "pf" variant), in place of the shop-by-category row. Each image is the tile's art composited at
 * 4x from the design's own transparent cut-outs (crop, mirror and tilt as in the design), on a
 * 64 x 62 canvas (x -4..60, y -6..56 of the 56 x 56 art box); Categories carries its own blue card,
 * so it has no arch. A tap searches the term (Categories opens the search sheet).
 */
const navImage = (slug) => publicUrl(`/categories/nav/${slug}.png`)
export const OLD_CATEGORY_NAV = [
  [
    { slug: 'categories', label: 'Categories', searchTerm: '', plain: true },
    { slug: 'kurtis', label: 'Kurtis', searchTerm: 'kurti' },
    { slug: 'western', label: 'Western...', searchTerm: 'western' },
    { slug: 'sarees', label: 'Sarees', searchTerm: 'saree' },
    { slug: 'men', label: 'Men', searchTerm: 'shirt' },
    { slug: 'electronics', label: 'Electronics', searchTerm: 'electronics' },
  ],
  [
    { slug: 'home-tex', label: 'Home Tex..', searchTerm: 'bedsheet' },
    { slug: 'jewellery', label: 'Jewellery', searchTerm: 'jewellery' },
    { slug: 'beauty', label: 'Beauty', searchTerm: 'lipstick' },
    { slug: 'footwear', label: 'Footwear', searchTerm: 'shoes' },
    { slug: 'accessories', label: 'Accessor..', searchTerm: 'accessory' },
    { slug: 'sports', label: 'Sports', searchTerm: 'sports' },
  ],
].map((row) => row.map((item) => ({ ...item, image: navImage(item.slug) })))

/** Original two-row category nav (search by term). Preserved for browse shortcuts. */
export const LEGACY_CATEGORIES_ROW1 = [
  { label: 'Categories', slug: 'categories', searchTerm: '', image: categoryImage('Categories.png') },
  { label: 'Kurtis', slug: 'kurtis', searchTerm: 'kurti', image: categoryImage('Kurti.png') },
  { label: 'Western...', slug: 'western', searchTerm: 'western', image: categoryImage('Western.png') },
  { label: 'Sarees', slug: 'sarees', searchTerm: 'saree', image: categoryImage('Saree.png') },
  { label: 'Men', slug: 'men', searchTerm: 'shirts', image: SEARCH_SHIRT_REFERENCE_IMG },
  { label: 'Home Dec..', slug: 'home-decor', searchTerm: 'water bottle', image: categoryImage('Home Tex.png') },
  { label: 'Cookers', slug: 'cookers', searchTerm: 'cooker', image: categoryImage('Home Tex.png') },
]

export const LEGACY_CATEGORIES_ROW2 = [
  { label: 'Home Tex..', slug: 'home-tex', searchTerm: 'bedsheets', image: categoryImage('Home Tex.png') },
  { label: 'Jewellery', slug: 'jewellery', searchTerm: 'jewellery', image: categoryImage('Jewellery.png') },
  { label: 'Beauty', slug: 'beauty', searchTerm: 'lipstick', image: categoryImage('Beauty.png') },
  { label: 'Footwear', slug: 'footwear', searchTerm: 'shoes', image: categoryImage('Footwear.png') },
  { label: 'Accessor..', slug: 'accessory', searchTerm: 'accessory', image: categoryImage('Accessories.png') },
  { label: 'Sports', slug: 'sports', searchTerm: 'diaper', image: categoryImage('SPorts.png') },
]

/** Six user-test cohorts — same icon nav shell, drives ?cohort= feed grouping. */
export const COHORT_NAV_ITEMS = [
  {
    cohortId: 'fashion-kurti',
    label: 'Kurtis',
    image: categoryImage('Kurti.png'),
  },
  {
    cohortId: 'fashion-shirts',
    label: 'Shirts',
    image: SEARCH_SHIRT_REFERENCE_IMG,
  },
  {
    cohortId: 'western-tags',
    label: 'Western...',
    image: categoryImage('Western.png'),
  },
  {
    cohortId: 'shoes-tags',
    label: 'Footwear',
    image: categoryImage('Footwear.png'),
  },
  {
    cohortId: 'fmcg-mall',
    label: 'Beauty',
    image: categoryImage('Beauty.png'),
  },
  {
    cohortId: 'home-decor',
    label: 'Home Dec..',
    image: categoryImage('Home Tex.png'),
  },
]

/* the old 56px tiles cut long names short; the feed tiles have room for the full ones */
const FEED_LABELS = { 'western-tags': 'Western', 'home-decor': 'Home Decor' }

/**
 * Parallel feeds — Home's sticky feed row (it replaced the category bar): "For You" is the
 * mixed feed (no cohort), then the theme feeds with their 3D icons (22 Dec, "use these 3d icons
 * for PF": For You · Ganesh Chaturthi · Sarees · Trending · Friendship Day, as in the live app).
 * Picking one swaps the feed below (cohortNavigation.js maps each to the catalogue). The
 * user-test cohort feeds (Kurtis, Shirts, Western, Footwear, Beauty, Home Decor) are kept as
 * COHORT_FEEDS for ?cohort= links, but no longer show in the row.
 */
export const PARALLEL_FEEDS = [
  { cohortId: null, label: 'For You', image: forYouIcon },
  { cohortId: 'ganesh-chaturthi', label: 'Ganesh Chaturthi', image: ganeshChaturthiIcon },
  { cohortId: 'sarees', label: 'Sarees', image: sareesIcon },
  { cohortId: 'trending', label: 'Trending', image: trendingIcon },
  { cohortId: 'friendship-day', label: 'Friendship Day', image: friendshipDayIcon },
  /* 23 Dec — "add more": the Parallel Feeds file's other feeds, in its order */
  { cohortId: 'tops', label: 'Tops', image: topsIcon },
  { cohortId: 'kurtis', label: 'Kurtis', image: kurtisIcon },
  { cohortId: 'deals', label: 'Deals', image: dealsIcon },
  { cohortId: 'brands', label: 'Brands', image: brandsIcon },
  { cohortId: 'premium', label: 'Premium', image: premiumIcon },
  { cohortId: 'popular-near-you', label: 'Popular near you', image: popularNearYouIcon },
]

/** the earlier row: one feed per user-test cohort */
export const COHORT_FEEDS = COHORT_NAV_ITEMS.map((item) => ({
  ...item,
  label: FEED_LABELS[item.cohortId] ?? item.label,
  /* a product photo on white (Shirts), not a cut-out: the tile blends its white away */
  photo: !/\.png$/i.test(item.image),
}))

/**
 * Shop-by-category row under the parallel feeds (scrolls with the page). Each opens the search
 * results for its term; the tile shows a real product photo of that category (Home picks the
 * first product of `categoryId`). Only categories the catalogue actually has.
 */
export const HOME_SUBCATEGORIES = [
  { id: 'sarees', label: 'Sarees', categoryId: 'women_saree', searchTerm: 'saree' },
  { id: 'bedsheets', label: 'Bedsheets', categoryId: 'home_bedsheets', searchTerm: 'bedsheet' },
  { id: 'bottles', label: 'Water Bottles', categoryId: 'kitchen_water_bottle', searchTerm: 'bottle' },
  { id: 'cookers', label: 'Pressure Cookers', categoryId: 'kitchen_cooker', searchTerm: 'cooker' },
  { id: 'lipsticks', label: 'Lipsticks', categoryId: 'beauty_lipstick', searchTerm: 'lipstick' },
  { id: 'diapers', label: 'Baby Diapers', categoryId: 'baby_diaper', searchTerm: 'diaper' },
  { id: 'coords', label: 'Co-ord Sets', categoryId: 'lod_top_bottom_sets', searchTerm: 'co ord' },
  { id: 'shoes', label: "Men's Shoes", categoryId: 'mens_shoes', searchTerm: 'shoe' },
]

/** Pickup regulars only: catalogue categories outside the Home row, offered as "New for you". */
export const DISCOVERY_CATEGORIES = [
  { id: 'shirts', label: "Men's Shirts", categoryId: 'mens_shirts', searchTerm: 'shirt' },
  { id: 'kurtis', label: 'Kurtis', categoryId: 'women_kurti', searchTerm: 'kurti' },
]

/** A Home category (row or discovery) by its route id, for the category landing page. */
export const findHomeCategory = (id) =>
  [...HOME_SUBCATEGORIES, ...DISCOVERY_CATEGORIES].find((c) => c.id === id) ?? null

/** Shelf section names per catalogue category (both cooker categories are one). */
export const CATEGORY_LABELS = {
  women_saree: 'Sarees',
  home_bedsheets: 'Bedsheets',
  kitchen_water_bottle: 'Water Bottles',
  kitchen_cooker: 'Pressure Cookers',
  kitchen_cooker_volume: 'Pressure Cookers',
  beauty_lipstick: 'Lipsticks',
  baby_diaper: 'Baby Diapers',
  lod_top_bottom_sets: 'Co-ord Sets',
  women_top_bottom_sets: 'Co-ord Sets',
  /* the catalogue's mens_shoes holds women's and kids' footwear too */
  mens_shoes: 'Footwear',
  mens_shirts: "Men's Shirts",
  women_kurti: 'Kurtis',
}

/** Pickup regulars' budget tiles (₹ caps on the UPI price). Each has stock: 61 / 336 / 448. */
export const BUDGET_BANDS = [299, 499, 799]
export const budgetTitle = (max) => `₹${max} & below`
