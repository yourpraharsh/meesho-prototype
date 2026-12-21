/**
 * Feed price for Pickup regulars (isRetainedUser): their per-item store-pickup saving
 * (RETAINED_PICKUP_SAVINGS, one unit) shown on feed / grid product cards. New shoppers never see
 * any of it.
 *
 * Demo switch: ?feedPrice=roll|banner|toggle|off (read once into sessionStorage, then taken out
 * of the URL, like ?homeBar). Every version prices the cards at the pickup price ("UPI + Store"):
 *   roll   (default) with all the animation: the "Store discount" overlay, prices rolling down,
 *          "Delivering to" swapping to their store
 *   banner no animation: a "₹10 off applied on all products" banner at the top of the feed
 *   toggle the banner with an on / off switch (ON by default; OFF = today's prices)
 *   coupon the banner as a bold, taller coupon (₹10 OFF stub · dashed tear line · notches)
 *   address roll, led by their shop's address: a card with the store comes up first and flies into
 *          "Delivering to", then the store-discount drop plays and the prices roll
 *   popup  a ₹10 OFF ticket pops up right above the product cards 1s after landing, the prices
 *          roll while it shows, and it closes by itself after 6s (PickupTicketPopup)
 *   off    cards as today
 * Old links keep working: drop → roll, switch → toggle, offer → off.
 */
import { useSyncExternalStore } from 'react'
import { RETAINED_PICKUP_SAVINGS } from './deliveryTypes'
import { IS_DUO_COVER } from './duoCoverEmbed'
import { isRetainedUser } from './retained'

export const FEED_PRICE_VARIANTS = ['roll', 'address', 'banner', 'toggle', 'coupon', 'popup', 'off']
const VARIANT_ALIASES = { drop: 'roll', switch: 'toggle', offer: 'off' }
const DEFAULT_VARIANT = 'roll'
const normalise = (v) => VARIANT_ALIASES[v] ?? v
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
  const raw = url.searchParams.get('feedPrice')
  const asked = raw == null ? null : normalise(raw)
  if (raw != null) {
    if (FEED_PRICE_VARIANTS.includes(asked)) {
      write(VARIANT_KEY, asked)
      /* a fresh link starts on store pickup (ON) and plays the overlay again */
      write(SWITCH_KEY, null)
      write('meesho-feed-overlay-seen', null)
    }
    url.searchParams.delete('feedPrice')
    window.history.replaceState(window.history.state, '', url)
  }
}

/** True once the moderator (or a link) has picked a feed version for this tab. */
export const feedPriceChosen = () => FEED_PRICE_VARIANTS.includes(normalise(read(VARIANT_KEY)))

/** The tester gate's pick (null forgets it): a fresh pick starts on store pickup and replays the
 *  overlay. */
export function setFeedPriceVariant(value) {
  write(VARIANT_KEY, value == null ? null : normalise(value))
  write(SWITCH_KEY, null)
  write('meesho-feed-overlay-seen', null)
}

/** The demo variant for this tab ('roll' unless ?feedPrice chose another). */
export function getFeedPriceVariant() {
  const stored = normalise(read(VARIANT_KEY))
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

/* ---- Store-discount overlay (StoreDiscountOverlay on Home) ----
   While it plays the reveal gate is shut: cards keep today's price, then roll down to the pickup
   price as it ends. It plays the first time a tab's Home shows pickup prices (again after a
   fresh ?feedPrice link) and every time the Self pickup switch is turned ON. */
export const FEED_OVERLAY_EVENT = 'meesho-feed-overlay'
const FEED_REVEAL_EVENT = 'meesho-feed-reveal'
const OVERLAY_SEEN_KEY = 'meesho-feed-overlay-seen'
let revealOpen = true
let revealFallback = null

/** Shut the gate (cards hold today's price); it re-opens by itself after `ms` as a safety net. */
export function holdFeedReveal(ms = 3000) {
  revealOpen = false
  clearTimeout(revealFallback)
  revealFallback = setTimeout(releaseFeedReveal, ms)
  window.dispatchEvent(new Event(FEED_REVEAL_EVENT))
}

/** Open the gate: held cards roll to the pickup price now. */
export function releaseFeedReveal() {
  clearTimeout(revealFallback)
  if (revealOpen) return
  revealOpen = true
  window.dispatchEvent(new Event(FEED_REVEAL_EVENT))
}

const subscribeReveal = (onChange) => {
  window.addEventListener(FEED_REVEAL_EVENT, onChange)
  return () => window.removeEventListener(FEED_REVEAL_EVENT, onChange)
}

/** False while the store-discount overlay is playing. */
export function useFeedRevealOpen() {
  return useSyncExternalStore(subscribeReveal, () => revealOpen, () => true)
}

/** Whether Home should open with the overlay (pickup prices showing and not seen in this tab). */
export function overlayDueOnLoad() {
  if (!isRetainedUser() || read(OVERLAY_SEEN_KEY)) return false
  return getFeedPriceVariant() === 'roll' && getPickupSwitchOn()
}

/** 'address': whether Home should open with the store-address card (then the overlay). */
export function addressIntroDueOnLoad() {
  if (!isRetainedUser() || read(OVERLAY_SEEN_KEY)) return false
  return getFeedPriceVariant() === 'address' && getPickupSwitchOn()
}

/** 'popup': whether Home should open with the ticket pop-up above the product cards. */
export function popupDueOnLoad() {
  if (!isRetainedUser() || read(OVERLAY_SEEN_KEY)) return false
  return getFeedPriceVariant() === 'popup' && getPickupSwitchOn()
}

/** Play the store-discount overlay now (the address card calls it as it lands). */
export function playStoreDiscountOverlay() {
  window.dispatchEvent(new Event(FEED_OVERLAY_EVENT))
}

export function markOverlaySeen() {
  write(OVERLAY_SEEN_KEY, '1')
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
 *   variant         'roll' | 'address' | 'banner' | 'toggle' | 'coupon' | 'popup' | 'off' ('off' for a new shopper)
 *   switchOn        the banner's switch (meaningful in 'toggle')
 *   showPickupPrice cards show the pickup price in place of today's
 *   animated        'roll' / 'address' / 'popup': rolling prices and the store swap play
 *   pickupPrice     price → pickup price
 */
export function useFeedPickupPrice() {
  const [variant, switchState] = useSyncExternalStore(subscribe, snapshot, () => 'off:off').split(':')
  const switchOn = switchState === 'on'
  return {
    variant,
    switchOn,
    /* switchOn is also the Home delivery sheet's choice: Home delivery = today's prices */
    showPickupPrice: ['roll', 'address', 'banner', 'toggle', 'coupon', 'popup'].includes(variant) && switchOn,
    animated: variant === 'roll' || variant === 'address' || variant === 'popup',
    pickupPrice: pickupPriceOf,
  }
}
