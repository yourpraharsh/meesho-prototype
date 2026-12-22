import { useCallback, useEffect, useId, useLayoutEffect, useState } from 'react'
import { RETAINED_PICKUP_SAVINGS } from '../utils/deliveryTypes'
import {
  FEED_OVERLAY_EVENT,
  holdFeedReveal,
  markOverlaySeen,
  overlayDueOnLoad,
  releaseFeedReveal,
} from '../utils/feedPrice'
import priceDropArrow from '../assets/cart-sot/cart-price-drop-arrow.svg'
import confettiIcon from '../assets/cart-sot/savings-confetti.svg'
import storeIcon from '../assets/pdp-sot/size/soldby-store.svg'
import storeScene from '../assets/store-faq/pickup-store-scene.jpg'
import { pickupCopy } from '../utils/pickupComms'
import './StoreDiscountOverlay.css'

/* beats (ms): the green card pops in (0–0.45s), then the arrow drops (0.65–1.65s), the overlay
   fades (to 2.2s) and only then do the prices start rolling (≈1.6s, RollingNumber) */
const RELEASE_AT = 2050
const END_AT = 2200

/* 'ticket' (Roll): the card closes by itself after 3s — a green arc fills the close button's ring
   from 0 to 100% over exactly that time, starting once the button has popped in — or sooner on a
   tap; the prices roll once it has gone */
const TICKET_RING_DELAY_MS = 580 /* the close button's pop-in (260ms delay + 320ms) */
const TICKET_AUTO_CLOSE_MS = 3000
const TICKET_HOLD_MS = 10 * 60 * 1000 /* the reveal gate's safety net, far past any read */
const TICKET_OUT_MS = 240

const reducedMotion = () =>
  typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

/** The store-discount moment over Home's feed, just before the pickup prices roll down
 *  (feedPrice drop / switch ON, Pickup regulars only). Two looks:
 *  - 'drop' (no longer used; Address now plays the ticket too): the green card and the big green
 *    arrow dropping, gone in 2.2s by itself
 *  - 'ticket' (Roll and Address): a green overlay and a white vertical ticket (as the "₹60 OFF on your 1st
 *    order" pop-up): "Meesho Store Pickup", ₹10 OFF in green, the kirana-store art at its foot and a
 *    close button above whose ring fills as a 3s countdown; it closes by itself when the ring is
 *    full (or sooner on the X / any tap), then the prices roll */
export default function StoreDiscountOverlay({ look = 'drop' }) {
  const ticket = look === 'ticket'
  const [run, setRun] = useState(0)
  const [leaving, setLeaving] = useState(false)

  const play = useCallback(() => {
    if (reducedMotion() && !ticket) {
      releaseFeedReveal()
      return
    }
    holdFeedReveal(ticket ? TICKET_HOLD_MS : undefined)
    markOverlaySeen()
    setLeaving(false)
    setRun((n) => n + 1)
  }, [ticket])

  /* on Home's first show of pickup prices in this tab: shut the gate before the first paint */
  useLayoutEffect(() => {
    if (overlayDueOnLoad()) play()
  }, [play])

  /* every Self pickup switch ON */
  useEffect(() => {
    window.addEventListener(FEED_OVERLAY_EVENT, play)
    return () => window.removeEventListener(FEED_OVERLAY_EVENT, play)
  }, [play])

  /* one run: the gate stays shut until the arrow lands, then the overlay fades away
     (re-holding on each start keeps it right under StrictMode's double effects) */
  useEffect(() => {
    if (!run || ticket) return undefined
    holdFeedReveal()
    const release = setTimeout(releaseFeedReveal, RELEASE_AT)
    const end = setTimeout(() => setRun(0), END_AT)
    return () => {
      clearTimeout(release)
      clearTimeout(end)
      releaseFeedReveal()
    }
  }, [run])

  /* ticket: shut until closed; closing fades it out, then the prices roll */
  useEffect(() => {
    if (!run || !ticket) return undefined
    holdFeedReveal(TICKET_HOLD_MS)
    return () => releaseFeedReveal()
  }, [run, ticket])
  useEffect(() => {
    if (!leaving) return undefined
    const t = setTimeout(() => {
      releaseFeedReveal()
      setRun(0)
      setLeaving(false)
    }, TICKET_OUT_MS)
    return () => clearTimeout(t)
  }, [leaving])
  const close = useCallback(() => setLeaving(true), [])
  /* ticket: closes by itself as the close button's ring fills (same delay + duration as the arc) */
  useEffect(() => {
    if (!run || !ticket || leaving) return undefined
    const t = setTimeout(close, TICKET_RING_DELAY_MS + TICKET_AUTO_CLOSE_MS)
    return () => clearTimeout(t)
  }, [run, ticket, leaving, close])
  useEffect(() => {
    if (!run || !ticket) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [run, ticket, close])

  /* clip-path ids: useId's punctuation would break url(#…) */
  const clipId = `sdo${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`

  if (!run) return null
  /* wording: "store pickup", or their shop by name (utils/pickupComms) */
  const overlayCopy = pickupCopy('overlay', RETAINED_PICKUP_SAVINGS)
  if (ticket) {
    return (
      <div
        key={run}
        className={`sdo sdo--ticket${leaving ? ' sdo--leaving' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={`${overlayCopy.eyebrow}: ₹${RETAINED_PICKUP_SAVINGS} off ${overlayCopy.sub}`}
        onClick={close}
      >
        <div className="sdo-ticket-scrim" aria-hidden="true" />
        <div className="sdo-ticket-stack">
          <button
            type="button"
            className="sdo-ticket-close"
            aria-label={`Close (closes by itself in ${TICKET_AUTO_CLOSE_MS / 1000} seconds)`}
            onClick={close}
            autoFocus
            style={{ '--sdo-ring-delay': `${TICKET_RING_DELAY_MS}ms`, '--sdo-ring-ms': `${TICKET_AUTO_CLOSE_MS}ms` }}
          >
            {/* the countdown: a green arc on a faint track, just inside the white disc, filling
                0 → 100% from 12 o'clock, clockwise */}
            <svg className="sdo-ticket-ring" viewBox="0 0 36 36" aria-hidden>
              <circle className="sdo-ticket-ring-track" cx="18" cy="18" r="15" />
              <circle className="sdo-ticket-ring-arc" cx="18" cy="18" r="15" pathLength="100" />
            </svg>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden>
              <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <TicketCard clipId={clipId} eyebrow={overlayCopy.eyebrow} sub={overlayCopy.sub} />
        </div>
      </div>
    )
  }
  return (
    <div key={run} className="sdo" role="status">
      <span className="sdo-sr">{`${overlayCopy.eyebrow}: ₹${RETAINED_PICKUP_SAVINGS} off ${overlayCopy.sub}`}</span>
      <div className="sdo-scrim" aria-hidden="true" />
      <div className="sdo-stack" aria-hidden="true">
        {/* 1 · the green card: store icon, "Store discount", a big ₹10 OFF between DS confetti */}
        <div className="sdo-card">
          <span className="sdo-card-store">
            <span className="sdo-card-store-glyph" style={{ '--store-icon': `url("${storeIcon}")` }} />
          </span>
          <span className="sdo-card-eyebrow">{overlayCopy.eyebrow}</span>
          <span className="sdo-card-amount">
            <img className="sdo-card-confetti" src={confettiIcon} alt="" />
            ₹{RETAINED_PICKUP_SAVINGS} OFF
            <img className="sdo-card-confetti sdo-card-confetti--flip" src={confettiIcon} alt="" />
          </span>
          <span className="sdo-card-sub">{overlayCopy.sub}</span>
        </div>
        {/* 2 · then the design system's price-drop glyph (cart SoT) drops down */}
        <div className="sdo-arrow-lane">
          <img className="sdo-arrow" src={priceDropArrow} width="96" height="96" alt="" />
        </div>
      </div>
    </div>
  )
}

/* ---- the ticket card: a white vertical ticket with a notch in its top edge and one in each side
   (where the art begins), a soft lavender rim, and the kirana-store art under an arch ---- */
const TW = 272
const TH = 380
const TR = 22 /* corners */
const TOP_NOTCH = 18
const SIDE_NOTCH = 10
const SIDE_Y = 268 /* the side notches: where the art begins */

const TICKET_PATH = [
  `M ${TR} 0`,
  `H ${TW / 2 - TOP_NOTCH}`,
  `A ${TOP_NOTCH} ${TOP_NOTCH} 0 0 0 ${TW / 2 + TOP_NOTCH} 0`,
  `H ${TW - TR}`,
  `A ${TR} ${TR} 0 0 1 ${TW} ${TR}`,
  `V ${SIDE_Y - SIDE_NOTCH}`,
  `A ${SIDE_NOTCH} ${SIDE_NOTCH} 0 0 0 ${TW} ${SIDE_Y + SIDE_NOTCH}`,
  `V ${TH - TR}`,
  `A ${TR} ${TR} 0 0 1 ${TW - TR} ${TH}`,
  `H ${TR}`,
  `A ${TR} ${TR} 0 0 1 0 ${TH - TR}`,
  `V ${SIDE_Y + SIDE_NOTCH}`,
  `A ${SIDE_NOTCH} ${SIDE_NOTCH} 0 0 0 0 ${SIDE_Y - SIDE_NOTCH}`,
  `V ${TR}`,
  `A ${TR} ${TR} 0 0 1 ${TR} 0`,
  'Z',
].join(' ')

/* the art's top edge: an arch from the side notches, rising 30px at the middle */
const ARCH_PATH = `M 0 ${SIDE_Y - 4} Q ${TW / 2} ${SIDE_Y - 64} ${TW} ${SIDE_Y - 4} V ${TH} H 0 Z`

/* the scene (956 × 512) at 300px wide, its blank left wall partly off the card */
const SCENE_W = 300
const SCENE_H = Math.round((SCENE_W * 512) / 956)

function TicketCard({ clipId, eyebrow, sub }) {
  const ticketClip = `${clipId}-ticket`
  const archClip = `${clipId}-arch`
  return (
    <div className="sdo-ticket" aria-hidden="true">
      <svg className="sdo-ticket-shape" viewBox={`0 0 ${TW} ${TH}`} width={TW} height={TH}>
        <defs>
          <clipPath id={ticketClip}>
            <path d={TICKET_PATH} />
          </clipPath>
          <clipPath id={archClip}>
            <path d={ARCH_PATH} />
          </clipPath>
        </defs>
        <path d={TICKET_PATH} fill="#fff" />
        <g clipPath={`url(#${ticketClip})`}>
          <g clipPath={`url(#${archClip})`}>
            <rect x="0" y={SIDE_Y - 40} width={TW} height={TH - SIDE_Y + 40} style={{ fill: 'var(--green-t2)' }} />
            <image
              href={storeScene}
              x={-18}
              y={TH - SCENE_H}
              width={SCENE_W}
              height={SCENE_H}
              preserveAspectRatio="xMidYMax slice"
            />
          </g>
        </g>
        <path d={TICKET_PATH} fill="none" stroke="#e1e1ec" strokeWidth="3" />
      </svg>
      <div className="sdo-ticket-body">
        <span className="sdo-ticket-eyebrow">
          <span className="sdo-ticket-rule" />
          <img className="sdo-ticket-confetti" src={confettiIcon} alt="" />
          <span className="sdo-ticket-shop">{eyebrow}</span>
          <img className="sdo-ticket-confetti sdo-ticket-confetti--flip" src={confettiIcon} alt="" />
          <span className="sdo-ticket-rule sdo-ticket-rule--r" />
        </span>
        <span className="sdo-ticket-amount">₹{RETAINED_PICKUP_SAVINGS} OFF</span>
        <span className="sdo-ticket-sub">{sub}</span>
      </div>
    </div>
  )
}
