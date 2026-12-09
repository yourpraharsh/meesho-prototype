/**
 * Home's post-order bottom bars (one at a time, above the bottom nav / glass tab bar):
 *   rate      — rate a delivered order: five stars, Very Bad … Very Good
 *   refund    — "₹N Refund Successful · Added to Google Pay"
 *   reached   — "Reached <store> · Go to store and pickup now"
 *   lastday   — "Last day to pickup order · Order is at <store>"
 *   pricedrop — "Price dropped on N things you saved" (Pickup regulars only)
 *
 * New shoppers see a bar only through the demo switch. Pickup regulars (isRetainedUser) get one
 * from their history automatically, in RETAINED_ORDER; closing it shows the next one on the next
 * Home visit (closed bars are a per-tab set).
 *
 * Demo switch: ?homeBar=rate|refund|reached|lastday|pricedrop shows that bar until it is closed
 * (it outranks the out-for-delivery bar and a regular's automatic bars); ?homeBar=none turns every
 * bar off for the tab session; ?homeBar=auto clears both, so a regular's bars start over.
 */
import { getOrderById, getOrdersForListing, getRetainedSampleOrders, getUniqueFeedProducts, updateOrder } from './orders'
import { DELIVERY_TYPE, getPickupStores } from './deliveryTypes'
import { IS_DUO_COVER } from './duoCoverEmbed'
import { getFeedPriceVariant } from './feedPrice'
import { OPEN_GATE_EVENT } from './testPincode'
import {
  collectedOrder,
  getPriceDrops,
  getRetainedProfile,
  getWaitingParcel,
  isRetainedUser,
  shelfUrl,
  usualSizePrice,
} from './retained'
import { getProductById } from '../data/products'
import { getHeroImageForProduct } from '../data/categoryProductImages'

export const HOME_BAR_KINDS = ['rate', 'refund', 'reached', 'lastday', 'pricedrop']
/* a Pickup regular's automatic bars, most urgent first */
const RETAINED_ORDER = ['lastday', 'reached', 'refund', 'rate', 'pricedrop']

const KIND_KEY = 'meesho-home-bar'
const DISMISSED_KEY = 'meesho-home-bar-dismissed'
export const HOME_BAR_STORAGE_KEYS = [KIND_KEY, DISMISSED_KEY]
const OFF = 'none'

/* read only: the wishlist and the ids retained.js seeded into it */
const WISHLIST_KEY = 'shopx-wishlist'
const WISHLIST_SEED_KEY = 'meesho-retained-wishlist-seed'

const read = (key) => {
  try {
    return window.sessionStorage.getItem(key)
  } catch {
    return null
  }
}

const write = (key, value) => {
  try {
    if (value == null) window.sessionStorage.removeItem(key)
    else window.sessionStorage.setItem(key, value)
  } catch {
    /* storage unavailable: the bar just won't persist */
  }
}

const readLocalJson = (key) => {
  try {
    return JSON.parse(window.localStorage.getItem(key))
  } catch {
    return null
  }
}

/** Kinds closed in this tab (older sessions stored a single kind). */
function readDismissed() {
  const raw = read(DISMISSED_KEY)
  if (!raw) return new Set()
  try {
    const list = JSON.parse(raw)
    if (Array.isArray(list)) return new Set(list)
  } catch {
    /* a single kind */
  }
  return new Set([raw])
}

const writeDismissed = (set) => write(DISMISSED_KEY, set.size ? JSON.stringify([...set]) : null)

/* The URL switch is read once per page load and then taken out of the address bar, so neither
   coming back to Home nor a reload brings back a bar that was closed. (Not in the Duo cover
   copy, which only mirrors the live app.) */
if (typeof window !== 'undefined' && !IS_DUO_COVER) {
  const url = new URL(window.location.href)
  const asked = url.searchParams.get('homeBar')
  if (HOME_BAR_KINDS.includes(asked)) {
    write(KIND_KEY, asked)
    const dismissed = readDismissed()
    dismissed.delete(asked)
    writeDismissed(dismissed)
  } else if (asked === 'none' || asked === 'off') {
    write(KIND_KEY, OFF)
  } else if (asked === 'auto') {
    write(KIND_KEY, null)
    write(DISMISSED_KEY, null)
  }
  if (asked != null) {
    url.searchParams.delete('homeBar')
    window.history.replaceState(window.history.state, '', url)
  }

  /* a new participant starts their automatic bars over (a closed demo bar stays closed) */
  window.addEventListener(OPEN_GATE_EVENT, () => {
    const forced = read(KIND_KEY)
    writeDismissed(readDismissed().has(forced) ? new Set([forced]) : new Set())
  })
}

/* the order page's pickup status for each pickup bar (OrderDetails reads order.pickupStage) */
const PICKUP_STAGE = { reached: 'at-store', lastday: 'last-day' }

/* which order each bar talks about. A pickup bar takes a pickup order if there is one, else a
   sample (which it turns into one): never a home-delivery order the participant placed. */
function orderFor(kind, orders) {
  if (PICKUP_STAGE[kind]) {
    return (
      orders.find((o) => o.deliveryTypeId === DELIVERY_TYPE.PICKUP) ??
      orders.find((o) => o.sample) ??
      orders[0]
    )
  }
  if (kind === 'refund') return orders[2] ?? orders[0]
  return orders[1] ?? orders[0] /* rate */
}

/* A new shopper's demo bar (unchanged). */
function demoBar(kind) {
  let order = orderFor(kind, getOrdersForListing())
  if (!order) return null
  const stores = getPickupStores()
  let store = stores.find((s) => s.id === order.storeId) ?? stores[0]
  /* A pickup bar's View must open a pickup order sitting at that store: when the session has
     none, the sample it talks about becomes one (its order page and the orders list follow). */
  const stage = PICKUP_STAGE[kind]
  const convertible = order.deliveryTypeId === DELIVERY_TYPE.PICKUP || order.sample
  if (stage && convertible && (order.deliveryTypeId !== DELIVERY_TYPE.PICKUP || order.pickupStage !== stage)) {
    updateOrder(order.id, {
      deliveryTypeId: DELIVERY_TYPE.PICKUP,
      storeId: order.storeId ?? store?.id,
      pickupStage: stage,
    })
    order = getOrderById(order.id) ?? order
    store = stores.find((s) => s.id === order.storeId) ?? store
  }
  return {
    kind,
    order,
    storeName: order.storeName ?? store?.name ?? 'the store',
    amount: Math.round(Number(order.payable) || 0),
  }
}

const storeNameOf = (order) =>
  order.storeName ?? getPickupStores().find((s) => s.id === order.storeId)?.name ?? 'the store'

const barFor = (kind, order, amount = order.payable) => ({
  kind,
  order,
  storeName: storeNameOf(order),
  amount: Math.round(Number(amount) || 0),
})

/* A Pickup regular's bar from their history, or null when it doesn't apply. A forced (demo) pickup
   bar puts their parcel at that stage, as the demo bars always have. */
function retainedBar(kind, forced) {
  if (PICKUP_STAGE[kind]) {
    const stage = PICKUP_STAGE[kind]
    let parcel = getWaitingParcel()
    if (forced) {
      parcel = parcel ?? getOrderById(getRetainedSampleOrders()[0]?.id)
      if (!parcel) return null
      if (parcel.pickupStage !== stage && !(kind === 'reached' && parcel.holdExtended)) {
        updateOrder(parcel.id, { pickupStage: stage })
        parcel = getOrderById(parcel.id) ?? parcel
      }
      return barFor(kind, parcel)
    }
    if (!parcel) return null
    /* a parcel held for a new order isn't on its last day: it shows as reached (held) */
    if (kind === 'lastday' && (parcel.pickupStage !== 'last-day' || parcel.holdExtended)) return null
    if (kind === 'reached' && parcel.pickupStage !== 'at-store' && !parcel.holdExtended) return null
    return barFor(kind, parcel)
  }
  if (kind === 'refund') {
    const order = getOrdersForListing().find((o) => o.refunded)
    return order ? barFor(kind, order, order.refundAmount ?? order.payable) : null
  }
  if (kind === 'rate') {
    const order = collectedOrder()
    return order ? barFor(kind, order) : null
  }
  return null
}

function priceDropBar() {
  const drops = savedPriceDrops()
  if (!drops.length) return null
  return { kind: 'pricedrop', order: null, storeName: '', amount: drops[0].price }
}

function buildBar(kind, forced) {
  if (kind === 'pricedrop') return priceDropBar()
  return isRetainedUser() ? retainedBar(kind, forced) : demoBar(kind)
}

/** The bar to show on Home now: { kind, order, storeName, amount } or null. */
export function getHomeBar() {
  const forced = read(KIND_KEY)
  if (forced === OFF) return null
  const dismissed = readDismissed()
  if (HOME_BAR_KINDS.includes(forced) && !dismissed.has(forced)) {
    const bar = buildBar(forced, true)
    if (bar) return bar
  }
  if (!isRetainedUser()) return null
  /* the feed-price demos (roll / banner / toggle) keep Home clear: no automatic bottom bars */
  if (getFeedPriceVariant() !== 'off') return null
  for (const kind of RETAINED_ORDER) {
    if (dismissed.has(kind)) continue
    const bar = buildBar(kind, false)
    if (bar) return bar
  }
  return null
}

/** Close a bar for this tab session (a Pickup regular's next bar shows on the next Home visit). */
export function dismissHomeBar(kind) {
  const dismissed = readDismissed()
  dismissed.add(kind)
  writeDismissed(dismissed)
}

/* ---------- what a Pickup regular's bars add ---------- */

/* the shopper's word for a category: singular, plural */
const CATEGORY_NOUNS = {
  lod_top_bottom_sets: ['set', 'sets'],
  women_top_bottom_sets: ['set', 'sets'],
  women_kurti: ['kurti', 'kurtis'],
  women_saree: ['saree', 'sarees'],
  mens_shirts: ['shirt', 'shirts'],
  mens_shoes: ['pair of shoes', 'shoes'],
  kitchen_water_bottle: ['bottle', 'bottles'],
  kitchen_cooker: ['cooker', 'cookers'],
  kitchen_cooker_volume: ['cooker', 'cookers'],
  beauty_lipstick: ['lipstick', 'lipsticks'],
  home_bedsheets: ['bedsheet', 'bedsheets'],
  baby_diaper: ['diaper pack', 'diaper packs'],
}

const nounFor = (categoryId, plural = false) => (CATEGORY_NOUNS[categoryId] ?? ['product', 'products'])[plural ? 1 : 0]
const withArticle = (noun) => `${/^[aeiou]/i.test(noun) ? 'an' : 'a'} ${noun}`

/* what goes with an order, by its category (this catalogue has no women's footwear or jewellery) */
const GOES_WITH = {
  lod_top_bottom_sets: ['beauty_lipstick'],
  women_top_bottom_sets: ['beauty_lipstick'],
  women_kurti: ['beauty_lipstick'],
  women_saree: ['beauty_lipstick'],
  mens_shirts: ['mens_shoes'],
  mens_shoes: ['mens_shirts'],
  kitchen_water_bottle: ['kitchen_cooker', 'kitchen_cooker_volume'],
  kitchen_cooker: ['kitchen_water_bottle'],
  kitchen_cooker_volume: ['kitchen_water_bottle'],
  home_bedsheets: ['kitchen_water_bottle'],
  beauty_lipstick: ['women_kurti', 'lod_top_bottom_sets'],
}

const GOES_WITH_COUNT = 3
const SIMILAR_COUNT = 4

const idOf = (product) => String(product?.product_id ?? product?.productId ?? product?.id ?? '')
const imageOf = (product) => getHeroImageForProduct(product) || product?.hero_image_url || ''
/* the price the PDP opens on: tiles preselect the usual size */
const priceOf = (product) => usualSizePrice(product)
/* 4★+ first, then feed order */
const byRating = (a, b) => Number((b.rating?.value ?? 0) >= 4) - Number((a.rating?.value ?? 0) >= 4)

/** The size a Pickup regular usually buys in this product ('M'), or null. */
const usualSize = (product) => (product ? getRetainedProfile().usualSizeFor(product) : null)

/**
 * After a 4-5 star rating of the collected order: the same product in its other colours (else
 * similar ones in that category) and what goes with it. Each pick carries its PDP preselect state.
 * @returns {{ headline, tiles: Array, goesWith: Array } | null} null for a new shopper.
 */
export function lovedItPicks(order) {
  if (!isRetainedUser() || !order) return null
  const product = getProductById(order.productId)
  if (!product) return null
  const size = usualSize(product)
  const sizeNote = size ? ` · size ${size}` : ''
  const bought = new Set(getOrdersForListing().map((o) => String(o.productId)))
  bought.add(idOf(product))
  const feed = getUniqueFeedProducts().filter((p) => !bought.has(idOf(p)))
  const sizeState = (p) => {
    const s = usualSize(p)
    return s ? { preselectSize: s } : {}
  }
  const pdpTile = (p, label) => ({
    key: idOf(p),
    productId: idOf(p),
    image: imageOf(p),
    label,
    price: priceOf(p),
    state: sizeState(p),
  })

  const colourLayer = product.vsku?.layers?.find((l) => l.axis_id === 'color')
  const options = colourLayer?.options ?? []
  const own =
    options.find((o) => String(o.variant_product_id) === idOf(product)) ??
    options.find((o) => o.option_id === colourLayer?.default_option_id)
  const colours = options.filter((o) => o !== own)

  let headline
  let tiles
  if (colours.length) {
    headline = `Same ${nounFor(product.categoryId)} in ${colours.length} more colour${colours.length === 1 ? '' : 's'}${sizeNote}`
    tiles = colours.map((o) => ({
      key: o.option_id,
      productId: idOf(product),
      image: o.image?.url || imageOf(product),
      label: o.label,
      price: null,
      state: { preselectColor: o.label, ...(size ? { preselectSize: size } : {}) },
    }))
  } else {
    headline = `More ${nounFor(product.categoryId, true)} like it${sizeNote}`
    tiles = feed
      .filter((p) => p.categoryId === product.categoryId && (!size || usualSize(p) === size))
      .sort(byRating)
      .slice(0, SIMILAR_COUNT)
      .map((p) => pdpTile(p, `₹${priceOf(p)}`))
  }

  const goesCategories = GOES_WITH[product.categoryId] ?? []
  let goes = feed.filter((p) => goesCategories.includes(p.categoryId)).sort(byRating)
  if (goes.length < GOES_WITH_COUNT) {
    goes = [...goes, ...feed.filter((p) => p.categoryId !== product.categoryId && !goes.includes(p))]
  }
  const goesWith = goes.slice(0, GOES_WITH_COUNT).map((p) => pdpTile(p, p.title))

  if (!tiles.length && !goesWith.length) return null
  return { headline, tiles, goesWith }
}

/**
 * The refund bar's "Find another": a shelf of the same kind in the usual size, at the refunded
 * amount or less, rated 4★+. Null for a new shopper.
 */
export function refundShelf(order, amount) {
  if (!isRetainedUser() || !order) return null
  const product = getProductById(order.productId)
  const categoryId = order.categoryId ?? product?.categoryId
  const size = usualSize(product)
  const title = `Still need ${withArticle(nounFor(categoryId))}?`
  const note = [size && `Size ${size}`, `₹${amount} or less`].filter(Boolean).join(' · ')
  return {
    title,
    note,
    url: shelfUrl({
      title,
      sub: `${note} · rated 4★+`,
      max: amount,
      categoryId,
      minRating: 4,
      size,
      from: 'refund',
    }),
  }
}

/**
 * Saved products whose price dropped, biggest drop first: [{ productId, title, image, savedPrice,
 * price, drop, state }]. Until retained.js has seeded the wishlist, every drop counts; after that
 * only the ones still saved. [] for a new shopper.
 */
export function savedPriceDrops(wishlistIds) {
  const seeded = Array.isArray(readLocalJson(WISHLIST_SEED_KEY))
  const saved = wishlistIds ?? readLocalJson(WISHLIST_KEY)
  const drops = getPriceDrops(seeded && Array.isArray(saved) ? saved : undefined)
  return drops
    .map(({ product, savedPrice, price, drop }) => {
      const size = usualSize(product)
      return {
        productId: idOf(product),
        title: product.title,
        image: imageOf(product),
        savedPrice,
        price,
        drop,
        state: size ? { preselectSize: size } : {},
      }
    })
    .sort((a, b) => b.drop - a.drop)
}
