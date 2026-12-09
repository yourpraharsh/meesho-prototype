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
  <NavGlyph parts={[[active ? categoriesActiveSrc : categoriesSrc, 0.928, 2, 24.143, 22]]} />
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

export const NAV_ITEMS = [
  { id: 'home', label: 'Home', to: '/', Icon: HomeIcon },
  { id: 'categories', label: 'Categories', Icon: CategoriesIcon },
  { id: 'mall', label: 'Mall', Icon: MallIcon },
  { id: 'live', label: 'Live Video', Icon: LiveIcon },
  { id: 'orders', label: 'My Orders', to: '/orders', Icon: OrdersIcon },
]

/* loan new design (variant loanNav=on): Loans takes Live Video's place and My Orders reads
   Orders, as in the design. Loans has no page in the prototype. */
const LOAN_NAV_ITEMS = NAV_ITEMS.map((item) => {
  if (item.id === 'live') return { id: 'loans', label: 'Loans', Icon: LoansIcon }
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

/* Smart-animate between two tabs, as a liquid lens: the leading edge springs ahead (soft
   overshoot), the trailing edge starts late and catches up, so the lens stretches toward the
   new tab and gathers back into a capsule there; it flattens a touch mid-flight. Each edge
   is its own animation, so both keep smooth velocities. ~440ms in all. */
function glideLens(lens, from, to) {
  const rightward = to.left > from.left
  const lead = rightward ? 'right' : 'left'
  const trail = rightward ? 'left' : 'right'
  const edge = (side) => [`${from[side]}px`, `${to[side]}px`]
  return [
    lens.animate({ [lead]: edge(lead) }, { duration: 380, easing: 'cubic-bezier(0.25, 1.25, 0.5, 1)' }),
    lens.animate({ [trail]: edge(trail) }, { duration: 440, easing: 'cubic-bezier(0.6, 0, 0.25, 1.05)' }),
    lens.animate({ transform: ['scaleY(1)', 'scaleY(0.88)', 'scaleY(1)'] }, { duration: 420, easing: 'ease-in-out' }),
  ]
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

  useLayoutEffect(() => {
    liveTab = active
    return () => {
      if (liveTab === active) liveTab = null
    }
  }, [active])

  /* after the start pose has painted, move to the real tab so the lens and the icons animate */
  useEffect(() => {
    if (shown === active) return undefined
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => setShown(active))
    })
    /* frames sleep in a background tab: never leave the bar on the old tab */
    const fallback = window.setTimeout(() => setShown(active), 300)
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(fallback)
    }
  }, [shown, active])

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
    placeLens(lens, to)
    lensAt.current = { id: shown, box: to }
    /* glide only when the selected tab changes (a skin switch or a variant swap just re-places it) */
    const moved = from && from.id !== shown && Math.abs(from.box.left - to.left) > 1
    if (!moved || !glass || reducedMotion() || typeof lens.animate !== 'function') return
    lensAnims.current.forEach((a) => a.cancel())
    lensAnims.current = glideLens(lens, from.box, to)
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
  const minimized = glass && scrollChrome.collapsed && !ftux.showing

  return (
    <>
      <div className="bottom-nav-wash" aria-hidden />
      <nav ref={navRef} className={`bottom-nav${minimized ? ' bottom-nav--min' : ''}`} aria-label="Primary">
        <span ref={lensRef} className="bottom-nav-lens" aria-hidden />
        {items.map(({ id, label, to, Icon }) => {
          const isActive = id === active
          const isShown = id === shown
          const isLoans = id === 'loans'
          const spot = isLoans && ftux.showing && !ftux.leaving
          const tappable = Boolean(to)
          let onClick
          if (tappable && !isActive) onClick = () => navigate(to)
          /* no loans page: tapping Loans is the FTUX's "got it" */
          else if (isLoans && ftux.showing) onClick = ftux.dismiss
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
              </span>
              <span className="bottom-nav-label">{label}</span>
            </button>
          )
        })}
      </nav>
      {ftux.showing && <LoanFtux anchorRef={loansRef} leaving={ftux.leaving} onDismiss={ftux.dismiss} />}
    </>
  )
}
