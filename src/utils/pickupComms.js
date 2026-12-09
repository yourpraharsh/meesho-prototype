/**
 * How Pickup regulars' discount comms name the pickup: today's "store pickup", or the regular's
 * own shop by name (their last store, e.g. "Dipak Kirana And Stores"), in three wordings:
 *   store  (default) "₹10 off applied on all products with store pickup"
 *   at     "₹10 off on all products at <shop>"
 *   from   "Pick up from <shop> · ₹10 off on all products"
 *   your   "Your store <shop> · ₹10 off on all products"
 * Applies to the feed banner / coupon, the Store-discount overlay card, the product page's offer
 * pill + free line, and the review page's top band. New shoppers never see any of it.
 *
 * Picked on the tester gate's "Pickup regular variants" step; ?comms=store|at|from|your
 * pre-selects (read once into sessionStorage, then taken out of the address bar).
 */
import { IS_DUO_COVER } from './duoCoverEmbed'
import { getRetainedProfile } from './retained'
import { isRetainedUser } from './testPincode'

export const COMMS_VARIANTS = ['store', 'at', 'from', 'your']
const DEFAULT_COMMS = 'store'
const KEY = 'meesho-pickup-comms'

const read = () => {
  try {
    return window.sessionStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function setCommsVariant(value) {
  try {
    if (value == null) window.sessionStorage.removeItem(KEY)
    else if (COMMS_VARIANTS.includes(value)) window.sessionStorage.setItem(KEY, value)
  } catch {
    /* storage unavailable: the default applies */
  }
}

if (typeof window !== 'undefined' && !IS_DUO_COVER) {
  const url = new URL(window.location.href)
  const asked = url.searchParams.get('comms')
  if (asked != null) {
    if (COMMS_VARIANTS.includes(asked)) setCommsVariant(asked)
    url.searchParams.delete('comms')
    window.history.replaceState(window.history.state, '', url)
  }
}

/** True once the moderator (or a link) has picked a wording for this tab. */
export const commsChosen = () => COMMS_VARIANTS.includes(read())

/** 'store' | 'at' | 'from' | 'your' for a Pickup regular; 'store' for everyone else. */
export function getCommsVariant() {
  if (!isRetainedUser()) return DEFAULT_COMMS
  const stored = read()
  return COMMS_VARIANTS.includes(stored) ? stored : DEFAULT_COMMS
}

/** Their shop's name (the last store), or null. */
export const pickupShopName = () => (isRetainedUser() ? getRetainedProfile().lastStore?.name ?? null : null)

/**
 * The copy for one surface in the current wording. `amount` is the per-item saving (₹10).
 *   banner   one line for the feed's sticky strip (bannerOff: the toggle's OFF line)
 *   coupon   { eyebrow, title } beside the coupon's "₹10 OFF" stub
 *   overlay  { eyebrow, sub } on the overlay's green card (around its big "₹10 OFF")
 *   review   { strong, rest } for the review page's top band
 *   pdpPill  the product page's offer pill title; pdpFree  the line under the COD price
 */
export function pickupCopy(surface, amount, variant = getCommsVariant(), shop = pickupShopName()) {
  const v = shop ? variant : 'store'
  const off = `₹${amount} off`
  const copy = {
    store: {
      banner: `${off} applied on all products with store pickup`,
      bannerOff: `Get ${off} on all products with store pickup`,
      coupon: { eyebrow: 'Store pickup discount', title: 'Applied on all products' },
      overlay: { eyebrow: 'Store discount', sub: 'on every item with store pickup' },
      review: { strong: `Store discount of ₹${amount}`, rest: 'already applied' },
      pdpPill: 'UPI + Store offer',
      pdpFree: 'Free store pickup',
    },
    at: {
      banner: `${off} on all products at ${shop}`,
      bannerOff: `Get ${off} on all products at ${shop}`,
      coupon: { eyebrow: shop, title: 'Applied on all products' },
      overlay: { eyebrow: `At ${shop}`, sub: 'on every item you pick up there' },
      review: { strong: `₹${amount} off at ${shop}`, rest: 'applied' },
      pdpPill: `${shop} offer`,
      pdpFree: `Free pickup at ${shop}`,
    },
    from: {
      banner: `Pick up from ${shop} · ${off} on all products`,
      bannerOff: `Pick up from ${shop} to get ${off} on all products`,
      coupon: { eyebrow: 'Pick up from', title: shop },
      overlay: { eyebrow: `Pick up from ${shop}`, sub: 'and save on every item' },
      review: { strong: `₹${amount} off`, rest: `for picking up from ${shop}` },
      pdpPill: `Pick up from ${shop}`,
      pdpFree: `Free pickup from ${shop}`,
    },
    your: {
      banner: `Your store ${shop} · ${off} on all products`,
      bannerOff: `Get ${off} on all products at your store ${shop}`,
      coupon: { eyebrow: 'Your store', title: shop },
      overlay: { eyebrow: `Your store, ${shop}`, sub: 'on every item you pick up' },
      review: { strong: `Your store ${shop}:`, rest: `₹${amount} off applied` },
      pdpPill: `Your store ${shop} offer`,
      pdpFree: `Free pickup at your store`,
    },
  }
  return copy[v][surface]
}
