/**
 * Home's post-order bottom bars (one at a time, above the bottom nav / glass tab bar):
 *   rate    — rate a delivered order: five stars, Very Bad … Very Good
 *   refund  — "₹N Refund Successful · Added to Google Pay"
 *   reached — "Reached <store> · Go to store and pickup now"
 *   lastday — "Last day to pickup order · Order is at <store>"
 *
 * Demo switch: ?homeBar=rate|refund|reached|lastday shows that bar for the rest of the tab
 * session (it outranks the out-for-delivery bar); ?homeBar=none turns it off. Closing a bar
 * (✕, or after a rating) keeps it closed until a ?homeBar link asks for it again.
 */
import { getOrderById, getOrdersForListing, updateOrder } from './orders'
import { DELIVERY_TYPE, getPickupStores } from './deliveryTypes'
import { IS_DUO_COVER } from './duoCoverEmbed'

export const HOME_BAR_KINDS = ['rate', 'refund', 'reached', 'lastday']

const KIND_KEY = 'meesho-home-bar'
const DISMISSED_KEY = 'meesho-home-bar-dismissed'
export const HOME_BAR_STORAGE_KEYS = [KIND_KEY, DISMISSED_KEY]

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

/* The URL switch is read once per page load and then taken out of the address bar, so neither
   coming back to Home nor a reload brings back a bar that was closed. (Not in the Duo cover
   copy, which only mirrors the live app.) */
if (typeof window !== 'undefined' && !IS_DUO_COVER) {
  const url = new URL(window.location.href)
  const asked = url.searchParams.get('homeBar')
  if (HOME_BAR_KINDS.includes(asked)) {
    write(KIND_KEY, asked)
    write(DISMISSED_KEY, null)
  } else if (asked === 'none' || asked === 'off') {
    write(KIND_KEY, null)
  }
  if (asked != null) {
    url.searchParams.delete('homeBar')
    window.history.replaceState(window.history.state, '', url)
  }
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

/** The bar to show on Home now: { kind, order, storeName, amount } or null. */
export function getHomeBar() {
  const kind = read(KIND_KEY)
  if (!HOME_BAR_KINDS.includes(kind) || read(DISMISSED_KEY) === kind) return null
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

/** Close the current bar for this tab session. */
export function dismissHomeBar(kind) {
  write(DISMISSED_KEY, kind)
}
