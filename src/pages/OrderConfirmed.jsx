import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getPlacedOrders } from '../utils/orders'
import { DELIVERY_TYPE, getPickupStores } from '../utils/deliveryTypes'
import { PLACEHOLDER_ADDRESSES } from '../utils/checkoutConfig'
import { getSelectedPincode } from '../utils/testPincode'
import { getProductsForGrid } from '../data/products'
import { getHeroImageForProduct } from '../data/categoryProductImages'
import { CATEGORY_FALLBACK_IMG, HOME_SUBCATEGORIES } from '../constants/homeCategoryNav'
import { StoreCard, StoreFaqSheet } from '../components/review/DeliveryTypeSection'
import PaymentBrandIcon from '../components/review/PaymentBrandIcon'
import confettiIcon from '../assets/cart-sot/savings-confetti.svg'
import tickIcon from '../assets/odp-sot/tick.svg'
import locationIcon from '../assets/odp-sot/location.svg'
import truckIcon from '../assets/review-sot/eta-truck.svg'
import shareIcon from '../assets/account/share-jamun.svg'
import loanHand from '../assets/loans/loan-cash-hand.svg'
import '../components/review/DeliveryTypeReview.css'
import '../styles/review-sot/review.css'
import './OrderConfirmed.css'

/* "Buy with your order": three of Home's category tiles */
const CROSS_SELL = ['coords', 'sarees', 'lipsticks']

const brandOf = (methodId = '') =>
  ['phonepe', 'gpay', 'paytm'].find((b) => String(methodId).includes(b)) ?? null

const methodLabel = (methodId = '') => {
  if (methodId === 'cod') return 'Cash on Delivery'
  if (String(methodId).includes('phonepe')) return 'PhonePe'
  if (String(methodId).includes('gpay')) return 'Google Pay'
  if (String(methodId).includes('paytm')) return 'Paytm'
  if (methodId === 'pay_later') return 'Meesho Pay Later'
  return 'Pay Online'
}

const ChevronRight = () => (
  <svg className="ocp-chevron" viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden>
    <path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/**
 * Order confirmed (after the green splash, Android and iOS), as in the app: the mint "Order confirmed ·
 * Saved ₹N" band, where it goes, the products with their date, the payment, a loans card,
 * "Buy with your order" and Continue Shopping.
 * A store-pickup order says where to collect it instead of "Deliver to <name> · address": "Pick up
 * from Meesho Pickup Store" with the store card (photo, name, m-Store badge, landmark, walk, See
 * Map, Call Store) as on the review page, no contact number, and its products read "Ready for
 * pickup by <date>" (no icons on either line).
 */
export default function OrderConfirmed() {
  const navigate = useNavigate()
  const [placed] = useState(() => getPlacedOrders())
  const order = placed[0] ?? null
  const [faqStore, setFaqStore] = useState(null)

  useEffect(() => {
    if (!order) navigate('/', { replace: true })
  }, [order, navigate])

  /* a cart order is one record per line, grouped by cartOrderId */
  const lines = useMemo(
    () => (order?.cartOrderId ? placed.filter((o) => o.cartOrderId === order.cartOrderId) : order ? [order] : []),
    [placed, order],
  )
  const isPickup = order?.deliveryTypeId === DELIVERY_TYPE.PICKUP
  const store = useMemo(() => {
    if (!isPickup) return null
    const stores = getPickupStores()
    return stores.find((s) => s.id === order.storeId) ?? (order.storeName ? { ...stores[0], name: order.storeName } : stores[0])
  }, [isPickup, order])
  const address = useMemo(() => {
    const home = PLACEHOLDER_ADDRESSES[0]
    const pin = getSelectedPincode()
    return pin ? { ...home, line: 'B404, SJR Complex, Untkhana Rd, Nagpur, Maharashtra', pin } : home
  }, [])
  const tiles = useMemo(() => {
    const products = getProductsForGrid()
    return CROSS_SELL.map((id) => HOME_SUBCATEGORIES.find((c) => c.id === id))
      .filter(Boolean)
      .map((c) => {
        const p = products.find((x) => x.categoryId === c.categoryId)
        return { ...c, image: (p && (getHeroImageForProduct(p) || p.hero_image_url)) || CATEGORY_FALLBACK_IMG }
      })
  }, [])

  if (!order) return null
  const saved = lines.reduce((sum, l) => sum + (Number(l.saved) || 0), 0)
  const payable = lines.reduce((sum, l) => sum + (Number(l.payable) || 0), 0)
  const paidOnline = order.paymentMethodId && order.paymentMethodId !== 'cod'
  const brand = brandOf(order.paymentMethodId)
  const goHome = () => navigate('/', { replace: true })

  return (
    <div className="ocp">
      {/* ── the mint band: tick, "Order confirmed", what they saved ── */}
      <header className="ocp-top">
        <span className="ocp-tick" aria-hidden>
          <span className="ocp-tick-glyph" style={{ '--tick': `url("${tickIcon}")` }} />
        </span>
        <div className="ocp-top-text">
          <h1 className="ocp-title">Order confirmed</h1>
          {saved > 0 && (
            <p className="ocp-saved">
              Saved ₹{saved}
              <img src={confettiIcon} alt="" aria-hidden />
            </p>
          )}
        </div>
        <button type="button" className="ocp-close" aria-label="Close" onClick={goHome}>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden>
            <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      </header>

      {/* ── where it goes: the pickup store, or the home address ── */}
      {isPickup && store ? (
        <section className="ocp-section ocp-where" aria-label="Pick up from">
          <p className="ocp-where-title">
            Pick up from <strong>Meesho Pickup Store</strong>
          </p>
          {/* inside the review page's own containers, so the card is styled exactly as there (the
              pin and walk icons in their blue bubbles, the type, See Map / Call Store) */}
          <div className="ocp-store dtr">
            <div className="dtr-delivery">
              <StoreCard store={store} bare onCallStore={() => setFaqStore(store)} />
            </div>
          </div>
        </section>
      ) : (
        <section className="ocp-section ocp-where" aria-label="Deliver to">
          <p className="ocp-where-title">
            <img className="ocp-where-icon ocp-where-icon--pin" src={locationIcon} alt="" aria-hidden />
            Deliver to <strong>{address.name}</strong>
          </p>
          <p className="ocp-where-line ocp-where-line--indent">
            {address.line} - <strong>{address.pin}</strong>
          </p>
          <p className="ocp-where-line ocp-where-line--indent">
            Contact Number - <strong>{address.phone}</strong>
          </p>
        </section>
      )}

      {/* ── the products ── */}
      <section className="ocp-section ocp-products">
        <div className="ocp-products-head">
          <span className="ocp-products-count">
            {lines.length} Product{lines.length > 1 ? 's' : ''}
          </span>
          <button type="button" className="ocp-track" onClick={() => navigate(`/orders/${order.id}`)}>
            Track order <ChevronRight />
          </button>
        </div>
        {lines.map((line) => (
          <article key={line.id} className="ocp-item">
            <p className={`ocp-item-date${isPickup ? ' ocp-item-date--pickup' : ''}`}>
              {!isPickup && <img src={truckIcon} alt="" aria-hidden />}
              {isPickup ? 'Ready for pickup by' : 'Delivery by'} <strong>{line.etaLabel}</strong>
            </p>
            <div className="ocp-item-main">
              {line.image ? <img className="ocp-item-img" src={line.image} alt="" /> : <span className="ocp-item-img" />}
              <div className="ocp-item-info">
                <p className="ocp-item-price">₹{line.payable}</p>
                <p className="ocp-item-meta">
                  Size: {line.sizeLabel ?? 'Free Size'} <span aria-hidden>•</span> Qty: {line.qty ?? 1}
                </p>
                <p className="ocp-item-meta">All issue easy returns</p>
              </div>
            </div>
            <div className="ocp-share">
              <img className="ocp-share-icon" src={confettiIcon} alt="" aria-hidden />
              <span className="ocp-share-text">
                <strong>Got a great deal on this product!</strong>
                Share with others too
              </span>
              <button type="button" className="ocp-share-btn">
                <img src={shareIcon} alt="" aria-hidden /> Share
              </button>
            </div>
          </article>
        ))}
      </section>

      {/* ── a loans card, then the payment ── */}
      <section className="ocp-section ocp-promo">
        <img className="ocp-promo-art" src={loanHand} alt="" aria-hidden />
        <span className="ocp-promo-text">
          <strong>Meesho Loans</strong>
          starting from ₹2,000 to ₹1 Lakh
        </span>
        <button type="button" className="ocp-promo-btn">Check Offer</button>
      </section>

      <section className="ocp-section ocp-pay">
        {brand && <PaymentBrandIcon brand={brand} />}
        <span className="ocp-pay-label">{methodLabel(order.paymentMethodId)}</span>
        <span className={`ocp-pay-chip${paidOnline ? '' : ' ocp-pay-chip--due'}`}>{paidOnline ? 'Paid' : isPickup ? 'Pay at store' : 'Pay on delivery'}</span>
        <span className="ocp-pay-amount">₹{payable}</span>
        <ChevronRight />
      </section>

      {/* ── buy with your order ── */}
      <section className="ocp-section ocp-more">
        <h2 className="ocp-more-title">Buy with your order</h2>
        <div className="ocp-more-row">
          {tiles.map((t) => (
            <button key={t.id} type="button" className="ocp-more-tile" onClick={() => navigate(`/category/${encodeURIComponent(t.categoryId)}`)}>
              <img src={t.image} alt="" />
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </section>

      <footer className="ocp-footer">
        <button type="button" className="ocp-continue" onClick={goHome}>
          Continue Shopping
        </button>
      </footer>

      {faqStore && (
        <StoreFaqSheet store={faqStore} deliveryEta={order.etaLabel} onClose={() => setFaqStore(null)} />
      )}
    </div>
  )
}
