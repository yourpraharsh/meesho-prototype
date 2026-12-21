/**
 * How Pickup regulars' discount comms name the pickup: always the programme, "Meesho Store Pickup",
 * in every variant — the feed banner / coupon, the store-discount overlay and tickets, the product
 * page's offer bubble and free line, and the review page's top band. Their shop's name appears
 * only in Home's "Delivering to" bar (he asked: "everywhere keep comms as meesho store pickup in
 * all variants, only in delivering to in top have the store name").
 */
import { getRetainedProfile } from './retained'
import { isRetainedUser } from './testPincode'

/** The programme's name, as every discount line says it. */
export const PICKUP_PROGRAMME = 'Meesho Store Pickup'

/** Their shop's name (the last store), or null — for "Delivering to" only, never the comms. */
export const pickupShopName = () => (isRetainedUser() ? getRetainedProfile().lastStore?.name ?? null : null)

/**
 * The copy for one surface. `amount` is the per-item saving (₹10).
 *   banner   one line for the feed's sticky strip (bannerOff: the toggle's OFF line)
 *   coupon   { eyebrow, title } beside the coupon's "₹10 OFF" stub
 *   overlay  { eyebrow, sub } around the overlay's / ticket's big "₹10 OFF"
 *   review   { strong, rest } for the review page's top band: "₹10 OFF" big and bold, first
 *   pdpPill  the product page's offer bubble name; pdpFree  the line under the COD price
 */
export function pickupCopy(surface, amount) {
  const off = `₹${amount} off`
  const copy = {
    banner: `${off} applied on all products with ${PICKUP_PROGRAMME}`,
    bannerOff: `Get ${off} on all products with ${PICKUP_PROGRAMME}`,
    coupon: { eyebrow: PICKUP_PROGRAMME, title: 'Applied on all products' },
    overlay: { eyebrow: PICKUP_PROGRAMME, sub: 'on every item you pick up' },
    review: { strong: `₹${amount} OFF`, rest: `${PICKUP_PROGRAMME} discount already applied` },
    pdpPill: `UPI + ${PICKUP_PROGRAMME}`,
    pdpFree: `Free ${PICKUP_PROGRAMME}`,
  }
  return copy[surface]
}
