/**
 * Checkout for Pickup regulars (isRetainedUser):
 *   sheet (default) — Buy Now opens a bottom sheet with delivery and payment (pay from the
 *                     product page) and the cart goes straight to payment (two steps)
 *   pages           — the usual review and payment pages: the review opens on store pickup with
 *                     home delivery under Change (pickupSelection.js), then payment
 * Demo switch: ?checkout=sheet|pages (old links: bold → sheet, soft → pages), read once into
 * sessionStorage and taken out of the address bar. New shoppers and COD testers see neither.
 */
import { IS_DUO_COVER } from './duoCoverEmbed'
import { isRetainedUser } from './testPincode'

export const CHECKOUT_VARIANTS = ['sheet', 'pages']
const ALIASES = { bold: 'sheet', soft: 'pages' }
const DEFAULT_VARIANT = 'sheet'
const normalise = (v) => ALIASES[v] ?? v
const KEY = 'meesho-checkout-variant'

const read = () => {
  try {
    return window.sessionStorage.getItem(KEY)
  } catch {
    return null
  }
}

if (typeof window !== 'undefined' && !IS_DUO_COVER) {
  const url = new URL(window.location.href)
  const raw = url.searchParams.get('checkout')
  const asked = raw == null ? null : normalise(raw)
  if (raw != null) {
    if (CHECKOUT_VARIANTS.includes(asked)) {
      try {
        window.sessionStorage.setItem(KEY, asked)
      } catch {
        /* storage unavailable: the default applies */
      }
    }
    url.searchParams.delete('checkout')
    window.history.replaceState(window.history.state, '', url)
  }
}

/** True once the moderator (or a link) has picked a checkout for this tab. */
export const checkoutChosen = () => CHECKOUT_VARIANTS.includes(normalise(read()))

/** The tester gate's pick (null forgets it). */
export function setCheckoutVariant(value) {
  try {
    if (value == null) window.sessionStorage.removeItem(KEY)
    else if (CHECKOUT_VARIANTS.includes(normalise(value))) window.sessionStorage.setItem(KEY, normalise(value))
  } catch {
    /* storage unavailable: the default applies */
  }
}

/** 'sheet' | 'pages' for a Pickup regular; null for everyone else. */
export function getCheckoutVariant() {
  if (!isRetainedUser()) return null
  const stored = normalise(read())
  return CHECKOUT_VARIANTS.includes(stored) ? stored : DEFAULT_VARIANT
}

/** The bottom-sheet checkout (Quick Buy + two-step cart) for this shopper. */
export const isBoldCheckout = () => getCheckoutVariant() === 'sheet'
