import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { RETAINED_PICKUP_SAVINGS } from '../utils/deliveryTypes'
import { holdFeedReveal, markOverlaySeen, popupDueOnLoad, releaseFeedReveal } from '../utils/feedPrice'
import { PICKUP_PROGRAMME } from '../utils/pickupComms'
import storeScene from '../assets/store-faq/pickup-store-scene.jpg'
import './PickupTicketPopup.css'

/* beats (ms): Home lands · 1s later the space above the product cards opens and the ticket pops
   in · the prices roll 0.5s after · 6s on screen, then it leaves by itself and the space closes
   (a tap sends it away sooner) */
const SHOW_AT = 1000
const ROLL_AFTER = 500
const STAY_MS = 6000
const OUT_MS = 560 /* the ticket fades (240ms), then the space closes */

/* the ticket: 60px tall, 10px corners, a 6px notch in each side, a green stub at the right */
const H = 60
const R = 10
const N = 6
const STUB = 18

const ticketPath = (w) =>
  [
    `M ${R} 0`,
    `H ${w - R}`,
    `A ${R} ${R} 0 0 1 ${w} ${R}`,
    `V ${H / 2 - N}`,
    `A ${N} ${N} 0 0 0 ${w} ${H / 2 + N}`,
    `V ${H - R}`,
    `A ${R} ${R} 0 0 1 ${w - R} ${H}`,
    `H ${R}`,
    `A ${R} ${R} 0 0 1 0 ${H - R}`,
    `V ${H / 2 + N}`,
    `A ${N} ${N} 0 0 0 0 ${H / 2 - N}`,
    `V ${R}`,
    `A ${R} ${R} 0 0 1 ${R} 0`,
    'Z',
  ].join(' ')

/* the kirana-store art (956 × 512) at 86px tall, its sign above the ticket, the shopkeeper and
   counter at the stub; its left part (the customer) fades into the white */
const ART_H = 86
const ART_W = Math.round((ART_H * 956) / 512)

/**
 * 'popup' feed version (Pickup regulars): a horizontal ticket, as the "Upto ₹60 OFF on 1st order"
 * banner, pops in right above Home's product cards 1s after landing (once per tab, as the other
 * first-time moments): "Meesho Store Pickup", ₹10 OFF in big green, "on every item", the kirana-store
 * art and a striped green stub. The prices roll while it shows; it closes by itself after 6s.
 */
export default function PickupTicketPopup({ onLeave }) {
  /* null (not this time) · 'wait' · 'in' · 'out' · 'done' */
  const [phase, setPhase] = useState(null)
  const ref = useRef(null)
  const [width, setWidth] = useState(0)
  const id = `ptp${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`

  /* before the first paint: shut the reveal gate, so the cards keep today's price until the
     ticket is in (it re-opens by itself if Home is left before then) */
  useLayoutEffect(() => {
    if (!popupDueOnLoad()) return
    markOverlaySeen()
    holdFeedReveal(SHOW_AT + ROLL_AFTER + 1500)
    setPhase('wait')
  }, [])

  /* the ticket is as wide as the feed's content (the slot's inner box) */
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const measure = () => {
      const cs = getComputedStyle(el)
      setWidth(Math.round(el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [phase]) /* the slot exists from 'wait' on */

  useEffect(() => {
    if (phase !== 'wait') return undefined
    const t = setTimeout(() => setPhase('in'), SHOW_AT)
    return () => clearTimeout(t)
  }, [phase])

  useEffect(() => {
    if (phase !== 'in') return undefined
    const roll = setTimeout(releaseFeedReveal, ROLL_AFTER)
    const out = setTimeout(() => setPhase('out'), STAY_MS)
    return () => {
      clearTimeout(roll)
      clearTimeout(out)
    }
  }, [phase])

  useEffect(() => {
    if (phase !== 'out') return undefined
    releaseFeedReveal() /* closed early: the prices still roll */
    const t = setTimeout(() => {
      setPhase('done')
      onLeave?.()
    }, OUT_MS)
    return () => clearTimeout(t)
  }, [phase, onLeave])

  const showing = (phase === 'in' || phase === 'out') && width > 0
  const w = width
  if (phase === null || phase === 'done') return null
  return (
    <div className={`ptp${phase === 'in' ? ' ptp--open' : ''}${phase === 'out' ? ' ptp--out' : ''}`}>
      <div ref={ref} className="ptp-slot">
      {showing && (
        <button
          type="button"
          className="ptp-card"
          aria-label={`${PICKUP_PROGRAMME}: ₹${RETAINED_PICKUP_SAVINGS} off on every item. Close`}
          onClick={() => setPhase('out')}
        >
          <svg className="ptp-shape" width={w} height={H} viewBox={`0 0 ${w} ${H}`} aria-hidden="true">
            <defs>
              <clipPath id={`${id}-clip`}>
                <path d={ticketPath(w)} />
              </clipPath>
              <linearGradient id={`${id}-fade`} x1="0" x2="1" y1="0" y2="0">
                <stop offset="0.36" stopColor="#fff" stopOpacity="0" />
                <stop offset="0.62" stopColor="#fff" stopOpacity="1" />
              </linearGradient>
              <mask id={`${id}-mask`} maskContentUnits="objectBoundingBox">
                <rect width="1" height="1" fill={`url(#${id}-fade)`} />
              </mask>
            </defs>
            <path d={ticketPath(w)} fill="#fff" />
            <g clipPath={`url(#${id}-clip)`}>
              <image
                href={storeScene}
                x={w - STUB - ART_W}
                y={H - ART_H}
                width={ART_W}
                height={ART_H}
                mask={`url(#${id}-mask)`}
              />
              <rect x={w - STUB} y="0" width={STUB} height={H} style={{ fill: 'var(--green-base)' }} />
              {/* the stub's gloss: two light diagonal bands */}
              <polygon points={`${w - STUB + 4},${H} ${w - STUB + 12},${H} ${w},${H - 22} ${w},${H - 34}`} fill="#fff" opacity="0.22" />
              <polygon points={`${w - STUB},${H - 30} ${w - STUB},${H - 40} ${w},${0} ${w},${10}`} fill="#fff" opacity="0.16" />
            </g>
            <path d={ticketPath(w)} fill="none" style={{ stroke: 'var(--green-base)' }} strokeWidth="1.5" />
          </svg>
          <span className="ptp-text">
            <span className="ptp-shop">{PICKUP_PROGRAMME}</span>
            <span className="ptp-offer">
              <span className="ptp-amount">₹{RETAINED_PICKUP_SAVINGS} OFF</span>
              <span className="ptp-sub">on every item</span>
            </span>
          </span>
          <span className="ptp-sheen" aria-hidden="true" />
        </button>
      )}
      </div>
    </div>
  )
}
