/**
 * Retained shopper ("Pickup regular") foundation: who they are, what they did before, and the
 * session state that retained-only features share. Gate every feature with isRetainedUser();
 * a new shopper's flow never reads these values.
 */
import {
  clearSelectedUserType,
  getSelectedUserType,
  isRetainedUser,
  setSelectedUserType,
} from './testPincode'
import { DELIVERY_TYPE, getPickupStores } from './deliveryTypes'
import {
  ORDER_STATUS,
  RETAINED_UPI,
  clearRetainedOrders,
  getOrderById,
  getOrdersForListing,
  getPlacedOrders,
  getRetainedSampleOrders,
  getUniqueFeedProducts,
  updateOrder,
} from './orders'
import { buildExtendedPaymentRows, computePaymentOptions } from './paymentMethods'
import { resolveDisplayPrice } from './pdpPricing'

/** Shopper type from the tester gate ('new' | 'retained' | null) and its setters. */
export { getSelectedUserType, setSelectedUserType, clearSelectedUserType }

/** True only for a 'retained' shopper type in a non-COD cohort. */
export { isRetainedUser }

const CHECKOUT_KEY = 'meesho-retained-checkout'
const HOLD_ARM_KEY = 'meesho-hold-arm'
/* localStorage, beside the wishlist itself: ids this module added to the wishlist */
const WISHLIST_SEED_KEY = 'meesho-retained-wishlist-seed'

const PICKUP_COUNT = 6
/* seeded orders this month (the welcome stamp + one): the session's first order lands on 3 of
   4, its second unlocks the reward */
const ORDERS_THIS_MONTH = 2
const MONTHLY_GOAL = 4
/* ₹ the two saved products were dearer when wishlisted */
const PRICE_DROPS = [40, 50]
const UPI_BRANDS = ['gpay', 'phonepe', 'paytm', 'amazon']

const readJson = (storage, key) => {
  try {
    const raw = window[storage].getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

const writeJson = (storage, key, value) => {
  try {
    if (value == null) window[storage].removeItem(key)
    else window[storage].setItem(key, JSON.stringify(value))
  } catch {
    /* storage unavailable: nothing persists */
  }
}

/** 'M' for apparel with an M in its size row, else null. */
function usualSizeFor(product) {
  const size = product?.vsku?.layers?.find((l) => l.axis_id === 'size')
  return size?.options?.some((o) => o.label === 'M') ? 'M' : null
}

/** The price the PDP shows when it opens on the usual size (preselectSize), else the card price. */
export function usualSizePrice(product) {
  const base = Math.round(Number(product?.price_summary?.price) || 0)
  const layers = product?.vsku?.layers ?? []
  const sizeLayer = layers.find((l) => l.axis_id === 'size')
  const option = usualSizeFor(product) ? sizeLayer.options.find((o) => o.label === 'M') : null
  if (!option) return base
  /* the PDP's opening colour (its default) with the usual size */
  const selected = { [sizeLayer.axis_id]: option.option_id }
  for (const l of layers) {
    if (l.layer_type === 'VISUAL' && l.default_option_id && !(l.axis_id in selected)) selected[l.axis_id] = l.default_option_id
  }
  return Math.round(resolveDisplayPrice(product, selected)) || base
}

/** { id, brand, label } of a UPI row on the payment page, or null (cards, COD, unknown). */
function upiFor(paymentMethodId) {
  if (!paymentMethodId) return null
  const rows = buildExtendedPaymentRows(computePaymentOptions({ orderTotal: 0 }))
  const row = [...rows.lastUsed, ...rows.upiApps].find((r) => r.id === paymentMethodId)
  return row && UPI_BRANDS.includes(row.brand) ? { id: row.id, brand: row.brand, label: row.label } : null
}

function daysLeftInMonth(now = new Date()) {
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  return lastDay - now.getDate()
}

/** Orders placed in this session (a cart order counts once). */
function placedOrderCount() {
  return new Set(getPlacedOrders().map((o) => o.cartOrderId ?? o.id)).size
}

/**
 * The retained shopper's profile. Seeded history, with the last checkout (rememberCheckout)
 * taking over the delivery type, store and UPI app.
 */
export function getRetainedProfile() {
  const samples = getRetainedSampleOrders()
  const stores = getPickupStores()
  const remembered = readJson('sessionStorage', CHECKOUT_KEY) ?? {}
  const lastStore =
    stores.find((s) => s.id === remembered.storeId) ??
    stores.find((s) => s.id === samples[0]?.storeId) ??
    stores[1] ??
    stores[0] ??
    null
  const lastUpi = upiFor(remembered.paymentMethodId) ?? { ...RETAINED_UPI }
  return {
    lastDeliveryTypeId: remembered.deliveryTypeId ?? DELIVERY_TYPE.PICKUP,
    lastStoreId: lastStore?.id ?? null,
    lastStore,
    lastUpi,
    /* the exact method last used (may be a non-UPI id); defaults to lastUpi.id */
    lastPaymentMethodId: remembered.paymentMethodId ?? lastUpi.id,
    usualSizeFor,
    orderedCategoryIds: [...new Set(samples.map((o) => o.categoryId).filter(Boolean))],
    /* the seeded repeat item (getLastOrderPrice is ₹20 above today's price) */
    repeatProductId: samples.find((o) => o.repeatItem)?.productId ?? null,
    pickupCount: PICKUP_COUNT,
    ordersThisMonth: ORDERS_THIS_MONTH + placedOrderCount(),
    monthlyGoal: MONTHLY_GOAL,
    monthDaysLeft: daysLeftInMonth(),
  }
}

/** Remember a retained checkout's choices so the next checkout starts on them (no-op for new). */
export function rememberCheckout({ deliveryTypeId, storeId, paymentMethodId } = {}) {
  if (!isRetainedUser()) return
  const next = { ...(readJson('sessionStorage', CHECKOUT_KEY) ?? {}) }
  if (deliveryTypeId) next.deliveryTypeId = deliveryTypeId
  if (storeId) next.storeId = storeId
  if (paymentMethodId) next.paymentMethodId = paymentMethodId
  writeJson('sessionStorage', CHECKOUT_KEY, next)
}

/** New participant (the gate re-opened): forget the remembered checkout and the Pickup
 *  regular's orders and order changes (a held parcel, ...). */
export function resetRetainedSession() {
  writeJson('sessionStorage', CHECKOUT_KEY, null)
  clearRetainedOrders()
}

let priceDropCache = null

/* Two feed products outside the order history, apparel first, different categories. */
function priceDropSeeds() {
  if (priceDropCache) return priceDropCache
  const history = new Set(getRetainedSampleOrders().map((o) => String(o.productId)))
  const pool = getUniqueFeedProducts().filter((p) => !history.has(String(p.product_id)))
  const picks = []
  for (const product of [...pool.filter(usualSizeFor), ...pool]) {
    if (picks.length === PRICE_DROPS.length) break
    if (picks.some((p) => p.product_id === product.product_id || p.categoryId === product.categoryId)) continue
    picks.push(product)
  }
  /* priced in the usual size, which the drop's View opens the PDP on */
  priceDropCache = picks.map((product, i) => {
    const price = usualSizePrice(product)
    return { product, savedPrice: price + PRICE_DROPS[i], price, drop: PRICE_DROPS[i] }
  })
  return priceDropCache
}

/**
 * Saved products now cheaper than when wishlisted: [{ product, savedPrice, price, drop }].
 * Retained only ([] otherwise). Pass the wishlist's ids to drop ones no longer saved.
 */
export function getPriceDrops(wishlistIds) {
  if (!isRetainedUser()) return []
  const drops = priceDropSeeds()
  if (!Array.isArray(wishlistIds)) return drops
  const saved = new Set(wishlistIds.map(String))
  return drops.filter((d) => saved.has(String(d.product.product_id)))
}

/**
 * Wishlist ids to add / remove so a retained shopper has the price-drop products saved, and a
 * new shopper loses only the ones added here. Runs once per seeding (marker in localStorage).
 * @returns {{ add: string[], remove: string[] }}
 */
export function syncRetainedWishlist(wishlistIds = []) {
  const ids = wishlistIds.map(String)
  const seeded = readJson('localStorage', WISHLIST_SEED_KEY)
  if (isRetainedUser()) {
    if (Array.isArray(seeded)) return { add: [], remove: [] }
    const seeds = priceDropSeeds().map((d) => String(d.product.product_id))
    const add = seeds.filter((id) => !ids.includes(id))
    /* every drop product is saved now (some may have been already, e.g. written back by
       another tab): mark them all, so a new shopper loses them again */
    writeJson('localStorage', WISHLIST_SEED_KEY, seeds)
    return { add, remove: [] }
  }
  if (!Array.isArray(seeded)) return { add: [], remove: [] }
  writeJson('localStorage', WISHLIST_SEED_KEY, null)
  return { add: [], remove: seeded.filter((id) => ids.includes(id)) }
}

/* the latest non-refunded order of a product (session orders first, then seeded) */
function lastOrderOf(productId) {
  if (!isRetainedUser() || productId == null) return null
  const id = String(productId)
  return getOrdersForListing().find((o) => String(o.productId) === id && !o.refunded) ?? null
}

/** Unit price paid on the latest non-refunded order of this product (retained only), else null.
 *  Only the seeded repeat item is dearer than today (by ₹20): compare with today's price. */
export function getLastOrderPrice(productId) {
  const order = lastOrderOf(productId)
  if (!order) return null
  return Math.round((Number(order.payable) || 0) / Math.max(1, order.qty ?? 1)) || null
}

/** Size / variant label of the latest order of this product (retained only), e.g. '5 gm', else null. */
export function getLastOrderSizeLabel(productId) {
  return lastOrderOf(productId)?.sizeLabel ?? null
}

/** Hold experiment arm from ?hold=a|b (kept for the session): 'a' ops holds the waiting
 *  parcel until the new order arrives, 'b' no ops change. Default 'a'. */
export function getHoldArm() {
  try {
    const asked = new URLSearchParams(window.location.search).get('hold')
    if (asked === 'a' || asked === 'b') {
      window.sessionStorage.setItem(HOLD_ARM_KEY, asked)
      return asked
    }
    return window.sessionStorage.getItem(HOLD_ARM_KEY) === 'b' ? 'b' : 'a'
  } catch {
    return 'a'
  }
}

/* read once at load: ?hold= is gone from the URL after the first navigation */
getHoldArm()

/** The pickup order waiting at the store now ('at-store' / 'last-day'), at storeId if given.
 *  Retained only (null otherwise). */
export function getWaitingParcel(storeId) {
  if (!isRetainedUser()) return null
  return (
    getOrdersForListing().find(
      (o) =>
        o.deliveryTypeId === DELIVERY_TYPE.PICKUP &&
        (o.pickupStage === 'at-store' || o.pickupStage === 'last-day') &&
        (storeId == null || String(o.storeId) === String(storeId)),
    ) ?? null
  )
}

/**
 * Arm A, retained only: the waiting parcel (at the new order's store when that order is known)
 * is held until the new order arrives. Returns the patched parcel, or null (arm B / no parcel).
 */
export function holdForNewOrder(newOrderId) {
  if (getHoldArm() !== 'a' || newOrderId == null) return null
  const newOrder = getOrderById(newOrderId)
  if (newOrder && newOrder.deliveryTypeId !== DELIVERY_TYPE.PICKUP) return null
  const parcel = getWaitingParcel(newOrder?.storeId ?? undefined)
  if (!parcel || String(parcel.id) === String(newOrderId)) return null
  updateOrder(parcel.id, { heldForOrderId: newOrderId, holdExtended: true })
  return getOrderById(parcel.id)
}

/** /shelf params, read by the shelf page exactly as named. */
export const SHELF_PARAMS = ['max', 'title', 'sub', 'categoryId', 'minRating', 'size', 'first', 'from']

/**
 * Link to a product shelf: max (price cap ₹), title, sub (subtitle), categoryId, minRating,
 * size (e.g. 'M'), first (product id shown first), from (where the link was tapped).
 */
export function shelfUrl(options = {}) {
  const params = new URLSearchParams()
  for (const key of SHELF_PARAMS) {
    const value = options[key]
    if (value != null && value !== '') params.set(key, String(value))
  }
  const query = params.toString()
  return query ? `/shelf?${query}` : '/shelf'
}

/** The seeded order the retained shopper picked up (sample-1, for the rate / "Loved it?" bar). */
export function collectedOrder() {
  if (!isRetainedUser()) return null
  return getOrdersForListing().find((o) => o.sample && o.status === ORDER_STATUS.PICKED_UP) ?? null
}
