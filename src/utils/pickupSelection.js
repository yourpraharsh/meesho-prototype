/**
 * "Optimise selection" lab for Pickup regulars (isRetainedUser): how the review page and the
 * Quick Buy sheet present home delivery vs store pickup.
 *   top  — store pickup pre-selected and listed first, above home delivery (default)
 *   hide — home delivery hidden: the "Delivery to" area shows the store, Change reveals home
 *   last — the last checkout's choice, nothing reordered or hidden (comparison)
 *
 * Demo switch: ?sel=top|hide|last, read once into sessionStorage and taken out of the address
 * bar (as homeBar.js does with ?homeBar). New shoppers and COD testers never see a variant.
 */
import { IS_DUO_COVER } from './duoCoverEmbed'
import { isRetainedUser } from './testPincode'

export const PICKUP_SELECTION_VARIANTS = ['top', 'hide', 'last']
const DEFAULT_VARIANT = 'top'
const KEY = 'meesho-pickup-sel'

const read = () => {
  try {
    return window.sessionStorage.getItem(KEY)
  } catch {
    return null
  }
}

/* read once per page load, then stripped (not in the Duo cover copy, which mirrors the app) */
if (typeof window !== 'undefined' && !IS_DUO_COVER) {
  const url = new URL(window.location.href)
  const asked = url.searchParams.get('sel')
  if (asked != null) {
    if (PICKUP_SELECTION_VARIANTS.includes(asked)) {
      try {
        window.sessionStorage.setItem(KEY, asked)
      } catch {
        /* storage unavailable: the default applies */
      }
    }
    url.searchParams.delete('sel')
    window.history.replaceState(window.history.state, '', url)
  }
}

/** 'top' | 'hide' | 'last' for a Pickup regular; null for everyone else (unchanged flow). */
export function getPickupSelectionVariant() {
  if (!isRetainedUser()) return null
  const stored = read()
  return PICKUP_SELECTION_VARIANTS.includes(stored) ? stored : DEFAULT_VARIANT
}

/** True when the variant pre-selects store pickup and lists it first ('top' and 'hide'). */
export const pickupFirst = (variant) => variant === 'top' || variant === 'hide'
