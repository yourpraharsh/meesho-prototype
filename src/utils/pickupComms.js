/**
 * How Pickup regulars' discount comms name the pickup: their own shop by name (their last store,
 * e.g. "Dipak Kirana And Stores") wherever the copy said "store" — the feed banner / coupon, the
 * Store-discount overlay card, the product page's free line, and the review page's top band. The
 * product page's offer bubble keeps the programme's own name, "UPI + Meesho Store Pickup". Without
 * a known shop (and for everyone else) it falls back to "store pickup".
 *   store  "₹10 off applied on all products with store pickup"          (no shop known)
 *   shop   "₹10 off applied on all products at Dipak Kirana And Stores"  (Pickup regulars)
 */
import { getRetainedProfile } from './retained'
import { isRetainedUser } from './testPincode'

/** Their shop's name (the last store), or null. */
export const pickupShopName = () => (isRetainedUser() ? getRetainedProfile().lastStore?.name ?? null : null)

/** 'shop' for a Pickup regular whose shop is known; 'store' otherwise. */
export function getCommsVariant() {
  return pickupShopName() ? 'shop' : 'store'
}

/**
 * The copy for one surface: their shop by name, or "store pickup" without one. `amount` is the
 * per-item saving (₹10).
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
      pdpPill: 'UPI + Meesho Store Pickup',
      pdpFree: 'Free store pickup',
    },
    shop: {
      banner: `${off} applied on all products at ${shop}`,
      bannerOff: `Get ${off} on all products at ${shop}`,
      coupon: { eyebrow: shop, title: 'Applied on all products' },
      overlay: { eyebrow: `${shop} discount`, sub: 'on every item you pick up there' },
      review: { strong: `${shop} discount of ₹${amount}`, rest: 'already applied' },
      pdpPill: 'UPI + Meesho Store Pickup', /* the programme's name on the PDP, not the shop's */
      pdpFree: `Free pickup at ${shop}`,
    },
  }
  return copy[v][surface]
}
