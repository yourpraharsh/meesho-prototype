import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import successBadge from '../../assets/pdp-sot/reviews/tag-success.svg'
/* Visual Library "Star - Ratings" (yjtiUIeUX7iqKQG2NOYbHZ 732:40134): an empty outline star,
   and one filled star with a face per rating */
import starOutline from '../../assets/home-bar/star-outline.svg'
import starVeryBad from '../../assets/home-bar/star-very-bad.svg'
import starBad from '../../assets/home-bar/star-bad.svg'
import starOkOk from '../../assets/home-bar/star-ok-ok.svg'
import starGood from '../../assets/home-bar/star-good.svg'
import starVeryGood from '../../assets/home-bar/star-very-good.svg'
import { useWishlist } from '../../context/WishlistContext'
import { getHoldArm, isRetainedUser } from '../../utils/retained'
import { lovedItPicks, refundShelf, savedPriceDrops } from '../../utils/homeBar'
import { canShopForTrip, refundTarget } from './odp/orderHelpers'
import { getScrollY } from '../../utils/scrollRoot'
import './HomeNudgeBar.css'

const IMAGE_FALLBACK = 'https://placehold.co/88x88/e2e8f0/64748b?text=%20'
/* Home's own key: its feed position comes back when the shopper returns */
const HOME_SCROLL_KEY = 'homeScrollPosition'

const RATINGS = [
  { value: 1, label: 'Very Bad', star: starVeryBad },
  { value: 2, label: 'Bad', star: starBad },
  { value: 3, label: 'Ok-Ok', star: starOkOk },
  { value: 4, label: 'Good', star: starGood },
  { value: 5, label: 'Very Good', star: starVeryGood },
]

const LEAVE_MS = 220
const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const CloseIcon = () => (
  <svg className="home-nudge-close-icon" viewBox="0 0 16 16" aria-hidden="true">
    <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
)

const fallbackImage = (e) => {
  e.currentTarget.onerror = null
  e.currentTarget.src = IMAGE_FALLBACK
}

/**
 * Home: a post-order bar above the bottom nav (Android: a white strip on the nav, as in the
 * designs; iOS Liquid Glass and Duo: a floating glass card above the tab bar, like the
 * out-for-delivery bar). `kind` (see utils/homeBar.js) picks the content:
 * rate · refund · reached · lastday · pricedrop. View opens the order; ✕ closes the bar.
 * A Pickup regular's bars add a next step: Shop for the trip to the store, Find another after a
 * refund, "Loved it?" picks after a 4-5 star rating.
 * `onSettle` records the close at once (a tap on ✕ or a star), `onDismiss` removes the bar
 * once it has animated out, so leaving Home mid-animation never brings it back.
 */
export default function HomeNudgeBar({ kind, order, storeName, amount, onView, onSettle, onDismiss }) {
  const [leaving, setLeaving] = useState(false)
  const [rating, setRating] = useState(0)
  /* after a star: 'thanks' | 'sorry' | 'loved' */
  const [phase, setPhase] = useState(null)
  const [retained] = useState(isRetainedUser)
  const barRef = useRef(null)
  const closeRef = useRef(null)
  const timers = useRef([])
  /* keyboard focus was in the bar when its content swapped: put it back on ✕ */
  const refocus = useRef(false)
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  useEffect(() => {
    if (!refocus.current) return
    refocus.current = false
    closeRef.current?.focus()
  }, [phase])
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms))
  const navigate = useNavigate()
  const location = useLocation()
  const { wishlistIds } = useWishlist()

  const loved = useMemo(() => (retained && kind === 'rate' ? lovedItPicks(order) : null), [retained, kind, order])
  const drops = useMemo(() => (kind === 'pricedrop' ? savedPriceDrops(wishlistIds) : []), [kind, wishlistIds])
  const priceDropGone = kind === 'pricedrop' && !drops.length

  /* the feed and the skin control make room for the bar's real height (it can wrap to 2 lines) */
  useLayoutEffect(() => {
    const el = barRef.current
    if (!el) return undefined
    const root = document.body.style
    const apply = () => root.setProperty('--home-nudge-h', `${Math.ceil(el.offsetHeight)}px`)
    apply()
    const ro = new ResizeObserver(apply)
    ro.observe(el)
    return () => {
      ro.disconnect()
      root.removeProperty('--home-nudge-h')
    }
  }, [])

  /* every saved product unsaved while the bar is up: nothing left to say */
  useEffect(() => {
    if (priceDropGone) onDismiss()
  }, [priceDropGone, onDismiss])

  /* a new page from the bar; Back (and Home) return to the same feed position */
  const go = (to, state = {}) => {
    try {
      window.sessionStorage.setItem(HOME_SCROLL_KEY, String(getScrollY()))
    } catch {
      /* the feed just starts at the top */
    }
    navigate(to, { state: { ...state, returnTo: location.pathname + location.search } })
  }

  const close = () => {
    if (leaving) return
    setLeaving(true)
    onSettle?.()
    later(() => {
      /* keyboard / screen-reader focus stays on the page (the active tab), not <body> */
      if (barRef.current?.contains(document.activeElement)) {
        document.querySelector('.bottom-nav-item--active')?.focus()
      }
      onDismiss()
    }, reducedMotion() ? 0 : LEAVE_MS)
  }

  /* a star shows its face on the stars up to it, then a thank-you and the bar leaves. A Pickup
     regular's 4-5 stars open "Loved it?" picks instead; 1-2 stars get a sorry, no upsell. */
  const rate = (value) => {
    if (rating) return
    setRating(value)
    onSettle?.()
    const next = retained && value >= 4 && loved ? 'loved' : retained && value <= 2 ? 'sorry' : 'thanks'
    later(() => {
      /* the stars are about to go: keep keyboard focus inside the bar */
      if (barRef.current?.contains(document.activeElement)) {
        closeRef.current?.focus()
        refocus.current = true
      }
      setPhase(next)
    }, 650)
    if (next !== 'loved') later(close, 2100)
  }

  const thumbImg = (src) => (
    <img className="home-nudge-thumb" src={src || IMAGE_FALLBACK} alt="" onError={fallbackImage} />
  )
  const thumb = thumbImg(order?.image)
  const closeButton = (
    <button ref={closeRef} type="button" className="home-nudge-close" onClick={close} aria-label="Dismiss">
      <CloseIcon />
    </button>
  )
  const className = `home-nudge home-nudge--${kind}${leaving ? ' home-nudge--leaving' : ''}`

  if (kind === 'rate') {
    const picked = RATINGS.find((r) => r.value === rating)
    const thanks = phase === 'sorry' ? 'Sorry about that.' : `Thanks for rating! ${picked?.label ?? ''}`

    if (phase === 'loved') {
      const tile = (t, withPrice) => (
        <li key={t.key} className="home-nudge-tile-item">
          <button
            type="button"
            className="home-nudge-tile"
            onClick={() => go(`/product/${t.productId}`, t.state)}
            aria-label={withPrice ? `${t.label}, ₹${t.price}` : t.label}
          >
            <img className="home-nudge-tile-img" src={t.image || IMAGE_FALLBACK} alt="" onError={fallbackImage} />
            {withPrice ? (
              <span className="home-nudge-tile-price">₹{t.price}</span>
            ) : (
              <span className="home-nudge-tile-label">{t.label}</span>
            )}
          </button>
        </li>
      )
      return (
        <aside ref={barRef} className={`${className} home-nudge--stack home-nudge--loved`} aria-label="Loved it?">
          <div className="home-nudge-row">
            {thumb}
            <div className="home-nudge-text">
              <span className="home-nudge-title">
                <span className="home-nudge-title-text">Loved it?</span>
              </span>
              <span className="home-nudge-sub">{loved.headline}</span>
            </div>
            {closeButton}
          </div>
          {loved.tiles.length > 0 && (
            <ul className="home-nudge-strip" aria-label={loved.headline}>
              {loved.tiles.map((t) => tile(t, false))}
            </ul>
          )}
          {loved.goesWith.length > 0 && (
            <>
              <p className="home-nudge-strip-head">Goes with it</p>
              <ul className="home-nudge-strip" aria-label="Goes with it">
                {loved.goesWith.map((t) => tile(t, true))}
              </ul>
            </>
          )}
          <span className="home-nudge-live" role="status" aria-live="polite">
            {`Thanks for rating! ${picked?.label ?? ''}. Loved it? ${loved.headline}`}
          </span>
        </aside>
      )
    }

    return (
      <aside ref={barRef} className={className} aria-label="Rate your order">
        {thumb}
        {phase ? (
          <p className="home-nudge-thanks">
            {phase === 'sorry' ? (
              <span>{thanks}</span>
            ) : (
              <>
                <img className="home-nudge-badge" src={successBadge} alt="" />
                <span>
                  Thanks for rating! <span className="home-nudge-thanks-pick">{picked?.label}</span>
                </span>
              </>
            )}
          </p>
        ) : (
          <div className="home-nudge-stars" role="group" aria-label="How was your order?">
            {RATINGS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                className={`home-nudge-star${rating && value <= rating ? ' home-nudge-star--on' : ''}`}
                aria-label={`${value} star${value === 1 ? '' : 's'}, ${label}`}
                aria-pressed={rating === value}
                onClick={() => rate(value)}
              >
                <img
                  className="home-nudge-star-icon"
                  src={rating && value <= rating ? picked.star : starOutline}
                  alt=""
                />
                <span className="home-nudge-star-label">{label}</span>
              </button>
            ))}
          </div>
        )}
        {closeButton}
        {/* always in the page, so the thank-you is announced when it fills in */}
        <span className="home-nudge-live" role="status" aria-live="polite">
          {phase ? thanks : ''}
        </span>
      </aside>
    )
  }

  if (kind === 'pricedrop') {
    if (priceDropGone) return null
    const [top] = drops
    const count = drops.length
    return (
      <aside
        ref={barRef}
        className={className}
        aria-label={`Price dropped on ${count} thing${count === 1 ? '' : 's'} you saved. ${top.title}, ₹${top.savedPrice} now ₹${top.price}`}
      >
        {thumbImg(top.image)}
        <div className="home-nudge-text">
          <span className="home-nudge-title">
            <span className="home-nudge-title-text">
              Price dropped on {count} thing{count === 1 ? '' : 's'} you saved
            </span>
          </span>
          <span className="home-nudge-sub home-nudge-drop">
            <span className="home-nudge-drop-name">{top.title}</span>
            <span className="home-nudge-drop-was">₹{top.savedPrice}</span>
            <span className="home-nudge-drop-arrow" aria-hidden="true">→</span>
            <span className="home-nudge-drop-now">₹{top.price}</span>
          </span>
        </div>
        <button
          type="button"
          className="home-nudge-view"
          onClick={() => go(`/product/${top.productId}`, top.state)}
          aria-label={`View ${top.title}`}
        >
          View
        </button>
        {closeButton}
      </aside>
    )
  }

  /* a Pickup regular's parcel held for their new order (hold arm A) */
  const held = retained && Boolean(order?.holdExtended)
  const shopTrip = () => go(`/orders/${order.id}`, { focus: 'trip' })

  /* a Pickup regular's refund goes back to the app they paid with (as on the order page) */
  const refundTo = retained ? refundTarget(order) : 'Google Pay'

  const copy = {
    refund: {
      label: `₹${amount} refund successful, added to ${refundTo}`,
      title: (
        /* the tick rides the text, so a wrapped title keeps it after "Successful" */
        <span className="home-nudge-title-text">
          ₹{amount} Refund{' '}
          <span className="home-nudge-nowrap">
            Successful
            <img className="home-nudge-badge home-nudge-badge--inline" src={successBadge} alt="" />
          </span>
        </span>
      ),
      sub: (
        <>
          Added to <span className="home-nudge-green">{refundTo}</span>
        </>
      ),
    },
    reached: {
      label: `Order reached ${storeName}. Go to store and pickup now`,
      title: (
        <span className="home-nudge-title-text">
          Reached <span className="home-nudge-green">{storeName}</span>
        </span>
      ),
      sub: held ? "We'll hold it till your new order arrives" : 'Go to store and pickup now',
    },
    lastday: {
      label: `Last day to pickup order. Order is at ${storeName}`,
      title: <span className="home-nudge-title-text home-nudge-red">Last day to pickup order</span>,
      sub: `Order is at ${storeName}`,
    },
  }[kind]
  if (!copy) return null

  /* a Pickup regular's next step, on a second row */
  let ask = null
  /* the trip card's "Shop" only while something new can reach before the parcel leaves */
  if (retained && !held && kind === 'reached' && canShopForTrip(order, getHoldArm())) {
    ask = {
      text: 'Need anything else? Order now and collect both together',
      cta: 'Shop',
      ctaLabel: 'Shop and collect both together',
      onClick: shopTrip,
    }
  } else if (retained && !held && kind === 'lastday' && getHoldArm() === 'a') {
    ask = {
      text: "Ordering something else? We'll hold it till your new order arrives",
      cta: 'Shop',
      ctaLabel: 'Shop for something else',
      onClick: shopTrip,
    }
  } else if (retained && kind === 'refund') {
    const shelf = refundShelf(order, amount)
    if (shelf) {
      ask = {
        text: (
          <>
            <span className="home-nudge-ask-strong">{shelf.title}</span> {shelf.note}
          </>
        ),
        cta: 'Find another',
        ctaLabel: `Find another. ${shelf.title} ${shelf.note}`,
        onClick: () => go(shelf.url),
      }
    }
  }

  const main = (
    <>
      {thumb}
      <div className="home-nudge-text">
        <span className="home-nudge-title">{copy.title}</span>
        <span className="home-nudge-sub">{copy.sub}</span>
      </div>
      <button type="button" className="home-nudge-view" onClick={onView} aria-label="View order">
        View
      </button>
      {closeButton}
    </>
  )

  if (!ask) {
    return (
      <aside ref={barRef} className={className} aria-label={copy.label}>
        {main}
      </aside>
    )
  }

  return (
    <aside ref={barRef} className={`${className} home-nudge--stack`} aria-label={copy.label}>
      <div className="home-nudge-row">{main}</div>
      <div className="home-nudge-ask">
        <p className="home-nudge-ask-text">{ask.text}</p>
        <button type="button" className="home-nudge-cta" onClick={ask.onClick} aria-label={ask.ctaLabel}>
          {ask.cta}
        </button>
      </div>
    </aside>
  )
}
