import { RETAINED_PICKUP_SAVINGS } from '../utils/deliveryTypes'
import { setPickupSwitchOn, useFeedPickupPrice } from '../utils/feedPrice'
import { pickupCopy } from '../utils/pickupComms'
import storeIcon from '../assets/pdp-sot/size/soldby-store.svg'
import './PickupDiscountBanner.css'

/**
 * Top-of-feed comms for Pickup regulars (?feedPrice=banner | toggle): the store glyph and
 * "₹10 off applied on all products" in bold green — every card below is priced for UPI + store
 * pickup. 'toggle' adds an on / off switch (OFF = today's prices everywhere).
 */
/* ?feedPrice=coupon: the same message as a bold, taller coupon — a "₹10 OFF" stub, a dashed tear
   line with notches cut into the top and bottom edges, then the store glyph and the line */
function PickupDiscountCoupon() {
  /* wording: "store pickup", or their shop by name (utils/pickupComms) */
  const { eyebrow, title } = pickupCopy('coupon', RETAINED_PICKUP_SAVINGS)
  return (
    /* the white band behind it keeps the feed from showing round the coupon while it is pinned */
    <div className="pdc-wrap">
    <section className="pdc" aria-label={`₹${RETAINED_PICKUP_SAVINGS} off. ${eyebrow}. ${title}`}>
      <span className="pdc-stub" aria-hidden="true">
        <span className="pdc-amount">₹{RETAINED_PICKUP_SAVINGS}</span>
        <span className="pdc-off">OFF</span>
      </span>
      <span className="pdc-tear" aria-hidden="true" />
      <span className="pdc-main" aria-hidden="true">
        <span className="pdc-eyebrow">
          <span className="pdc-store" style={{ '--store-icon': `url("${storeIcon}")` }} />
          <span className="pdc-eyebrow-text">{eyebrow}</span>
        </span>
        <strong className="pdc-title">{title}</strong>
      </span>
    </section>
    </div>
  )
}

export default function PickupDiscountBanner() {
  const { variant, switchOn } = useFeedPickupPrice()
  if (variant === 'coupon') return switchOn ? <PickupDiscountCoupon /> : null
  if (variant !== 'banner' && variant !== 'toggle') return null
  const withToggle = variant === 'toggle'
  const on = switchOn
  /* 'banner' without its switch: hidden once Home delivery is picked (the delivery sheet) */
  if (!withToggle && !on) return null

  return (
    <section className={`pdb${on ? '' : ' pdb--off'}`} aria-label="Store pickup discount">
      <span className="pdb-logo" aria-hidden="true">
        <span className="pdb-logo-glyph" style={{ '--store-icon': `url("${storeIcon}")` }} />
      </span>
      <span className="pdb-text">
        {/* one line, no subtext (PM, 4 Dec) */}
        <strong className="pdb-title">
          {pickupCopy(on ? 'banner' : 'bannerOff', RETAINED_PICKUP_SAVINGS)}
        </strong>
      </span>
      {withToggle && (
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Store pickup prices"
          className={`pdb-switch${on ? ' pdb-switch--on' : ''}`}
          onClick={() => setPickupSwitchOn(!on)}
        >
          <span className="pdb-switch-track" aria-hidden="true">
            <span className="pdb-switch-thumb" />
          </span>
        </button>
      )}
    </section>
  )
}
