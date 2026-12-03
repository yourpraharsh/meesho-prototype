/**
 * Order pages for a Pickup regular (retained shopper): hold dates for a parcel waiting at the
 * store, the "Shop for this trip" and "Complete the look" picks, and the My Orders status text.
 * Callers gate every use with isRetainedUser().
 */
import { getOrdersForListing, getUniqueFeedProducts, ORDER_STATUS, RETAINED_UPI } from '../../../utils/orders'
import { getDeliveryPromiseDays } from '../../../utils/deliveryPromise'
import { getSelectedPincode } from '../../../utils/testPincode'
import { getPickupStores, PICKUP_HOLD_DAYS } from '../../../utils/deliveryTypes'
import { parseHoursRange } from '../../../utils/pickupVariants'
import { getScrollRoot, getScrollY, scrollRootTo } from '../../../utils/scrollRoot'

const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAY_MS = 86400000

/** Arm A keeps the waiting parcel up to this many days past its last pickup day. */
export const HOLD_EXTRA_DAYS = 3
/** A collected order can go back at the store within this many days. */
export const RETURN_WINDOW_DAYS = 7
const TRIP_COUNT = 6
const LOOK_COUNT = 4

/* what goes with an order's category ("Complete the look") */
const LOOK_CATEGORIES = {
  lod_top_bottom_sets: ['beauty_lipstick'],
  women_top_bottom_sets: ['beauty_lipstick'],
  women_kurti: ['beauty_lipstick'],
  women_saree: ['beauty_lipstick'],
  mens_shirts: ['mens_shoes'],
  mens_shoes: ['mens_shirts'],
}

const atNoon = (date) => {
  const d = new Date(date)
  d.setHours(12, 0, 0, 0)
  return d
}

/** "Sun, 6 Dec" for a timestamp / date. */
export const dayDate = (ts) => {
  const d = new Date(ts)
  return `${DAY_SHORT[d.getDay()]}, ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`
}

/** Today + `offset` whole days (noon, so a clock change never moves the day). */
export const fromToday = (offset = 0) => {
  const d = atNoon(Date.now())
  d.setDate(d.getDate() + offset)
  return d
}

/** "Sun" for today + `offset` days. */
export const weekdayIn = (offset) => DAY_SHORT[fromToday(offset).getDay()]

/** Days from today to a timestamp's day (negative in the past). */
export const daysFromToday = (ts) => Math.round((atNoon(ts) - atNoon(Date.now())) / DAY_MS)

/** The day it reached the store, from today: the ODP puts a last-day parcel HOLD_DAYS - 1 back. */
export const reachedDayOffset = (order) => (order?.pickupStage === 'last-day' ? -(PICKUP_HOLD_DAYS - 1) : 0)

/** Last pickup day from today: the store keeps it HOLD_DAYS counting the day it arrived (as the
 *  review's waiting-parcel line), so today on a 'last-day' parcel. */
export const holdEndOffset = (order) => reachedDayOffset(order) + PICKUP_HOLD_DAYS - 1

/** Days a product takes to reach (the PDP / PLP promise for the tester's pincode). */
export const reachDays = (product) => getDeliveryPromiseDays(product, getSelectedPincode() ?? undefined)

const productIdOf = (p) => String(p?.product_id ?? p?.productId ?? p?.id)
const orderedIds = () => new Set(getOrdersForListing().map((o) => String(o.productId)))

/* one product per category first (in list order), then fill up */
function spreadCategories(list, count) {
  const picks = []
  const categories = new Set()
  for (const p of list) {
    if (picks.length === count) break
    if (categories.has(p.categoryId)) continue
    categories.add(p.categoryId)
    picks.push(p)
  }
  for (const p of list) {
    if (picks.length === count) break
    if (!picks.includes(p)) picks.push(p)
  }
  return picks
}

/** Feed products not ordered before, ones that reach within `tripEnd` days first (the strip's
 *  6; the trip shelf passes Infinity and gets the same 6 first). */
export function tripProducts(tripEnd, count = TRIP_COUNT) {
  const skip = orderedIds()
  const pool = getUniqueFeedProducts().filter((p) => !skip.has(productIdOf(p)))
  const inTime = pool.filter((p) => reachDays(p) <= tripEnd)
  const later = pool.filter((p) => reachDays(p) > tripEnd)
  return spreadCategories([...inTime, ...later], count)
}

/** Days the trip strip / shelf can wait for: the last pickup day, plus arm A's extra hold. */
export const tripEndOffset = (parcel, arm) =>
  holdEndOffset(parcel) + (arm === 'a' ? HOLD_EXTRA_DAYS : 0)

/** Something new can still reach before the parcel leaves (else no trip card, no "Shop" ask). */
export function canShopForTrip(parcel, arm) {
  const tripEnd = tripEndOffset(parcel, arm)
  return tripProducts(tripEnd).some((p) => reachDays(p) <= tripEnd)
}

/** Up to 4 products that go with an order's category, never ones ordered before. */
export function lookProducts(categoryId) {
  const categories = LOOK_CATEGORIES[categoryId]
  if (!categories) return []
  const skip = orderedIds()
  const pool = getUniqueFeedProducts().filter(
    (p) => categories.includes(p.categoryId) && !skip.has(productIdOf(p)),
  )
  return spreadCategories(pool, LOOK_COUNT)
}

/** The store's closing time, e.g. "9PM". */
export const storeCloseTime = (store) => (parseHoursRange(store?.hours)?.closeTime ?? '9 PM').replace(' ', '')

/** Where a refund went: the seeded UPI app, else the payment method. */
export const refundTarget = (order) =>
  order?.paymentMethodId === RETAINED_UPI.id ? RETAINED_UPI.label : 'your payment method'

/** Still inside the return window after pickup. */
export const canReturnAtStore = (order) =>
  order?.status === ORDER_STATUS.PICKED_UP &&
  order.pickedUpAt != null &&
  -daysFromToday(order.pickedUpAt) <= RETURN_WINDOW_DAYS

/* a date never breaks across lines ("Sun, 6 Dec") */
const keepDate = (ts) => dayDate(ts).replace(/ /g, '\u00a0')

/**
 * My Orders card text for a retained pickup order that has reached the store, been picked up
 * or refunded: { status, line }. Null for any other order (the card keeps its usual text).
 */
export function listingStatus(order) {
  if (order?.status === ORDER_STATUS.RETURNED || order?.refunded) {
    return {
      status: 'Refund successful',
      line: `₹${order.refundAmount ?? order.payable} refunded${order.refundedAt ? ` on ${keepDate(order.refundedAt)}` : ''}`,
    }
  }
  if (order?.status === ORDER_STATUS.PICKED_UP) {
    return { status: 'Picked up', line: order.pickedUpAt ? `Picked up on ${keepDate(order.pickedUpAt)}` : 'Picked up from the store' }
  }
  if (order?.pickupStage !== 'at-store' && order?.pickupStage !== 'last-day') return null
  if (order.holdExtended) return { status: 'Reached Store', line: 'Holding till your new order arrives' }
  if (order.pickupStage === 'last-day') {
    const store = getPickupStores().find((s) => s.id === order.storeId)
    return { status: 'Last day to pickup', line: `Pick it up before ${storeCloseTime(store)} today` }
  }
  return { status: 'Reached Store', line: `Ready for pickup till ${keepDate(fromToday(holdEndOffset(order)))}` }
}

/** Scroll the page (window or the Duo screen) so `el` sits just under a sticky top bar. */
export function scrollToSection(el, behavior = 'smooth') {
  if (!el) return
  const root = getScrollRoot()
  const rootTop = root ? root.getBoundingClientRect().top : 0
  const bar = document.querySelector('.odp-header')
  const barPosition = bar ? window.getComputedStyle(bar).position : ''
  const barHeight = barPosition === 'sticky' || barPosition === 'fixed' ? bar.getBoundingClientRect().height : 0
  const top = el.getBoundingClientRect().top - rootTop + getScrollY() - barHeight - 8
  scrollRootTo(Math.max(0, Math.round(top)), behavior)
}
