/**
 * Order page sections for a Pickup regular (retained shopper only; OrderDetails gates them):
 *   TripCard / HeldCard — a parcel waiting at the store: shop more and collect both in one visit
 *   CounterCheck — open it at the counter, hand back a wrong size there
 *   CompleteTheLook / ShareLinkCard — after a pickup
 */
import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { getHeroImageForProduct } from '../../../data/categoryProductImages'
import { getRetainedProfile, shelfUrl, usualSizePrice } from '../../../utils/retained'
import { useToast } from '../../../context/ToastContext'
import { dayDate, fromToday, HOLD_EXTRA_DAYS, lookProducts, reachDays, tripProducts, weekdayIn } from './orderHelpers'
import shopSrc from '../../../assets/store-faq/faq-shop.svg'
import boxOpenSrc from '../../../assets/store-faq/faq-box-open.svg'
import tickSrc from '../../../assets/odp-sot/tick.svg'
import shareSrc from '../../../assets/pdp-sot/info/share.svg'
import './RetainedOdp.css'

/* opens the PDP; apparel opens on the shopper's usual size */
function useOpenProduct(returnTo) {
  const navigate = useNavigate()
  return (product) => {
    const size = getRetainedProfile().usualSizeFor(product)
    navigate(`/product/${product.product_id}`, { state: { returnTo, ...(size ? { preselectSize: size } : {}) } })
  }
}

function MiniCard({ product, line, inTime, onOpen }) {
  /* the price the PDP opens on (apparel opens on the usual size) */
  const price = usualSizePrice(product)
  return (
    <button
      type="button"
      className="odp-mini"
      aria-label={`${product.title}, ₹${price}${line ? `, ${line}` : ''}`}
      onClick={() => onOpen(product)}
    >
      <span className="odp-mini-media">
        {/* a broken image leaves the plain grey tile */}
        <img
          src={getHeroImageForProduct(product) || undefined}
          alt=""
          loading="lazy"
          onError={(e) => {
            e.currentTarget.style.visibility = 'hidden'
          }}
        />
      </span>
      <span className="odp-mini-price">₹{price}</span>
      {line && <span className={`odp-mini-line${inTime ? ' odp-mini-line--ok' : ''}`}>{line}</span>}
    </button>
  )
}

/**
 * A parcel waiting at the store. Arm A: order today and the store holds it until the new order
 * arrives (up to `holdEnd` + 3 days). Arm B: the usual hold; items that reach by then can come
 * along. Null when nothing can reach in time (arm B on the last day).
 */
export function TripCard({ order, arm, holdEnd }) {
  const openProduct = useOpenProduct(`/orders/${order.id}`)
  const navigate = useNavigate()
  const tripEnd = arm === 'a' ? holdEnd + HOLD_EXTRA_DAYS : holdEnd
  const products = useMemo(() => tripProducts(tripEnd), [tripEnd])
  if (!products.some((p) => reachDays(p) <= tripEnd)) return null
  const holdDay = weekdayIn(holdEnd)
  return (
    <section className="odp-section odp-rt-card odp-trip" id="odp-trip" aria-label="Collect both in one trip">
      <p className="odp-rt-title">
        <img className="odp-rt-icon" src={shopSrc} alt="" aria-hidden />
        {arm === 'a' ? 'Need anything else?' : 'Collect both in one trip'}
      </p>
      {arm === 'a' ? (
        <p className="odp-rt-body">
          Order today and we&apos;ll hold this parcel till your new order arrives (up to{' '}
          <b>{dayDate(fromToday(tripEnd))}</b>).
        </p>
      ) : (
        <p className="odp-rt-body">
          Your parcel is here till <b>{dayDate(fromToday(holdEnd))}</b>. Items marked “Reaches by {holdDay}” can be collected in the
          same trip.
        </p>
      )}
      <div className="odp-rt-strip-head">
        <span className="odp-rt-strip-title">Shop for this trip</span>
        <button
          type="button"
          className="odp-link"
          onClick={() =>
            navigate(shelfUrl({ title: 'Shop for this trip', sub: 'Collect with your waiting parcel', from: 'trip' }), {
              state: { returnTo: `/orders/${order.id}` },
            })
          }
        >
          See all
        </button>
      </div>
      <div className="odp-rt-row">
        {products.map((p) => {
          const days = reachDays(p)
          return (
            <MiniCard
              key={p.product_id}
              product={p}
              line={`Reaches by ${weekdayIn(days)}`}
              inTime={days <= tripEnd}
              onOpen={openProduct}
            />
          )
        })}
      </div>
    </section>
  )
}

/** Arm A after a new order: the parcel waits for it. */
export function HeldCard({ storeName, holdEnd, newOrderId, onOpenOrder }) {
  return (
    <section className="odp-section odp-rt-card odp-trip odp-trip--held" id="odp-trip" aria-label="Held for your new order">
      <p className="odp-rt-title">
        <span className="odp-mark odp-mark--done" aria-hidden>
          <img src={tickSrc} alt="" />
        </span>
        Holding this parcel for you
      </p>
      <p className="odp-rt-body">
        It stays at {storeName} until your new order arrives (up to <b>{dayDate(fromToday(holdEnd + HOLD_EXTRA_DAYS))}</b>). Collect both in one visit.
      </p>
      {newOrderId && (
        <button type="button" className="odp-link odp-rt-link" onClick={onOpenOrder}>
          View new order
        </button>
      )}
    </section>
  )
}

/** Parcel at the store: check it at the counter. */
export function CounterCheck() {
  return (
    <div className="odp-counter">
      <img className="odp-rt-icon" src={boxOpenSrc} alt="" aria-hidden />
      <p className="odp-counter-text">
        <b>Open it at the counter.</b> Wrong size? Hand it back right there and your refund starts right away.
      </p>
    </div>
  )
}

/** After a pickup: 3–4 things that go with it. Null when the category has none. */
export function CompleteTheLook({ order }) {
  const openProduct = useOpenProduct(`/orders/${order.id}`)
  const products = useMemo(() => lookProducts(order.categoryId), [order.categoryId])
  if (!products.length) return null
  return (
    <section className="odp-section odp-rt-card odp-look" aria-label="Complete the look">
      <p className="odp-rt-title">Complete the look</p>
      <div className="odp-rt-row odp-rt-row--fit">
        {products.map((p) => (
          <MiniCard key={p.product_id} product={p} onOpen={openProduct} />
        ))}
      </div>
    </section>
  )
}

const SHARE_TEXT =
  'Need anything from Meesho? Pick it here and send it to me. I’ll order it and collect it on my next walk to the store.'

async function copyToClipboard(text) {
  try {
    if (!navigator.clipboard?.writeText) return false
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

/** After a pickup: someone at home picks, the shopper orders and collects. */
export function ShareLinkCard() {
  const { show } = useToast()
  const share = async () => {
    const url = new URL(import.meta.env.BASE_URL, window.location.origin).href
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Meesho', text: SHARE_TEXT, url })
        return
      } catch (err) {
        if (err?.name === 'AbortError') return /* sheet closed without sharing */
      }
    }
    const copied = await copyToClipboard(`${SHARE_TEXT} ${url}`)
    show(
      copied
        ? { text: 'Link copied. Send it to anyone at home.', icon: 'info' }
        : { text: `Couldn’t copy. Your link: ${url}`, icon: 'info', duration: 6000 },
    )
  }
  return (
    <section className="odp-section odp-rt-card odp-share" aria-label="Share your link">
      <p className="odp-rt-title">Anyone at home need something?</p>
      <p className="odp-rt-body">Send them your link. They pick it, you order it and collect it on your next walk.</p>
      <div className="odp-share-actions">
        <button type="button" className="odp-otp-card-btn" onClick={share}>
          <span className="odp-otp-card-icon odp-otp-card-icon--mask" style={{ '--icon': `url("${shareSrc}")` }} aria-hidden />
          Share my link
        </button>
      </div>
    </section>
  )
}
