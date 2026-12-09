import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getScrollY, onRootScroll } from '../utils/scrollRoot'

export const CHROME_DEFAULTS = {
  collapseAt: 56, /* scrolling DOWN past this scrollY collapses the header… */
  expandAt: 16, /* …and it is always full this close to the top */
  upTravel: 10, /* scrolling back UP this far (from the lowest point) brings the full bar back */
  downTravel: 10, /* …and scrolling down this far again (past collapseAt) collapses it again */
}

export const CHROME_INITIAL = { collapsed: false, anchorY: 0 }

/**
 * Pure state transition — returns `prev` itself when nothing changes.
 * `anchorY` is the turning point the travel is measured from: while collapsed, the lowest
 * point reached (the furthest down the page); while expanded, the highest. Small wobbles of
 * a few px either way never flip the bar.
 */
export function nextChromeState(prev, { y }, o = CHROME_DEFAULTS) {
  const opts = { ...CHROME_DEFAULTS, ...o }
  const anchorY = prev.anchorY ?? 0
  /* at the top the bar is always full */
  if (y <= opts.expandAt) {
    return !prev.collapsed && anchorY === y ? prev : { collapsed: false, anchorY: y }
  }
  if (prev.collapsed) {
    if (y > anchorY) return { collapsed: true, anchorY: y }
    if (anchorY - y >= opts.upTravel) return { collapsed: false, anchorY: y }
    return prev
  }
  if (y < anchorY) return { collapsed: false, anchorY: y }
  if (y > opts.collapseAt && y - anchorY >= opts.downTravel) return { collapsed: true, anchorY: y }
  return prev
}

/**
 * iOS 26-style scroll-driven navigation chrome.
 * - `collapsed`: Home header keeps only its search row. It collapses on scrolling down past
 *   `collapseAt`, and the full bar comes back as soon as the user scrolls back up
 *   (`upTravel`), not only near the top.
 * - `hold(collapsed)`: set the bar for a jump the page makes itself (e.g. back up to the top
 *   of a newly picked feed), so that jump is not read as the user scrolling up.
 * The iOS tab bar (BottomNav) uses the same rule to minimise (icons only, narrower, lower).
 * Inert when `enabled` is false (Meesho/Android skin).
 */
export function useScrollChrome({ enabled = true, rootKey = 'window', ...overrides } = {}) {
  const opts = { ...CHROME_DEFAULTS, ...overrides }
  const [state, setState] = useState({ collapsed: false })
  /* the turning point changes on every scroll frame: kept out of React state so Home only
     re-renders when the bar actually flips */
  const machine = useRef(CHROME_INITIAL)
  /* the next scroll frame comes from a jump the page made itself (hold) */
  const held = useRef(false)

  useEffect(() => {
    if (!enabled) {
      machine.current = CHROME_INITIAL
      setState((prev) => (prev.collapsed ? { collapsed: false } : prev))
      return undefined
    }
    /* a new scroll root (Duo posture change): keep the bar as it is and measure from here; a
       page that opens scrolled down (Back to a feed position) collapses on its first frame */
    machine.current = machine.current.collapsed ? { collapsed: true, anchorY: getScrollY() } : CHROME_INITIAL
    let ticking = false
    const onScroll = () => {
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => {
        ticking = false
        const y = getScrollY()
        if (held.current) {
          held.current = false
          machine.current = { collapsed: machine.current.collapsed, anchorY: y }
          return
        }
        const next = nextChromeState(machine.current, { y }, opts)
        if (next === machine.current) return
        machine.current = next
        setState((prev) => (prev.collapsed === next.collapsed ? prev : { collapsed: next.collapsed }))
      })
    }
    onScroll()
    return onRootScroll(onScroll)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, rootKey, opts.collapseAt, opts.expandAt, opts.upTravel, opts.downTravel])

  const hold = useCallback(
    (collapsed) => {
      if (!enabled) return
      held.current = true
      machine.current = { collapsed, anchorY: machine.current.anchorY }
      setState((prev) => (prev.collapsed === collapsed ? prev : { collapsed }))
    },
    [enabled],
  )

  return useMemo(() => ({ collapsed: state.collapsed, hold }), [state.collapsed, hold])
}
