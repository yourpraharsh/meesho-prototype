import { useNavigate } from 'react-router-dom'
import BottomNav from '../components/BottomNav'
import { deliveryOtp, getOrdersForListing, isOutForDelivery, shortEta } from '../utils/orders'
import { DELIVERY_TYPE } from '../utils/deliveryTypes'
import { isRetainedUser } from '../utils/retained'
import { listingStatus } from '../components/order/odp/orderHelpers.js'
import { LgFilter, LgSearch, skinIcon } from '../components/ios/LiquidIcons'
import './OrderListing.css'

const IMAGE_FALLBACK = 'https://placehold.co/400x400/e2e8f0/64748b?text=Product'

const SearchIconSot = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.8-3.8" strokeLinecap="round" />
  </svg>
)

const FilterIconSot = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
    <path d="M4 7h16M7 12h10M10 17h4" />
  </svg>
)
/* iOS: the Liquid Glass icon set (the search glyph keeps the pill's 20px slot) */
const SearchIcon = skinIcon(LgSearch, SearchIconSot, { style: { margin: -2 } })
const FilterIcon = skinIcon(LgFilter, FilterIconSot, { style: { margin: -1 } })

const ChevronIcon = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
    <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/* the Mall seal from the Home product cards (public/badges/mall-seal.svg): a round, scalloped
   badge with the tick cut out, so the pill's purple shows through it */
const MallBadgeIcon = () => (
  <svg viewBox="0 0 10 10" width="14" height="14" aria-hidden>
    <path fillRule="evenodd" clipRule="evenodd" fill="#fff" d="M7.35725 0.371108C7.25787 0.0566865 6.89889 -0.0920088 6.60629 0.0600531L5.24479 0.767622C5.09134 0.847371 4.90866 0.84737 4.75521 0.767622L3.39371 0.0600529C3.10111 -0.092009 2.74212 0.0566874 2.64275 0.371109L2.18035 1.83416C2.12824 1.99906 1.99906 2.12823 1.83416 2.18035L0.371108 2.64275C0.056687 2.74213 -0.0920089 3.10111 0.0600529 3.3937L0.767622 4.75521C0.847371 4.90866 0.847371 5.09134 0.767622 5.24479L0.0600533 6.6063C-0.0920086 6.89889 0.0566878 7.25787 0.371109 7.35725L1.83416 7.81965C1.99906 7.87177 2.12824 8.00094 2.18035 8.16584L2.64275 9.62889C2.74213 9.94331 3.10111 10.092 3.3937 9.93995L4.75521 9.23238C4.90866 9.15263 5.09134 9.15263 5.24479 9.23238L6.60629 9.93995C6.89889 10.092 7.25787 9.94331 7.35725 9.62889L7.81965 8.16584C7.87177 8.00094 8.00094 7.87177 8.16584 7.81965L9.62889 7.35725C9.94331 7.25787 10.092 6.89889 9.93995 6.60629L9.23238 5.24479C9.15263 5.09134 9.15263 4.90866 9.23238 4.75521L9.93995 3.3937C10.092 3.10111 9.94331 2.74213 9.62889 2.64275L8.16584 2.18035C8.00094 2.12823 7.87177 1.99906 7.81965 1.83416L7.35725 0.371108ZM2.41769 4.74986C2.67238 4.49517 2.95659 4.36644 3.21128 4.62113L4.41604 5.82589L6.85576 3.38616C7.11045 3.13147 7.38945 3.26541 7.64413 3.5201C7.89883 3.77479 8.0415 4.04504 7.78681 4.29973L4.88698 7.19957C4.5474 7.53916 4.25894 7.51342 3.91936 7.17383L2.289 5.54344C2.03431 5.28875 2.163 5.00455 2.41769 4.74986Z" />
  </svg>
)

/** Order Listing Page (OLP) — "My Orders" tab. */
export default function OrderListing() {
  const navigate = useNavigate()
  const orders = getOrdersForListing()
  /* Pickup regular: at the store / picked up / refunded read as they do on the order page */
  const retained = isRetainedUser()

  return (
    <div className="olp has-bottom-nav">
      <header className="olp-header">
        <h1 className="olp-title">My Orders</h1>
      </header>

      <div className="olp-toolbar">
        <label className="olp-search">
          <SearchIcon />
          <input className="olp-search-input" type="search" placeholder="Search orders" />
        </label>
        <button type="button" className="olp-filters">
          <FilterIcon /> Filters
        </button>
      </div>

      <ul className="olp-list">
        {orders.map((order) => {
          const isPickup = order.deliveryTypeId === DELIVERY_TYPE.PICKUP
          const outForDelivery = isOutForDelivery(order)
          const pickupText = retained && isPickup ? listingStatus(order) : null
          return (
            <li key={order.id}>
              <button
                type="button"
                className="olp-card"
                onClick={() => navigate(`/orders/${order.id}`)}
              >
                <img
                  className="olp-card-img"
                  src={order.image || IMAGE_FALLBACK}
                  alt=""
                  onError={(e) => {
                    e.currentTarget.onerror = null
                    e.currentTarget.src = IMAGE_FALLBACK
                  }}
                />
                <span className="olp-card-body">
                  <span className="olp-card-status">
                    {pickupText?.status ?? (outForDelivery ? 'Out for Delivery' : 'Order Placed')}
                  </span>
                  {pickupText ? (
                    <span className="olp-card-eta">{pickupText.line}</span>
                  ) : outForDelivery ? (
                    /* the OTP to give the delivery partner, right on the card */
                    <span className="olp-card-eta">
                      Delivery OTP <b className="olp-otp">{deliveryOtp(order)}</b>
                    </span>
                  ) : (
                    <span className="olp-card-eta">
                      {isPickup ? 'Store pickup by ' : 'Delivery by '}
                      {shortEta(order.etaLabel)}
                    </span>
                  )}
                  <span className="olp-card-meta">
                    {order.sizeLabel && (
                      <>
                        Size: {order.sizeLabel}
                        <span className="olp-dot" aria-hidden />
                      </>
                    )}
                    Qty: {order.qty ?? 1}
                  </span>
                  <span className="olp-card-chips">
                    <span className="olp-chip olp-chip--mall">
                      <MallBadgeIcon /> Mall
                    </span>
                  </span>
                </span>
                <span className="olp-card-chevron" aria-hidden>
                  <ChevronIcon />
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <BottomNav active="orders" />
    </div>
  )
}
