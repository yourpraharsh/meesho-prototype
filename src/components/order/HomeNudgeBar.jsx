import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import successBadge from '../../assets/pdp-sot/reviews/tag-success.svg'
/* Visual Library "Star - Ratings" (yjtiUIeUX7iqKQG2NOYbHZ 732:40134): an empty outline star,
   and one filled star with a face per rating */
import starOutline from '../../assets/home-bar/star-outline.svg'
import starVeryBad from '../../assets/home-bar/star-very-bad.svg'
import starBad from '../../assets/home-bar/star-bad.svg'
import starOkOk from '../../assets/home-bar/star-ok-ok.svg'
import starGood from '../../assets/home-bar/star-good.svg'
import starVeryGood from '../../assets/home-bar/star-very-good.svg'
import './HomeNudgeBar.css'

const IMAGE_FALLBACK = 'https://placehold.co/88x88/e2e8f0/64748b?text=%20'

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

/**
 * Home: a post-order bar above the bottom nav (Android: a white strip on the nav, as in the
 * designs; iOS Liquid Glass and Duo: a floating glass card above the tab bar, like the
 * out-for-delivery bar). `kind` (see utils/homeBar.js) picks the content:
 * rate · refund · reached · lastday. View opens the order; ✕ closes the bar.
 * `onSettle` records the close at once (a tap on ✕ or a star), `onDismiss` removes the bar
 * once it has animated out, so leaving Home mid-animation never brings it back.
 */
export default function HomeNudgeBar({ kind, order, storeName, amount, onView, onSettle, onDismiss }) {
  const [leaving, setLeaving] = useState(false)
  const [rating, setRating] = useState(0)
  const [thanked, setThanked] = useState(false)
  const barRef = useRef(null)
  const closeRef = useRef(null)
  const timers = useRef([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms))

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

  /* a star shows its face on the stars up to it, then a thank-you, then the bar leaves */
  const rate = (value) => {
    if (rating) return
    setRating(value)
    onSettle?.()
    later(() => {
      /* the stars are about to go: keep keyboard focus inside the bar */
      if (barRef.current?.contains(document.activeElement)) closeRef.current?.focus()
      setThanked(true)
    }, 650)
    later(close, 2100)
  }

  const thumb = (
    <img
      className="home-nudge-thumb"
      src={order?.image || IMAGE_FALLBACK}
      alt=""
      onError={(e) => {
        e.currentTarget.onerror = null
        e.currentTarget.src = IMAGE_FALLBACK
      }}
    />
  )
  const closeButton = (
    <button ref={closeRef} type="button" className="home-nudge-close" onClick={close} aria-label="Dismiss">
      <CloseIcon />
    </button>
  )
  const className = `home-nudge home-nudge--${kind}${leaving ? ' home-nudge--leaving' : ''}`

  if (kind === 'rate') {
    const picked = RATINGS.find((r) => r.value === rating)
    return (
      <aside ref={barRef} className={className} aria-label="Rate your order">
        {thumb}
        {thanked ? (
          <p className="home-nudge-thanks">
            <img className="home-nudge-badge" src={successBadge} alt="" />
            <span>
              Thanks for rating! <span className="home-nudge-thanks-pick">{picked?.label}</span>
            </span>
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
          {thanked ? `Thanks for rating! ${picked?.label ?? ''}` : ''}
        </span>
      </aside>
    )
  }

  const copy = {
    refund: {
      label: `₹${amount} refund successful, added to Google Pay`,
      title: (
        <>
          <span className="home-nudge-title-text">₹{amount} Refund Successful</span>
          <img className="home-nudge-badge" src={successBadge} alt="" />
        </>
      ),
      sub: (
        <>
          Added to <span className="home-nudge-green">Google Pay</span>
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
      sub: 'Go to store and pickup now',
    },
    lastday: {
      label: `Last day to pickup order. Order is at ${storeName}`,
      title: <span className="home-nudge-title-text home-nudge-red">Last day to pickup order</span>,
      sub: `Order is at ${storeName}`,
    },
  }[kind]
  if (!copy) return null

  return (
    <aside ref={barRef} className={className} aria-label={copy.label}>
      {thumb}
      <div className="home-nudge-text">
        <span className="home-nudge-title">{copy.title}</span>
        <span className="home-nudge-sub">{copy.sub}</span>
      </div>
      <button type="button" className="home-nudge-view" onClick={onView} aria-label="View order">
        View
      </button>
      {closeButton}
    </aside>
  )
}
