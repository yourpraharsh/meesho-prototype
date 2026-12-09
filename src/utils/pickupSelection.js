/**
 * "Optimise selection" for Pickup regulars (isRetainedUser) on the review page and the Quick Buy
 * sheet. The two explored versions are merged into one (PM, 3 Dec): store pickup is selected by
 * default and home delivery sits under Change — the "Delivery to" area shows the store, and
 * Change reveals both options with pickup on top ('hide' in the code below).
 * The old 'top' / 'last' versions are no longer offered; a ?sel= link is just taken out of the
 * address bar. New shoppers and COD testers never see any of it.
 */
import { IS_DUO_COVER } from './duoCoverEmbed'
import { isRetainedUser } from './testPincode'

export const PICKUP_SELECTION_VARIANTS = ['top', 'hide', 'last']
const KEY = 'meesho-pickup-sel'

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

/** How a Pickup regular's delivery choice is laid out (null for everyone else): 'top' — store
 *  pickup selected, Home delivery listed right under it — on the review page and the Quick Buy
 *  sheet alike (PM, 3–4 Dec). */
export function getPickupSelectionVariant() {
  return isRetainedUser() ? 'top' : null
}

/** True when the variant pre-selects store pickup and lists it first ('top' and 'hide'). */
export const pickupFirst = (variant) => variant === 'top' || variant === 'hide'
