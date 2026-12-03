import { setPickupSwitchOn, useFeedPickupPrice } from '../utils/feedPrice'
import './PickupPriceSwitch.css'

/**
 * "Self pickup" switch for Home's "Delivering to" strip (?feedPrice=switch, Pickup regulars only).
 * ON = feed cards show the pickup price. Anyone else gets `fallback` (the strip's chevron).
 */
export default function PickupPriceSwitch({ fallback = null }) {
  const { variant, switchOn } = useFeedPickupPrice()
  if (variant !== 'switch') return fallback

  return (
    <button
      type="button"
      role="switch"
      aria-checked={switchOn}
      className={`pickup-price-switch${switchOn ? ' pickup-price-switch--on' : ''}`}
      onClick={() => setPickupSwitchOn(!switchOn)}
    >
      <span className="pickup-price-switch-label">Self pickup</span>
      <span className="pickup-price-switch-track" aria-hidden="true">
        <span className="pickup-price-switch-thumb" />
      </span>
    </button>
  )
}
