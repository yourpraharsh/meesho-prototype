import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { RETAINED_PICKUP_SAVINGS } from '../utils/deliveryTypes'
import {
  FEED_OVERLAY_EVENT,
  holdFeedReveal,
  markOverlaySeen,
  overlayDueOnLoad,
  releaseFeedReveal,
} from '../utils/feedPrice'
import priceDropArrow from '../assets/cart-sot/cart-price-drop-arrow.svg'
import confettiIcon from '../assets/cart-sot/savings-confetti.svg'
import storeIcon from '../assets/pdp-sot/size/soldby-store.svg'
import { pickupCopy } from '../utils/pickupComms'
import './StoreDiscountOverlay.css'

/* beats (ms): the green card pops in (0–0.45s), then the arrow drops (0.65–1.65s), the overlay
   fades (to 2.2s) and only then do the prices start rolling (≈1.6s, RollingNumber) */
const RELEASE_AT = 2050
const END_AT = 2200

const reducedMotion = () =>
  typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

/** Big green arrow drop over Home's feed — "Store discount" — just before the pickup prices
 *  roll down (feedPrice drop / switch ON, Pickup regulars only). */
export default function StoreDiscountOverlay() {
  const [run, setRun] = useState(0)

  const play = useCallback(() => {
    if (reducedMotion()) {
      releaseFeedReveal()
      return
    }
    holdFeedReveal()
    markOverlaySeen()
    setRun((n) => n + 1)
  }, [])

  /* on Home's first show of pickup prices in this tab: shut the gate before the first paint */
  useLayoutEffect(() => {
    if (overlayDueOnLoad()) play()
  }, [play])

  /* every Self pickup switch ON */
  useEffect(() => {
    window.addEventListener(FEED_OVERLAY_EVENT, play)
    return () => window.removeEventListener(FEED_OVERLAY_EVENT, play)
  }, [play])

  /* one run: the gate stays shut until the arrow lands, then the overlay fades away
     (re-holding on each start keeps it right under StrictMode's double effects) */
  useEffect(() => {
    if (!run) return undefined
    holdFeedReveal()
    const release = setTimeout(releaseFeedReveal, RELEASE_AT)
    const end = setTimeout(() => setRun(0), END_AT)
    return () => {
      clearTimeout(release)
      clearTimeout(end)
      releaseFeedReveal()
    }
  }, [run])

  if (!run) return null
  /* wording: "store pickup", or their shop by name (utils/pickupComms) */
  const overlayCopy = pickupCopy('overlay', RETAINED_PICKUP_SAVINGS)
  return (
    <div key={run} className="sdo" role="status">
      <span className="sdo-sr">{`${overlayCopy.eyebrow}: ₹${RETAINED_PICKUP_SAVINGS} off ${overlayCopy.sub}`}</span>
      <div className="sdo-scrim" aria-hidden="true" />
      <div className="sdo-stack" aria-hidden="true">
        {/* 1 · the green card: store icon, "Store discount", a big ₹10 OFF between DS confetti */}
        <div className="sdo-card">
          <span className="sdo-card-store">
            <span className="sdo-card-store-glyph" style={{ '--store-icon': `url("${storeIcon}")` }} />
          </span>
          <span className="sdo-card-eyebrow">{overlayCopy.eyebrow}</span>
          <span className="sdo-card-amount">
            <img className="sdo-card-confetti" src={confettiIcon} alt="" />
            ₹{RETAINED_PICKUP_SAVINGS} OFF
            <img className="sdo-card-confetti sdo-card-confetti--flip" src={confettiIcon} alt="" />
          </span>
          <span className="sdo-card-sub">{overlayCopy.sub}</span>
        </div>
        {/* 2 · then the design system's price-drop glyph (cart SoT) drops down */}
        <div className="sdo-arrow-lane">
          <img className="sdo-arrow" src={priceDropArrow} width="96" height="96" alt="" />
        </div>
      </div>
    </div>
  )
}
