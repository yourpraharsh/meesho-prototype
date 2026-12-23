import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { getMonthlyOrders, monthlyOrdersLine } from '../components/review/monthlyOrders'
import circleImg from '../assets/order-sot/confirmed-circle.svg'
import shadowImg from '../assets/order-sot/confirmed-shadow.svg'
import checkImg from '../assets/order-sot/confirmed-check.svg'
import { getPlacedOrders } from '../utils/orders'
import { DELIVERY_TYPE, getPickupSavings } from '../utils/deliveryTypes'
import { PICKUP_PROGRAMME } from '../utils/pickupComms'
import './OrderSuccess.css'

/** Splash stays up this long (the tick finishes drawing at ~1.1s), then the Order confirmed page. */
const HOME_AFTER_MS = 3200
/* a store-pickup order: once the tick has played, "Saved ₹X · Meesho Store Pickup Offer" takes its
   place, and the splash stays a little longer so it can be read */
const PICKUP_SAVED_AFTER_MS = 4300

/** The Meesho Store Pickup saving on the order just placed (all its lines), or 0 for home delivery. */
function pickupSavedOnLastOrder() {
  const placed = getPlacedOrders()
  const order = placed[0]
  if (!order || order.deliveryTypeId !== DELIVERY_TYPE.PICKUP) return 0
  const lines = order.cartOrderId ? placed.filter((o) => o.cartOrderId === order.cartOrderId) : [order]
  /* the shown payable is after the saving: total + saving keeps getPickupSavings' cap out of play */
  return lines.reduce(
    (sum, l) => sum + getPickupSavings({ orderTotal: (Number(l.payable) || 0) + 1000, qty: l.qty ?? 1 }),
    0,
  )
}

/* The check (Figma 9656:133978) is revealed through a mask whose stroke runs along its centre
   line, so it draws on like a pen stroke: short leg first, then the long one. The path starts
   and ends past the check's rounded ends so they are fully revealed. */
const CHECK_W = 43.7868
const CHECK_H = 32.6042
const CHECK_STROKE_PATH = 'M-0.3 12.6 L14.4 27.9 L44.3 -0.2'

/**
 * Order Confirmed splash (Figma fdR1rJfu0Yszfeb1Em0Hma · 167:27187): green screen, white
 * disc with an offset darker shadow, the green tick drawing itself, then "Order Confirmed!".
 */
export default function OrderSuccess() {
  const navigate = useNavigate()
  const location = useLocation()
  const payload = location.state
  /* retained: this month's order card, read once (the order is already recorded) */
  const [monthly] = useState(getMonthlyOrders)
  const [pickupSaved] = useState(pickupSavedOnLastOrder)

  useEffect(() => {
    if (payload?.payable == null) {
      navigate('/', { replace: true })
      return undefined
    }
    /* on to the Order confirmed page (OrderConfirmed.jsx) on both skins: iOS has its version now
       (23 Dec: the Liquid Glass footer and Continue Shopping, OrderConfirmed.css) */
    const homeTimer = window.setTimeout(
      () => navigate('/order/confirmed', { replace: true }),
      pickupSaved > 0 ? PICKUP_SAVED_AFTER_MS : HOME_AFTER_MS,
    )
    return () => clearTimeout(homeTimer)
  }, [navigate, payload?.payable, pickupSaved])

  if (payload?.payable == null) return null

  return (
    <div className={`order-success${monthly ? ' order-success--goal' : ''}`} role="status" aria-live="polite">
      {/* the tick and, on a store-pickup order, what the Meesho Store Pickup offer saved: one spot,
          the saving takes the tick's place once the tick has played */}
      <div className={`order-success-stage${pickupSaved > 0 ? ' order-success-stage--saved' : ''}`}>
      <div className="order-success-badge" aria-hidden>
        <img className="order-success-badge-shadow" src={shadowImg} alt="" />
        <img className="order-success-badge-circle" src={circleImg} alt="" />
        <svg
          className="order-success-badge-check"
          width={CHECK_W}
          height={CHECK_H}
          viewBox={`0 0 ${CHECK_W} ${CHECK_H}`}
        >
          <defs>
            <mask id="order-success-check-reveal" maskUnits="userSpaceOnUse" x="-8" y="-8" width="60" height="50">
              <path className="order-success-check-stroke" d={CHECK_STROKE_PATH} pathLength="1" />
            </mask>
          </defs>
          <image href={checkImg} width={CHECK_W} height={CHECK_H} mask="url(#order-success-check-reveal)" />
        </svg>
      </div>
      {pickupSaved > 0 && (
        <div className="order-success-saved">
          <p className="order-success-saved-amount">Saved ₹{pickupSaved}</p>
          <p className="order-success-saved-sub">{PICKUP_PROGRAMME} Offer</p>
        </div>
      )}
      </div>
      <h1 className="order-success-title">Order Confirmed!</h1>
      {monthly && <p className="order-success-goal">{monthlyOrdersLine(monthly)}</p>}
    </div>
  )
}
