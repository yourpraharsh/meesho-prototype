/**
 * Feed price for Pickup regulars (isRetainedUser): their per-item store-pickup saving
 * (RETAINED_PICKUP_SAVINGS, one unit) shown on feed / grid product cards. New shoppers never see
 * any of it.
 *
 * Demo switch: ?feedPrice=drop|switch|offer|off (read once into sessionStorage, then taken out of
 * the URL, like ?homeBar):
 *   drop   (default) every card shows the pickup price; % off / ₹ off follow it
 *   switch a "Self pickup" switch in Home's "Delivering to" strip, ON by default:
 *          ON = pickup prices (as drop), OFF = today's prices
 *   offer  price as today; the "₹X with COD" line becomes "₹<pickup> with Store pickup + UPI"
 *   off    cards as today
 */
import { useSyncExternalStore } from 'react'
import { RETAINED_PICKUP_SAVINGS } from './deliveryTypes'
import { IS_DUO_COVER } from './duoCoverEmbed'
import { isRetainedUser } from './retained'

export const FEED_PRICE_VARIANTS = ['drop', 'switch', 'offer', 'off']
const DEFAULT_VARIANT = 'drop'
const VARIANT_KEY = 'meesho-feed-price'
const SWITCH_KEY = 'meesho-feed-pickup-switch'
/* fired on window when the switch changes, so every mounted card re-prices at once */
export const FEED_PICKUP_SWITCH_EVENT = 'meesho-feed-pickup-switch'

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
    /* storage unavailable: falls back to the defaults */
  }
}

/* read once per page load, then dropped from the address bar (not in the Duo cover copy) */
if (typeof window !== 'undefined' && !IS_DUO_COVER) {
  const url = new URL(window.location.href)
  const asked = url.searchParams.get('feedPrice')
  if (asked != null) {
    if (FEED_PRICE_VARIANTS.includes(asked)) {
      write(VARIANT_KEY, asked)
      /* a fresh switch demo starts ON */
      if (asked === 'switch') write(SWITCH_KEY, null)
    }
    url.searchParams.delete('feedPrice')
    window.history.replaceState(window.history.state, '', url)
  }
}

/** The demo variant for this tab ('drop' unless ?feedPrice chose another). */
export function getFeedPriceVariant() {
  const stored = read(VARIANT_KEY)
  return FEED_PRICE_VARIANTS.includes(stored) ? stored : DEFAULT_VARIANT
}

/** The Home "Self pickup" switch: ON unless turned off in this tab. */
export function getPickupSwitchOn() {
  return read(SWITCH_KEY) !== 'off'
}

export function setPickupSwitchOn(on) {
  write(SWITCH_KEY, on ? null : 'off')
  window.dispatchEvent(new Event(FEED_PICKUP_SWITCH_EVENT))
}

/** Card price with the pickup saving taken off (never below ₹0). */
export function pickupPriceOf(price) {
  const n = Number(price)
  if (!Number.isFinite(n)) return price
  return n - Math.min(n, RETAINED_PICKUP_SAVINGS)
}

/** % off MRP for a shown price (null when there is no MRP above it). */
export function discountPctFor(mrp, price) {
  return mrp != null && mrp > price ? Math.round(((mrp - price) / mrp) * 100) : null
}

/**
 * The MRP a pickup-priced card may strike through: only one above today's (original) price.
 * An MRP at or below it stays hidden, as it is without the pickup price, so the saving never
 * makes a struck-through MRP / % off appear (null then).
 */
export function pickupMrpOf(mrp, originalPrice) {
  return mrp != null && Number(mrp) > Number(originalPrice) ? mrp : null
}

/** A display-only copy of a product priced at the pickup price (never pass it on to PDP / cart). */
export function withPickupPrice(product) {
  const ps = product?.price_summary
  if (!ps || ps.price == null) return product
  const price = pickupPriceOf(ps.price)
  const mrp = pickupMrpOf(ps.mrp, ps.price)
  return { ...product, price_summary: { ...ps, price, mrp, discount_percent: discountPctFor(mrp, price) } }
}

/** The price a feed card shows for this product right now (the pickup price when `on`). */
export function feedPriceOf(product, on) {
  const price = product?.price_summary?.price
  return on ? pickupPriceOf(price) : price
}

function subscribe(onChange) {
  window.addEventListener(FEED_PICKUP_SWITCH_EVENT, onChange)
  /* the Duo cover copy shares this tab's sessionStorage and hears the live app's writes */
  window.addEventListener('storage', onChange)
  return () => {
    window.removeEventListener(FEED_PICKUP_SWITCH_EVENT, onChange)
    window.removeEventListener('storage', onChange)
  }
}

const snapshot = () =>
  isRetainedUser() ? `${getFeedPriceVariant()}:${getPickupSwitchOn() ? 'on' : 'off'}` : 'off:off'

/**
 * Feed price state for the current shopper.
 *   variant         'drop' | 'switch' | 'offer' | 'off' ('off' for a new shopper)
 *   switchOn        the Home switch (meaningful in 'switch')
 *   showPickupPrice cards show the pickup price in place of today's
 *   showPickupOffer cards add the "with Store pickup + UPI" line
 *   pickupPrice     price → pickup price
 */
export function useFeedPickupPrice() {
  const [variant, switchState] = useSyncExternalStore(subscribe, snapshot, () => 'off:off').split(':')
  const switchOn = switchState === 'on'
  return {
    variant,
    switchOn,
    showPickupPrice: variant === 'drop' || (variant === 'switch' && switchOn),
    showPickupOffer: variant === 'offer',
    pickupPrice: pickupPriceOf,
  }
}
