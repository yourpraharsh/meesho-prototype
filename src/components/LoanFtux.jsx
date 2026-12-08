import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { OPEN_GATE_EVENT } from '../utils/testPincode'
import { VARIANTS_EVENT, variantsChosen } from '../utils/homeVariants'
import loanArtSrc from '../assets/loans/loan-cash-hand.svg'
import './LoanFtux.css'

/**
 * Loan new design (variant loanNav=on): the first-time card that introduces the Loans tab.
 * It sits right on the bottom bar and is joined to the Loans tab, as in the design: the tab's
 * cyan highlight (BottomNav) runs up into the card, with concave fillets where they meet.
 * Shown on Home until the shopper closes it (×), taps it, or taps the Loans tab; the close is
 * remembered for the tab session. A new participant (the tester gate re-opened) sees it again.
 */
const DISMISSED_KEY = 'meesho-loan-ftux-dismissed'
const EXIT_MS = 200

function readDismissed() {
  try {
    return window.sessionStorage.getItem(DISMISSED_KEY) === '1'
  } catch {
    return false
  }
}

function writeDismissed(on) {
  try {
    if (on) window.sessionStorage.setItem(DISMISSED_KEY, '1')
    else window.sessionStorage.removeItem(DISMISSED_KEY)
  } catch {
    /* storage unavailable — it simply shows again next time */
  }
}

/**
 * [showing, dismiss] for the card. `eligible` is Home with the loan design on.
 * `showing` stays true for the length of the exit animation (`leaving`), so the card can
 * animate out before it unmounts.
 */
export function useLoanFtux(eligible) {
  const [dismissed, setDismissed] = useState(readDismissed)
  const [leaving, setLeaving] = useState(false)

  /* a new participant starts fresh */
  useEffect(() => {
    const reset = () => {
      writeDismissed(false)
      setDismissed(false)
      setLeaving(false)
    }
    const onVariants = () => {
      if (!variantsChosen()) reset()
    }
    window.addEventListener(OPEN_GATE_EVENT, reset)
    window.addEventListener(VARIANTS_EVENT, onVariants)
    return () => {
      window.removeEventListener(OPEN_GATE_EVENT, reset)
      window.removeEventListener(VARIANTS_EVENT, onVariants)
    }
  }, [])

  useEffect(() => {
    if (!leaving) return undefined
    const t = window.setTimeout(() => {
      setDismissed(true)
      setLeaving(false)
    }, EXIT_MS)
    return () => window.clearTimeout(t)
  }, [leaving])

  const dismiss = useCallback(() => {
    writeDismissed(true)
    setLeaving(true)
  }, [])

  return { showing: eligible && !dismissed, leaving, dismiss }
}

/**
 * The card. `anchorRef` is the Loans tab button: the joint (two fillets either side of the
 * tab's highlight) is lined up with it.
 */
export default function LoanFtux({ anchorRef, leaving, onDismiss }) {
  const wrapRef = useRef(null)
  const cardRef = useRef(null)
  /* where the Loans tab sits under the card: its centre from the card's right edge, its width */
  const [joint, setJoint] = useState(null)

  /* line the joint up with the Loans tab. Layout offsets, not screen rects, so the
     card's own entrance (a scale) never skews the measurement. The wrapper and the bar are
     both centred in the app frame, so their right edges differ by half the width gap. */
  useLayoutEffect(() => {
    const place = () => {
      const wrap = wrapRef.current
      const card = cardRef.current
      const anchor = anchorRef?.current
      const nav = anchor?.offsetParent
      if (!wrap || !card || !anchor || !nav || !anchor.offsetWidth) return
      const fromNavRight = nav.offsetWidth - (anchor.offsetLeft + anchor.offsetWidth / 2)
      const navInset = (wrap.offsetWidth - nav.offsetWidth) / 2
      const cardInset = wrap.offsetWidth - (card.offsetLeft + card.offsetWidth)
      setJoint({ right: Math.round(fromNavRight + navInset - cardInset), width: anchor.offsetWidth })
    }
    place()
    window.addEventListener('resize', place)
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(place) : null
    if (ro && anchorRef?.current) ro.observe(anchorRef.current)
    if (ro && wrapRef.current) ro.observe(wrapRef.current)
    return () => {
      window.removeEventListener('resize', place)
      ro?.disconnect()
    }
  }, [anchorRef])

  const style =
    joint == null ? undefined : { '--loan-ftux-tail': `${joint.right}px`, '--loan-ftux-tab-w': `${joint.width}px` }

  return (
    <aside ref={wrapRef} className={`loan-ftux${leaving ? ' loan-ftux--leaving' : ''}`} aria-label="New: Meesho personal loan">
      <div className={`loan-ftux-card${joint == null ? '' : ' loan-ftux-card--joined'}`} ref={cardRef} style={style}>
        {/* no loans page in the prototype: the card, like the tab, just says "got it" */}
        <button type="button" className="loan-ftux-body" onClick={onDismiss}>
          <span className="loan-ftux-copy">
            <span className="loan-ftux-line">Meesho personal loan</span>
            <span className="loan-ftux-line">
              upto{' '}
              <span className="loan-ftux-amount">
                ₹60,000
                <svg className="loan-ftux-swoosh" viewBox="0 0 72 8" preserveAspectRatio="none" aria-hidden>
                  <path d="M2 5.6C18 2.4 40 1.6 70 3.4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </span>
            </span>
          </span>
          <img className="loan-ftux-art" src={loanArtSrc} alt="" width="88" height="72" draggable="false" />
        </button>
        <span className="loan-ftux-new" aria-hidden>
          NEW
        </span>
        <button type="button" className="loan-ftux-close" aria-label="Close" onClick={onDismiss}>
          <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden>
            <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
        {/* the joint into the Loans tab's highlight: concave fillets either side of it */}
        <span className="loan-ftux-fillet loan-ftux-fillet--l" aria-hidden />
        <span className="loan-ftux-fillet loan-ftux-fillet--r" aria-hidden />
      </div>
    </aside>
  )
}
