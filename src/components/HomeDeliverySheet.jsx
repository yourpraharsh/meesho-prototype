import { useMemo } from 'react'
import { DELIVERY_TYPE } from '../utils/deliveryTypes'
import { getRetainedProfile, rememberCheckout } from '../utils/retained'
import { setPickupSwitchOn, useFeedPickupPrice } from '../utils/feedPrice'
import {
  DeliveryTypeSection,
  DeliveryTypeSheets,
  useDeliveryTypeChoice,
} from './review/DeliveryTypeSection'
import { useCheckoutAddress } from './review/useCheckoutAddress'
import '../styles/review-sot/review.css'
import './HomeDeliverySheet.css'

/* the sheet has no order: the cards carry the per-item saving ("Save ₹10") instead of totals */
const NOMINAL_ORDER = { orderTotal: 1000, qtyTotal: 1, totalDiscount: 0, mrp: 1000 }

/**
 * Home "Delivering to <store>" → this bottom sheet (Pickup regulars): the review page's own
 * delivery selection — store pickup first with their store (Change store, See Map, Call Store),
 * home delivery under it. The pick applies to the whole feed: store pickup = pickup prices,
 * Home delivery = today's prices; a new store becomes their store everywhere.
 */
export default function HomeDeliverySheet({ onClose, onStoreChange }) {
  const { switchOn } = useFeedPickupPrice()
  const { address } = useCheckoutAddress('home')
  const profile = useMemo(() => getRetainedProfile(), [])
  const deliveryTypeId = switchOn ? DELIVERY_TYPE.PICKUP : DELIVERY_TYPE.HOME

  const choice = useDeliveryTypeChoice({
    order: NOMINAL_ORDER,
    address,
    deliveryTypeId,
    onSelectDeliveryType: (id) => setPickupSwitchOn(id === DELIVERY_TYPE.PICKUP),
    initialStoreId: profile.lastStoreId,
    onStoreChange: (id) => {
      rememberCheckout({ deliveryTypeId: DELIVERY_TYPE.PICKUP, storeId: id })
      onStoreChange?.(id)
    },
    autoOpenEdu: false,
    lastChoice: { deliveryTypeId: DELIVERY_TYPE.PICKUP, storeId: profile.lastStoreId },
    selection: 'top',
  })
  /* no totals to show: the pickup card says "Save ₹10" beside its label instead */
  const shown = {
    ...choice,
    showPickupPrice: false,
    showHomePrice: false,
    treatment: { ...(choice.treatment ?? {}), showSaveHint: true },
  }

  return (
    <>
      <div className="hds-backdrop" onClick={onClose}>
        <div
          className="hds-sheet"
          role="dialog"
          aria-modal="true"
          aria-label="Select delivery type"
          onClick={(e) => e.stopPropagation()}
        >
          <span className="hds-grabber" aria-hidden="true" />
          <button type="button" className="hds-close" onClick={onClose} aria-label="Close">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
          <div className="review-shell dtr dtr--cart hds-body">
            <DeliveryTypeSection choice={shown} deliveryEta={null} onChangeAddress={null} />
          </div>
          <div className="hds-footer">
            <button type="button" className="hds-done" onClick={onClose}>
              Done
            </button>
          </div>
        </div>
      </div>
      {/* the review page's own store list and Call Store sheets */}
      <DeliveryTypeSheets choice={choice} />
    </>
  )
}
