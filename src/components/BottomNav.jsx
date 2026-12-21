import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import './BottomNav.css'
import homeActiveSrc from '../assets/bottom-nav/home-active.svg'
import homeHouseSrc from '../assets/bottom-nav/home-house.svg'
import homeMSrc from '../assets/bottom-nav/home-m.svg'
import categoriesSrc from '../assets/bottom-nav/categories.svg'
import categoriesActiveSrc from '../assets/bottom-nav/categories-active.svg'
import mallSrc from '../assets/bottom-nav/mall.svg'
import mallActiveSrc from '../assets/bottom-nav/mall-active.svg'
import liveSrc from '../assets/bottom-nav/live.svg'
import liveActiveSrc from '../assets/bottom-nav/live-active.svg'
import ordersSrc from '../assets/bottom-nav/orders.svg'
import ordersActiveSrc from '../assets/bottom-nav/orders-active.svg'
import loansSrc from '../assets/loans/loans.svg'
import loansActiveSrc from '../assets/loans/loans-active.svg'
import { getUiTheme, useCommittedPosture, useUiLayout, useUiTheme } from '../utils/uiTheme'
import { useScrollChrome } from '../hooks/useScrollChrome'
import { loanNavOn, useVariants } from '../utils/homeVariants'
import LoanFtux, { useLoanFtux } from './LoanFtux'
import {
  LgCategories,
  LgCategoriesActive,
  LgHome,
  LgHomeActive,
  LgMall,
  LgMallActive,
  LgOrders,
  LgOrdersActive,
  LgLoans,
  LgLoansActive,
  LgTab,
  LgVideo,
  LgVideoActive,
} from './ios/LiquidIcons'

/* SoT bottom-nav icons (Design SoT · 158:20084), exported from Figma. Each tab has its own
   idle (grey line) and selected (filled, coloured) art. Every icon is a 26×26 <svg> that
   places the exported files at their Figma offsets, so the skins' `svg` sizing rules
   (the Duo rail) keep working unchanged. A tab is the SoT's 60 × 42 frame (Home, Live Video,
   Mall, My Orders, Categories): this 26px icon over an 11px regular label, on every skin. */
const NavGlyph = ({ parts }) => (
  <svg viewBox="0 0 26 26" width="26" height="26" overflow="visible" aria-hidden>
    {parts.map(([href, x, y, w, h]) => (
      <image key={href} href={href} x={x} y={y} width={w} height={h} preserveAspectRatio="none" />
    ))}
  </svg>
)

const HomeIcon = ({ active }) => (
  <NavGlyph
    parts={
      active
        ? [[homeActiveSrc, 0.5, 2, 25, 21.43]]
        : [
            [homeHouseSrc, 0.967, 2.881, 24.232, 20.28],
            [homeMSrc, 7.548, 11.941, 10.907, 7.24],
          ]
    }
  />
)

const CategoriesIcon = ({ active }) => (
  <NavGlyph parts={[active ? [categoriesActiveSrc, 0.928, 2, 24.143, 22] : [categoriesSrc, 0, 0, 26, 26]]} />
)

const MallIcon = ({ active }) => (
  <NavGlyph parts={[active ? [mallActiveSrc, 0, 0, 26, 26] : [mallSrc, -0.602, -0.602, 27.204, 27.204]]} />
)

const LiveIcon = ({ active }) => (
  <NavGlyph parts={[[active ? liveActiveSrc : liveSrc, 0.928, 5.697, 24.143, 14.606]]} />
)

const OrdersIcon = ({ active }) => (
  <NavGlyph parts={[[active ? ordersActiveSrc : ordersSrc, 2, 2.501, 22, 20.738]]} />
)

/* Loan new design: a ₹ in a circle, drawn to the other tabs' line weight (1.3px at 26px) */
const LoansIcon = ({ active }) => <NavGlyph parts={[[active ? loansActiveSrc : loansSrc, 0, 0, 26, 26]]} />

/* iOS skin: the Liquid Glass icon set (Figma Liquid Glass · 748:12154) — grey line idle, the
   set's filled colour art selected — drawn at 24px in the same 26px slot */
const glassTab = (Idle, Active, Sot) =>
  function TabIcon({ active }) {
    const [theme] = useUiTheme()
    return theme === 'ios' ? <LgTab Icon={active ? Active : Idle} /> : <Sot active={active} />
  }

export const NAV_ITEMS = [
  { id: 'home', label: 'Home', to: '/', Icon: glassTab(LgHome, LgHomeActive, HomeIcon) },
  { id: 'categories', label: 'Categories', Icon: glassTab(LgCategories, LgCategoriesActive, CategoriesIcon) },
  { id: 'mall', label: 'Mall', Icon: glassTab(LgMall, LgMallActive, MallIcon) },
  { id: 'live', label: 'Live Video', Icon: glassTab(LgVideo, LgVideoActive, LiveIcon) },
  { id: 'orders', label: 'My Orders', to: '/orders', Icon: glassTab(LgOrders, LgOrdersActive, OrdersIcon) },
]

/* loan new design (variant loanNav=on): Loans takes Live Video's place and My Orders reads
   Orders, as in the design. Loans has no page in the prototype. */
const LOAN_NAV_ITEMS = NAV_ITEMS.map((item) => {
  if (item.id === 'live') return { id: 'loans', label: 'Loans', Icon: glassTab(LgLoans, LgLoansActive, LoansIcon) }
  if (item.id === 'orders') return { ...item, label: 'Orders' }
  return item
})

/**
 * The bar's tabs for a variant (same shape as NAV_ITEMS). `loanNav` is 'on' / 'off' or a
 * boolean; left out, it reads the stored variant.
 */
export function getNavItems(loanNav = loanNavOn()) {
  return loanNav === true || loanNav === 'on' ? LOAN_NAV_ITEMS : NAV_ITEMS
}

/** Live tabs for the current variant (follows the tester gate's loanNav pick). */
export function useNavItems() {
  const { loanNav } = useVariants()
  return getNavItems(loanNav)
}

/* ---------- glass tab bar: the selection lens glides between tabs ----------
   BottomNav is rendered per page (Home, My Orders), so a tab switch unmounts one bar and
   mounts another. React renders the incoming page while the outgoing bar is still mounted,
   so `liveTab` (the tab of the bar on screen) is, at that moment, the tab being left: the new
   bar starts its lens there and glides it over (Figma smart-animate). Arriving with no bar on
   screen (back from a product page, say) shows the tab straight away. */
let liveTab = null
/* …and whether that bar was minimised: the new bar starts minimised too, then expands while its
   lens glides, as ONE motion (not "grow, then slide") */
let liveMin = false

/* how long a tap-expansion of the minimised bar takes (matches --tab-min-dur on
   .bottom-nav--expanding in glassNav.css); taps are held back until it has landed */
const TAP_EXPAND_MS = 280

const reducedMotion = () => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

/* where the lens sits for a tab: its four edges inside the bar (left/right from the bar's sides) */
function lensBox(item) {
  const nav = item?.offsetParent
  if (!nav || !item.offsetWidth) return null
  return {
    left: item.offsetLeft,
    right: nav.clientWidth - (item.offsetLeft + item.offsetWidth),
    top: item.offsetTop,
    height: item.offsetHeight,
  }
}

function placeLens(lens, box) {
  lens.style.left = `${box.left}px`
  lens.style.right = `${box.right}px`
  lens.style.top = `${box.top}px`
  lens.style.height = `${box.height}px`
}

/* CSS cubic-bezier(x1, y1, x2, y2) as a function of progress 0..1 */
function cubicBezier(x1, y1, x2, y2) {
  const cx = 3 * x1
  const bx = 3 * (x2 - x1) - cx
  const ax = 1 - cx - bx
  const cy = 3 * y1
  const by = 3 * (y2 - y1) - cy
  const ay = 1 - cy - by
  const x = (t) => ((ax * t + bx) * t + cx) * t
  const y = (t) => ((ay * t + by) * t + cy) * t
  return (p) => {
    if (p <= 0) return 0
    if (p >= 1) return 1
    let lo = 0
    let hi = 1
    let t = p
    for (let i = 0; i < 24; i += 1) {
      const v = x(t)
      if (Math.abs(v - p) < 1e-5) break
      if (v < p) lo = t
      else hi = t
      t = (lo + hi) / 2
    }
    return y(t)
  }
}

const LEAD_EASE = cubicBezier(0.25, 1.25, 0.5, 1) /* soft overshoot */
const TRAIL_EASE = cubicBezier(0.6, 0, 0.25, 1.05) /* late start, catches up */
const SQUASH_EASE = cubicBezier(0.42, 0, 0.58, 1) /* ease-in-out */
const LEAD_MS = 380
const TRAIL_MS = 440
const SQUASH_MS = 420

/* Smart-animate between two tabs, as a liquid lens: the leading edge springs ahead (soft
   overshoot), the trailing edge starts late and catches up, so the lens stretches toward the
   new tab and gathers back into a capsule there; it flattens a touch mid-flight. ~440ms.
   Frame by frame toward the tab's LIVE box (`liveTo`), so it lands exactly even while the bar
   itself is resizing (expanding from minimised in the same motion). Returns a handle with
   cancel() and playState, like an Animation. */
function glideLens(lens, from, liveTo, onDone) {
  const t0 = performance.now()
  let raf = 0
  let running = true
  const finish = () => {
    running = false
    lens.style.transform = ''
    const to = liveTo()
    if (to) placeLens(lens, to)
    onDone?.(to)
  }
  const step = (now) => {
    if (!running) return
    const t = now - t0
    const to = liveTo()
    if (!to || t >= TRAIL_MS) {
      finish()
      return
    }
    const rightward = to.left > from.left
    const lead = rightward ? 'right' : 'left'
    const trail = rightward ? 'left' : 'right'
    const pl = LEAD_EASE(Math.min(1, t / LEAD_MS))
    const pt = TRAIL_EASE(t / TRAIL_MS)
    placeLens(lens, {
      [lead]: from[lead] + (to[lead] - from[lead]) * pl,
      [trail]: from[trail] + (to[trail] - from[trail]) * pt,
      top: from.top + (to.top - from.top) * pl,
      height: from.height + (to.height - from.height) * pl,
    })
    const ps = SQUASH_EASE(Math.min(1, t / SQUASH_MS))
    lens.style.transform = `scaleY(${ps < 0.5 ? 1 - 0.24 * ps : 0.88 + 0.24 * (ps - 0.5)})`
    raf = requestAnimationFrame(step)
  }
  raf = requestAnimationFrame(step)
  return {
    cancel() {
      cancelAnimationFrame(raf)
      running = false
      lens.style.transform = ''
    },
    get playState() {
      return running ? 'running' : 'finished'
    },
  }
}

/**
 * App bottom nav. Only Home and My Orders navigate; the rest are placeholders.
 * On the iOS skin it floats as a glass bar and stays full while the feed scrolls; its selection
 * lens slides from tab to tab. With the loan design on, Home also shows the Loans FTUX card.
 */
export default function BottomNav({ active }) {
  const navigate = useNavigate()
  const [uiTheme] = useUiTheme()
  const glass = uiTheme === 'ios'
  const items = useNavItems()
  const loans = items.some((item) => item.id === 'loans')

  /* the tab drawn as selected: starts on the tab being left (see liveTab), then moves */
  const [shown, setShown] = useState(() => {
    const from = liveTab
    const canGlide = getUiTheme() === 'ios' && !reducedMotion()
    return canGlide && from && from !== active && items.some((item) => item.id === from) ? from : active
  })
  /* the bar being left was minimised: start minimised too, then expand with the glide */
  const [entering, setEntering] = useState(() => liveMin && getUiTheme() === 'ios' && !reducedMotion())

  useLayoutEffect(() => {
    liveTab = active
    return () => {
      if (liveTab === active) {
        liveTab = null
        liveMin = false
      }
    }
  }, [active])

  /* after the start pose has painted, move to the real tab (and out of the minimised start) in
     the same frame, so the lens glide and the bar's expansion run as one motion */
  useEffect(() => {
    if (shown === active && !entering) return undefined
    const go = () => {
      setShown(active)
      setEntering(false)
    }
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(go)
    })
    /* frames sleep in a background tab: never leave the bar on the old tab */
    const fallback = window.setTimeout(go, 300)
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(fallback)
    }
  }, [shown, active, entering])

  /* ---- the lens (iOS only; hidden by CSS on Android) ---- */
  const navRef = useRef(null)
  const lensRef = useRef(null)
  const itemRefs = useRef({})
  const lensAt = useRef(null) /* { id, box }: the tab the lens is drawn on, and where */
  const lensAnims = useRef([])
  const shownRef = useRef(shown)

  useLayoutEffect(() => {
    shownRef.current = shown
    const lens = lensRef.current
    const to = lensBox(itemRefs.current[shown])
    if (!lens || !to) return
    const from = lensAt.current
    lensAt.current = { id: shown, box: to }
    /* glide only when the selected tab changes (a skin switch or a variant swap just re-places it) */
    const moved = from && from.id !== shown && Math.abs(from.box.left - to.left) > 1
    lensAnims.current.forEach((a) => a.cancel())
    lensAnims.current = []
    if (!moved || !glass || reducedMotion()) {
      placeLens(lens, to)
      return
    }
    placeLens(lens, from.box)
    lensAnims.current = [
      glideLens(lens, from.box, () => lensBox(itemRefs.current[shownRef.current]), (box) => {
        if (box) lensAt.current = { id: shownRef.current, box }
      }),
    ]
  }, [shown, glass, items])

  /* keep the lens on its tab when the bar changes size (rotation, Duo widths, skin switch) */
  useEffect(() => {
    const nav = navRef.current
    if (!nav || typeof ResizeObserver !== 'function') return undefined
    const ro = new ResizeObserver(() => {
      const lens = lensRef.current
      const to = lensBox(itemRefs.current[shownRef.current])
      if (!lens || !to) return
      if (lensAnims.current.some((a) => a.playState === 'running')) return
      placeLens(lens, to)
      lensAt.current = { id: shownRef.current, box: to }
    })
    ro.observe(nav)
    /* the bar and its tabs resize on one curve when it minimises: settle the lens on the
       final boxes once they land */
    const settle = (e) => {
      if (e.propertyName !== 'height' && e.propertyName !== 'width') return
      const lens = lensRef.current
      const to = lensBox(itemRefs.current[shownRef.current])
      if (!lens || !to || lensAnims.current.some((a) => a.playState === 'running')) return
      placeLens(lens, to)
      lensAt.current = { id: shownRef.current, box: to }
    }
    nav.addEventListener('transitionend', settle)
    return () => {
      ro.disconnect()
      nav.removeEventListener('transitionend', settle)
    }
  }, [])

  /* ---- loan new design: the FTUX card + a highlight capsule on Loans while it shows ---- */
  const ftux = useLoanFtux(loans && active === 'home')
  const loansRef = useRef(null)

  /* ---- iOS 26 tab bar: minimised while the page scrolls down ----
     Narrower, a little lower, icons only (labels fade away); back to full on a scroll up or at
     the top. Same rule (and thresholds) as Home's top bar, so the two move together. Never
     while the Loans FTUX card stands on the bar. */
  const [uiLayout] = useUiLayout()
  const committedPosture = useCommittedPosture()
  const scrollChrome = useScrollChrome({ enabled: glass, rootKey: `${uiLayout}:${committedPosture ?? ''}` })
  const holdChrome = scrollChrome.hold
  const minimized = glass && (entering || (scrollChrome.collapsed && !ftux.showing))

  useLayoutEffect(() => {
    liveMin = minimized
  }, [minimized])

  /* a page opened from the bar shows it full even when the page opens scrolled down: it
     minimises on the first scroll down, not on arrival */
  useLayoutEffect(() => {
    holdChrome(false)
  }, [holdChrome])

  /* A tap on the minimised bar: FIRST it expands, at once (on pointer-down, on a quicker
     curve), with nothing else visible meanwhile (no press dip, no lens move); THEN the tap
     goes through — the lens glides to the tapped tab and the tab changes with it — and the
     bar stays full until the page is scrolled again. Keyboard (Enter / Space) does the same. */
  const [tapExpanding, setTapExpanding] = useState(false)
  const expandingUntil = useRef(0)
  const deferredTap = useRef(0)
  const replaying = useRef(false)
  const expandFromTap = () => {
    expandingUntil.current = performance.now() + TAP_EXPAND_MS
    setTapExpanding(true)
    holdChrome(false)
  }
  useEffect(() => {
    if (!tapExpanding) return undefined
    const t = window.setTimeout(() => setTapExpanding(false), TAP_EXPAND_MS)
    return () => window.clearTimeout(t)
  }, [tapExpanding])
  useEffect(() => () => window.clearTimeout(deferredTap.current), [])
  const onNavPointerDown = () => {
    if (minimized) expandFromTap()
  }
  const onNavClick = (e) => {
    /* the held tap, let through once the bar is full */
    if (replaying.current) {
      replaying.current = false
      return
    }
    if (minimized) expandFromTap()
    const wait = expandingUntil.current - performance.now()
    if (wait <= 0) return
    /* still growing: hold the tap, then replay it on the full bar */
    e.preventDefault()
    e.stopPropagation()
    const tab = e.target.closest?.('.bottom-nav-item')
    if (!tab || tab.classList.contains('bottom-nav-item--static')) return
    window.clearTimeout(deferredTap.current)
    deferredTap.current = window.setTimeout(() => {
      replaying.current = true
      tab.click()
    }, wait)
  }

  return (
    <>
      <div className="bottom-nav-wash" aria-hidden />
      <nav
        ref={navRef}
        className={`bottom-nav${minimized ? ' bottom-nav--min' : ''}${tapExpanding ? ' bottom-nav--expanding' : ''}`}
        aria-label="Primary"
        onPointerDownCapture={onNavPointerDown}
        onClickCapture={onNavClick}
      >
        <span ref={lensRef} className="bottom-nav-lens" aria-hidden />
        {items.map(({ id, label, to, Icon }) => {
          const isActive = id === active
          const isShown = id === shown
          const isLoans = id === 'loans'
          const spot = isLoans && ftux.showing && !ftux.leaving
          const tappable = Boolean(to)
          let onClick
          if (tappable && !isActive) onClick = () => navigate(to)
          /* Loans: the personal-loan journey (the FTUX strip's tap does the same) */
          else if (isLoans) onClick = ftux.openLoans
          const interactive = tappable || Boolean(onClick)
          return (
            <button
              key={id}
              ref={(el) => {
                itemRefs.current[id] = el
                if (isLoans) loansRef.current = el
              }}
              type="button"
              className={`bottom-nav-item${isShown ? ' bottom-nav-item--active' : ''}${interactive ? '' : ' bottom-nav-item--static'}${spot ? ' bottom-nav-item--spot' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              aria-disabled={interactive ? undefined : true}
              onClick={onClick}
            >
              {/* idle and selected art stacked, so the switch cross-fades on the glass bar */}
              <span className="bottom-nav-icon">
                <span className="bottom-nav-glyph bottom-nav-glyph--idle">
                  <Icon active={false} />
                </span>
                <span className="bottom-nav-glyph bottom-nav-glyph--on">
                  <Icon active />
                </span>
                {/* after the Loans FTUX: Highlight → New (LoanFtux.jsx decides how long) */}
                {isLoans && ftux.newTag && <span className="bottom-nav-new">NEW</span>}
              </span>
              <span className="bottom-nav-label">{label}</span>
            </button>
          )
        })}
      </nav>
      {ftux.showing && (
        <LoanFtux
          anchorRef={loansRef}
          leaving={ftux.leaving}
          playing={ftux.playing}
          onDismiss={ftux.dismiss}
          onOpen={ftux.openLoans}
        />
      )}
    </>
  )
}
