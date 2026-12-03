/**
 * Orders for the OLP / ODP. Real orders placed in this session come first,
 * followed by sample orders built from the feed: prepaid home deliveries for a new shopper,
 * a store-pickup history for a retained one (Pickup regular).
 * Each order can carry one "switch to store pickup" idea for the ODP lab (lab off for now).
 */
import { getProductsForGrid } from '../data/products'
import { buildMixedFeed } from './cohortFeed'
import { getHeroImageForProduct } from '../data/categoryProductImages'
import { getDeliveryEtaForPin } from './checkoutConfig'
import { getSelectedPincode, isRetainedUser } from './testPincode'
import { DELIVERY_TYPE, getPickupStores } from './deliveryTypes'
import { buildExtendedPaymentRows, computePaymentOptions } from './paymentMethods'

const ORDERS_KEY = 'meesho-orders'
const PATCHES_KEY = 'meesho-order-patches'
/* a Pickup regular's patches: both shopper types' samples use the ids sample-0.. */
const RETAINED_PATCHES_KEY = 'meesho-order-patches-retained'
const patchesKey = () => (isRetainedUser() ? RETAINED_PATCHES_KEY : PATCHES_KEY)
const SAMPLE_COUNT = 9

/** ODP switch-to-pickup ideas, one per OLP card (post-review set, index order). */
export const SWITCH_IDEAS = [
  'inline-cta', // 1 primary button right under the status
  'store-banner', // 2 store banner, placed with the delivery address
  'home-question', // 3 "Will you be home?" — Yes primary, No reveals the switch
  'sticky-bar', // 4 fixed bar above the fold
  'deliver-to-toggle', // 5 Home (full address) | Meesho Store cards
  'auto-ask', // 6 sheet opens on landing
  'missed-delivery', // 7 first attempt missed — visual home ✕ → store ✓
  'countdown', // 8 "switch before it ships" cutoff timer
  'compare', // 9 icon-first Home vs Store comparison
]

/* Idea: the first sample order is out for delivery and shows its delivery OTP (the OLP card's
   line, the ODP's OTP card with Copy / Share, the Home out-for-delivery bar).
   Off for now (12 Nov 2026): every order is back to "Order Placed"; true brings it all back. */
const DELIVERY_OTP_IDEA = false

export const ORDER_STATUS = {
  PLACED: 'placed',
  OUT_FOR_DELIVERY: 'out-for-delivery',
  /* store pickup the customer collected */
  PICKED_UP: 'picked-up',
  /* collected, then returned (refunded: true) */
  RETURNED: 'returned',
}

/* Off: the ODP switch-to-pickup lab is retired, so every order shows the plain ODP */
const SWITCH_IDEAS_ENABLED = false
const switchIdeaAt = (i) => (SWITCH_IDEAS_ENABLED ? SWITCH_IDEAS[i % SWITCH_IDEAS.length] : null)

const readJson = (key, fallback) => {
  try {
    const raw = window.sessionStorage.getItem(key)
    const v = raw ? JSON.parse(raw) : fallback
    return v ?? fallback
  } catch {
    return fallback
  }
}

const writeJson = (key, value) => {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* falls back to in-memory state */
  }
}

/* every placed order of the tab, both shopper types */
const readAllPlaced = () => {
  const list = readJson(ORDERS_KEY, [])
  return Array.isArray(list) ? list : []
}

/* a Pickup regular's orders are tagged shopper: 'retained'; each shopper type sees only its own */
const isOwnOrder = (order) => (order?.shopper === 'retained') === isRetainedUser()

/** Orders placed in this session by the current shopper type. */
export function getPlacedOrders() {
  return readAllPlaced().filter(isOwnOrder)
}

/** Store an order placed in this session; returns the stored record (with its id). */
export function recordPlacedOrder(order) {
  const list = readAllPlaced()
  const entry = {
    id: `ord-${Date.now()}`,
    placedAt: Date.now(),
    ...order,
    ...(isRetainedUser() ? { shopper: 'retained' } : {}),
  }
  list.unshift(entry)
  writeJson(ORDERS_KEY, list)
  return entry
}

/** Post-order changes (e.g. switched to pickup) — kept for samples and real orders alike. */
export function updateOrder(id, patch) {
  const list = readAllPlaced()
  const idx = list.findIndex((o) => String(o.id) === String(id) && isOwnOrder(o))
  if (idx !== -1) {
    list[idx] = { ...list[idx], ...patch }
    writeJson(ORDERS_KEY, list)
    return
  }
  const key = patchesKey()
  const patches = readJson(key, {})
  patches[id] = { ...(patches[id] ?? {}), ...patch }
  writeJson(key, patches)
}

/** New participant (the gate re-opened): drop the Pickup regular's orders and patches. */
export function clearRetainedOrders() {
  writeJson(
    ORDERS_KEY,
    readAllPlaced().filter((o) => o?.shopper !== 'retained'),
  )
  try {
    window.sessionStorage.removeItem(RETAINED_PATCHES_KEY)
  } catch {
    /* storage unavailable: nothing was kept */
  }
}

/** "Tuesday, 1 Sep" → "Tue, 1 Sep" (OLP shows the short weekday). */
export const shortEta = (label) => String(label ?? '').replace(/^(\w{3})\w+,/, '$1,')

/** "Tuesday, 1 Sep" → "1 Sep" */
export const etaDay = (label) => String(label ?? '').match(/\d{1,2} \w{3}/)?.[0] ?? String(label ?? '')

const SAMPLE_SIZES = ['L', 'M', 'S', 'XL', 'Free Size', 'M', 'L', 'Free Size', 'M']
let sampleCache = null

const productIdOf = (product) => String(product.product_id ?? product.productId ?? product.id)

/** Unique products of the default Home feed, in feed order (optionally the first `limit`). */
export function getUniqueFeedProducts(limit = Infinity) {
  const seen = new Set()
  const picks = []
  for (const product of buildMixedFeed(getProductsForGrid())) {
    const pid = productIdOf(product)
    if (seen.has(pid)) continue
    seen.add(pid)
    picks.push(product)
    if (picks.length === limit) break
  }
  return picks
}

/** Sample orders for the current shopper type (retained: getRetainedSampleOrders). */
export function getSampleOrders() {
  if (isRetainedUser()) return getRetainedSampleOrders()
  if (sampleCache) return sampleCache
  const eta = getDeliveryEtaForPin(getSelectedPincode())
  const picks = getUniqueFeedProducts(SAMPLE_COUNT)
  sampleCache = picks.map((product, i) => ({
    id: `sample-${i}`,
    sample: true,
    switchIdea: switchIdeaAt(i),
    productId: String(product.product_id ?? product.productId ?? product.id),
    title: product.title,
    image: getHeroImageForProduct(product) || product?.hero_image_url || '',
    sizeLabel: SAMPLE_SIZES[i],
    qty: 1,
    payable: product.price_summary?.price ?? 0,
    saved: Math.max(0, (product.price_summary?.mrp ?? 0) - (product.price_summary?.price ?? 0)),
    returnTypeId: 'all_easy',
    paymentMethodId: 'pay_online',
    deliveryTypeId: DELIVERY_TYPE.HOME,
    etaLabel: eta,
    status: DELIVERY_OTP_IDEA && i === 0 ? ORDER_STATUS.OUT_FOR_DELIVERY : ORDER_STATUS.PLACED,
    placedAt: Date.now() - i * 3600000,
  }))
  return sampleCache
}

/** The retained tester's usual UPI app: PhonePe's row in the payment page's UPI list. */
export const RETAINED_UPI = (() => {
  const rows = buildExtendedPaymentRows(computePaymentOptions({ orderTotal: 0 })).upiApps
  const row = rows.find((r) => r.brand === 'phonepe')
  return { id: row?.id ?? 'upi_phonepe', brand: 'phonepe', label: row?.label ?? 'PhonePe' }
})()

/** The seeded repeat item was ₹20 dearer last time than today. */
export const RETAINED_REPEAT_PRICE_ABOVE = 20
const REPEAT_CATEGORY_IDS = ['kitchen_water_bottle', 'beauty_lipstick']
const DAY_MS = 86400000
const DAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const layerOf = (product, axis) => product?.vsku?.layers?.find((l) => l.axis_id === axis)
const hasSizeM = (product) => Boolean(layerOf(product, 'size')?.options?.some((o) => o.label === 'M'))
const hasColours = (product) => (layerOf(product, 'color')?.options?.length ?? 0) > 1
/* "Tuesday, 1 Sep", like the ETA labels */
const dayLabel = (ts) => {
  const d = new Date(ts)
  return `${DAY_LONG[d.getDay()]}, ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`
}

/* Days before today: placed, reached the store, picked up, returned, refunded */
const RETAINED_TIMELINE = {
  atStore: { placed: 3, reached: 0 },
  apparel: { placed: 6, reached: 3, pickedUp: 2 },
  refunded: { placed: 14, reached: 11, pickedUp: 10, returned: 8, refunded: 6 },
  repeat: { placed: 24, reached: 21, pickedUp: 20 },
  older: [
    { placed: 38, reached: 35, pickedUp: 34 },
    { placed: 52, reached: 49, pickedUp: 48 },
    { placed: 67, reached: 64, pickedUp: 63 },
  ],
}

/**
 * A Pickup regular's history, all store pickups at their usual store (the second closest):
 *   sample-0 at the store now · sample-1 apparel (size M) picked up 2 days ago ·
 *   sample-2 picked up, returned, refunded · sample-3 a repeat item (bottle / lipstick) whose
 *   last price was ₹20 above today's · sample-4..6 older pickups.
 */
function buildRetainedSamples() {
  const now = Date.now()
  const stores = getPickupStores()
  const store = stores[1] ?? stores[0]
  const feed = getUniqueFeedProducts()
  const used = new Set()
  const take = (test = () => true) => {
    const product = feed.find((p) => !used.has(productIdOf(p)) && test(p))
    if (product) used.add(productIdOf(product))
    return product ?? null
  }
  const apparel = take((p) => hasSizeM(p) && hasColours(p)) ?? take(hasSizeM)
  const repeat = take((p) => REPEAT_CATEGORY_IDS.includes(p.categoryId))
  const atStore = take()
  const refunded = take()
  const categories = new Set([apparel, repeat, atStore, refunded].filter(Boolean).map((p) => p.categoryId))
  const older = RETAINED_TIMELINE.older.map((timeline) => {
    const product = take((p) => !categories.has(p.categoryId)) ?? take()
    if (product) categories.add(product.categoryId)
    return { product, timeline }
  })
  const rows = [
    { product: atStore, timeline: RETAINED_TIMELINE.atStore },
    { product: apparel, timeline: RETAINED_TIMELINE.apparel },
    { product: refunded, timeline: RETAINED_TIMELINE.refunded },
    { product: repeat, timeline: RETAINED_TIMELINE.repeat, priceAbove: RETAINED_REPEAT_PRICE_ABOVE },
    ...older,
  ].filter((row) => row.product)

  const daysAgo = (days) => now - days * DAY_MS
  return rows.map(({ product, timeline: t, priceAbove = 0 }, i) => {
    const price = product.price_summary?.price ?? 0
    const payable = price + priceAbove
    const pickedUp = t.pickedUp != null
    const returned = t.returned != null
    const functional = product.vsku?.layers?.find((l) => l.layer_type === 'FUNCTIONAL')
    return {
      id: `sample-${i}`,
      sample: true,
      switchIdea: null,
      productId: productIdOf(product),
      categoryId: product.categoryId,
      title: product.title,
      image: getHeroImageForProduct(product) || product?.hero_image_url || '',
      sizeLabel: hasSizeM(product) ? 'M' : functional?.options?.[0]?.label ?? 'Free Size',
      qty: 1,
      payable,
      saved: Math.max(0, (product.price_summary?.mrp ?? 0) - payable),
      returnTypeId: 'all_easy',
      paymentMethodId: RETAINED_UPI.id,
      deliveryTypeId: DELIVERY_TYPE.PICKUP,
      storeId: store?.id,
      storeName: store?.name,
      /* the day it reached the store (a concrete date: it already has) */
      etaLabel: dayLabel(daysAgo(t.reached)),
      status: returned ? ORDER_STATUS.RETURNED : pickedUp ? ORDER_STATUS.PICKED_UP : ORDER_STATUS.PLACED,
      pickupStage: pickedUp ? 'picked-up' : 'at-store',
      placedAt: daysAgo(t.placed),
      arrivedAt: daysAgo(t.reached),
      ...(pickedUp ? { pickedUpAt: daysAgo(t.pickedUp) } : {}),
      ...(priceAbove ? { repeatItem: true } : {}),
      ...(returned
        ? { returnedAt: daysAgo(t.returned), refunded: true, refundAmount: payable, refundedAt: daysAgo(t.refunded) }
        : {}),
    }
  })
}

let retainedSampleCache = null

/** The retained tester's seeded history (cached per pincode, since it names their store). */
export function getRetainedSampleOrders() {
  const pin = getSelectedPincode()
  if (retainedSampleCache?.pin !== pin) retainedSampleCache = { pin, list: buildRetainedSamples() }
  return retainedSampleCache.list
}

/** On the way to the door today (a store-pickup order never is). */
export const isOutForDelivery = (order) =>
  order?.status === ORDER_STATUS.OUT_FOR_DELIVERY && order.deliveryTypeId !== DELIVERY_TYPE.PICKUP

/** Stable 4-digit delivery OTP derived from the order id (never starts with 0). */
export function deliveryOtp(order) {
  let hash = 7
  for (const ch of String(order?.id ?? '')) hash = (hash * 131 + ch.charCodeAt(0)) >>> 0
  return String(1000 + (hash % 9000))
}

/** The order on its way today, if any (Home's sticky OTP bar). A missed attempt isn't one. */
export function getOutForDeliveryOrder() {
  return (
    getOrdersForListing().find(
      (order) => isOutForDelivery(order) && !(order.switchIdea === 'missed-delivery' && order.paymentMethodId !== 'cod'),
    ) ?? null
  )
}

/** Orders to list: real ones from this session first, then the samples. */
export function getOrdersForListing() {
  const patches = readJson(patchesKey(), {})
  const all = [...getPlacedOrders(), ...getSampleOrders()]
  return all.map((order, index) => ({
    ...order,
    /* set last so an idea stored on an earlier order can't bring the lab back */
    switchIdea: switchIdeaAt(index),
    ...(patches[order.id] ?? {}),
  }))
}

/** Look up one order (real or sample) for the details page. */
export function getOrderById(id) {
  return getOrdersForListing().find((order) => String(order.id) === String(id)) ?? null
}

/** Stable 9-digit order number derived from the order id. */
export function orderNumber(order) {
  let hash = 0
  for (const ch of String(order?.id ?? '')) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return String(223000000 + (hash % 999999)).padStart(9, '0')
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "14 Jan" for a timestamp, optionally offset by whole days. */
export function shortDate(ts, plusDays = 0) {
  const d = new Date(ts ?? Date.now())
  d.setDate(d.getDate() + plusDays)
  return `${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`
}
