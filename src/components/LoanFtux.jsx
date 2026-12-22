import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import lottie from 'lottie-web'
import { OPEN_GATE_EVENT } from '../utils/testPincode'
import { VARIANTS_EVENT, variantsChosen } from '../utils/homeVariants'
import { useToast } from '../context/ToastContext'
import loanFtuxAnimation from '../assets/loans/loan-ftux.lottie.json'
import './LoanFtux.css'

/**
 * Loan new design (variant loanNav=on): the FTUX strip that introduces the Loans tab on Home,
 * per the "Animation Notes for Dev":
 *
 *  Frame by frame — 1 s after landing on Home, the Loans icon goes Default → Highlight (the
 *  tab's cyan capsule fades in), then the Lottie strip plays (the "Final Dev Handover"
 *  animation: card + NEW tag, copy, the hand with the cash bundle). It goes away after 10 s,
 *  on the ×, or on a tap anywhere else; the icon then goes Highlight → New (a NEW tag on it).
 *  Tapping the strip = tapping the Loans icon: the personal-loan (PL) journey (not in this
 *  prototype: a snackbar says so).
 *
 *  Timeline — the strip shows once in every 5 sessions (sessions 1, 6, …) and is sunset after 2
 *  views. The NEW tag stays on the Loans icon from the first view until 10 sessions after the
 *  last one, then goes. A session is one app tab (sessionStorage); the counts live in
 *  localStorage and reset with the FTUX budgets (?spot=reset, a new participant at the gate).
 *  ?loanSession=N jumps to session N (demo).
 *
 * Android: the strip stands on the bottom bar, joined to the Loans tab: the tab's highlight runs
 * up into its bottom edge, with concave fillets where they meet. iOS (22 Dec): the native Liquid
 * Glass tab bar can't carry a card or a highlight joined to it ("lets do loan FTUX like a tool
 * tip as having it on the bottom bar is not possible"), so the same card floats above the bar as
 * a tooltip, its caret pointing down at the Loans tab (LoanFtux.css).
 */
const LAG_MS = 1000 /* "1 second lag before playing FTUX when user lands on HP" */
const AUTO_DISMISS_MS = 10000 /* "auto-dismiss FTUX after 10 secs" */
const HIGHLIGHT_MS = 250 /* the icon's highlight fades in, then the Lottie plays */
const EXIT_MS = 200
const EVERY_N_SESSIONS = 5
const MAX_VIEWS = 2
const NEW_TAG_SESSIONS = 10

const KEY_SESSIONS = 'meesho-loan-sessions'
const KEY_VIEWS = 'meesho-loan-ftux-views'
const KEY_LAST_VIEW = 'meesho-loan-ftux-last-view'
const KEY_SEEN_HERE = 'meesho-loan-ftux-dismissed' /* this session: already shown */
export const LOAN_SESSION_FLAG = 'meesho-loan-session-counted'

const readInt = (key) => {
  try {
    const n = parseInt(window.localStorage.getItem(key) ?? '', 10)
    return Number.isFinite(n) ? n : 0
  } catch {
    return 0
  }
}
const writeInt = (key, n) => {
  try {
    window.localStorage.setItem(key, String(n))
  } catch {
    /* storage unavailable */
  }
}
const sessionFlag = (key, set) => {
  try {
    if (set === undefined) return window.sessionStorage.getItem(key) === '1'
    if (set) window.sessionStorage.setItem(key, '1')
    else window.sessionStorage.removeItem(key)
  } catch {
    /* noop */
  }
  return false
}

/* ?loanSession=N (demo): this page load is session N, as a fresh session — applied once per load */
let forcedApplied = false

/** This tab's session number (1, 2, …): counted once per app tab. ?loanSession=N sets it. */
function currentSession() {
  if (!forcedApplied) {
    forcedApplied = true
    try {
      const forced = parseInt(new URLSearchParams(window.location.search).get('loanSession') ?? '', 10)
      if (Number.isFinite(forced) && forced > 0) {
        writeInt(KEY_SESSIONS, forced)
        sessionFlag(LOAN_SESSION_FLAG, true)
        sessionFlag(KEY_SEEN_HERE, false)
      }
    } catch {
      /* noop */
    }
  }
  if (!sessionFlag(LOAN_SESSION_FLAG) || readInt(KEY_SESSIONS) < 1) {
    writeInt(KEY_SESSIONS, readInt(KEY_SESSIONS) + 1)
    sessionFlag(LOAN_SESSION_FLAG, true)
  }
  return readInt(KEY_SESSIONS)
}

/** Where this session stands: may the strip play, and does the Loans icon carry the NEW tag. */
function readPlan() {
  const session = currentSession()
  const views = readInt(KEY_VIEWS)
  const lastView = readInt(KEY_LAST_VIEW)
  const seenHere = sessionFlag(KEY_SEEN_HERE)
  const ftuxSession = (session - 1) % EVERY_N_SESSIONS === 0
  const canPlay = !seenHere && views < MAX_VIEWS && ftuxSession
  const newTag = views >= 1 && (views < MAX_VIEWS || session <= lastView + NEW_TAG_SESSIONS)
  return { session, canPlay, newTag }
}

/**
 * The strip's state. `eligible` is Home with the loan design on.
 * Returns { showing, leaving, playing, newTag, dismiss, openLoans }:
 *  - showing: the strip (and the tab's highlight) are up — true through the exit animation
 *  - playing: the Lottie may play (the highlight has faded in)
 *  - newTag: the NEW tag on the Loans icon (not while the strip shows)
 *  - openLoans: the Loans icon / the strip was tapped → the PL journey
 */
export function useLoanFtux(eligible) {
  const { show: showToast } = useToast()
  const [plan, setPlan] = useState(readPlan)
  const [phase, setPhase] = useState('idle') /* idle → highlight → playing → leaving → done */

  /* a new participant (gate re-opened / variants cleared) starts from zero */
  useEffect(() => {
    const reset = () => {
      setPhase('idle')
      setPlan(readPlan())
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

  /* landing on Home: wait 1 s, then highlight → play (counted as a view) */
  useEffect(() => {
    if (!eligible || !plan.canPlay || phase !== 'idle') return undefined
    const t = window.setTimeout(() => {
      sessionFlag(KEY_SEEN_HERE, true)
      writeInt(KEY_VIEWS, readInt(KEY_VIEWS) + 1)
      writeInt(KEY_LAST_VIEW, plan.session)
      setPhase('highlight')
    }, LAG_MS)
    return () => window.clearTimeout(t)
  }, [eligible, plan, phase])

  useEffect(() => {
    if (phase === 'highlight') {
      const t = window.setTimeout(() => setPhase('playing'), HIGHLIGHT_MS)
      return () => window.clearTimeout(t)
    }
    if (phase === 'playing') {
      const t = window.setTimeout(() => setPhase('leaving'), AUTO_DISMISS_MS)
      return () => window.clearTimeout(t)
    }
    if (phase === 'leaving') {
      const t = window.setTimeout(() => {
        setPhase('done')
        setPlan(readPlan())
      }, EXIT_MS)
      return () => window.clearTimeout(t)
    }
    return undefined
  }, [phase])

  /* leaving Home ends it for this session */
  useEffect(() => {
    if (!eligible && (phase === 'highlight' || phase === 'playing')) setPhase('leaving')
  }, [eligible, phase])

  const showing = eligible && (phase === 'highlight' || phase === 'playing' || phase === 'leaving')

  const dismiss = useCallback(() => {
    setPhase((p) => (p === 'highlight' || p === 'playing' ? 'leaving' : p))
  }, [])

  /* "treat same as Loans Icon click": the PL journey */
  const openLoans = useCallback(() => {
    dismiss()
    showToast({ text: 'Opens the personal loan journey (not in this prototype)', icon: 'info', offset: 96 })
  }, [dismiss, showToast])

  return {
    showing,
    leaving: phase === 'leaving',
    playing: phase === 'playing',
    newTag: plan.newTag && !showing,
    dismiss,
    openLoans,
  }
}

/* The Lottie is the whole 720 × 180 strip; the card fills x 185–694 and y 39–180 of it, the NEW
   tag rides its top edge from y 28. The strip shows the box x 185–695 · y 24–180 (510 × 156):
   card, tag and a little air above the tag. */
const CROP = { x: 185, y: 24, w: 510, h: 156 }
const COMP = { w: 720, h: 180 }

/**
 * The strip. `anchorRef` is the Loans tab button: the joint (two fillets either side of the
 * tab's highlight) is lined up with it.
 */
export default function LoanFtux({ anchorRef, leaving, playing, onDismiss, onOpen }) {
  const wrapRef = useRef(null)
  const cardRef = useRef(null)
  const lottieRef = useRef(null)
  const animRef = useRef(null)
  /* where the Loans tab sits under the card: its centre from the card's right edge, its width */
  const [joint, setJoint] = useState(null)

  /* line the joint up with the Loans tab. Layout offsets, not screen rects. The wrapper and the
     bar are both centred in the app frame, so their right edges differ by half the width gap. */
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

  /* the Lottie: loaded paused; it plays once the icon's highlight is in */
  useEffect(() => {
    if (!lottieRef.current) return undefined
    const anim = lottie.loadAnimation({
      container: lottieRef.current,
      renderer: 'svg',
      loop: false,
      autoplay: false,
      animationData: loanFtuxAnimation,
      rendererSettings: { preserveAspectRatio: 'xMidYMid meet' },
    })
    animRef.current = anim
    return () => {
      anim.destroy()
      animRef.current = null
    }
  }, [])

  useEffect(() => {
    const anim = animRef.current
    if (!anim || !playing) return
    let reduce = false
    try {
      reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    } catch {
      /* noop */
    }
    /* reduced motion: the finished strip, still */
    if (reduce) anim.goToAndStop(300, true)
    else anim.goToAndPlay(0, true)
  }, [playing])

  /* a tap anywhere else (not the strip, not the Loans tab) dismisses it */
  useEffect(() => {
    if (leaving) return undefined
    const onDown = (e) => {
      const t = e.target
      if (wrapRef.current?.contains(t) || anchorRef?.current?.contains(t)) return
      onDismiss()
    }
    document.addEventListener('pointerdown', onDown, true)
    return () => document.removeEventListener('pointerdown', onDown, true)
  }, [leaving, onDismiss, anchorRef])

  const style = {
    '--lf-crop-ratio': `${CROP.w} / ${CROP.h}`,
    '--lf-svg-w': `${(COMP.w / CROP.w) * 100}%`,
    '--lf-svg-h': `${(COMP.h / CROP.h) * 100}%`,
    '--lf-svg-x': `${(-CROP.x / CROP.w) * 100}%`,
    '--lf-svg-y': `${(-CROP.y / CROP.h) * 100}%`,
    '--lf-card-top': `${((39 - CROP.y) / CROP.h) * 100}%`,
    ...(joint == null ? {} : { '--loan-ftux-tail': `${joint.right}px`, '--loan-ftux-tab-w': `${joint.width}px` }),
  }

  return (
    <aside ref={wrapRef} className={`loan-ftux${leaving ? ' loan-ftux--leaving' : ''}`} aria-label="New: Meesho personal loan up to ₹60,000">
      <div className={`loan-ftux-card${joint == null ? '' : ' loan-ftux-card--joined'}`} ref={cardRef} style={style}>
        {/* the strip itself: tapping it = tapping the Loans icon (the PL journey) */}
        <button type="button" className="loan-ftux-body" aria-label="Meesho personal loan, up to ₹60,000" onClick={onOpen}>
          <span className="loan-ftux-lottie" ref={lottieRef} aria-hidden />
        </button>
        <button type="button" className="loan-ftux-close" aria-label="Close" onClick={onDismiss}>
          <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden>
            <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
        {/* Android: the joint into the Loans tab's highlight, concave fillets either side of it */}
        <span className="loan-ftux-fillet loan-ftux-fillet--l" aria-hidden />
        <span className="loan-ftux-fillet loan-ftux-fillet--r" aria-hidden />
        {/* iOS: the tooltip's caret, pointing down at the Loans tab — its fill overlaps the card by
            1.5px (covering the card's stroke across its base); the stroke runs down the two slanted
            sides only, from where they leave the card, so nothing pokes out at the joint */}
        <span className="loan-ftux-caret" aria-hidden>
          <svg width="20" height="12" viewBox="0 0 20 12">
            <path d="M0 0H20L11.5 10.3Q10 11.8 8.5 10.3Z" fill="#c3e8fa" />
            <path d="M1.24 1.5L8.5 10.3Q10 11.8 11.5 10.3L18.76 1.5" fill="none" style={{ stroke: 'var(--loan-ftux-stroke)' }} strokeWidth="1" />
          </svg>
        </span>
      </div>
    </aside>
  )
}
