import { useEffect, useState } from 'react'
import { onRootScroll } from '../utils/scrollRoot'
import { useUiTheme } from '../utils/uiTheme'

/* the glass forms once the photo's bottom edge has risen to the bar's bottom edge, and clears
   only when it is this far back below it, so a scroll that stops on the line never flickers */
const CLEAR_BELOW = 8

/**
 * PDP top bar on the iOS skin: no bar while the product photo is under it (floating capsules
 * over the photo), the full glass bar once the photo has scrolled up out from under it.
 * Measures on screen (getBoundingClientRect), so it works for the window and for the Duo
 * screen's own scroller alike. The bar ends 16px under the back capsule (Variant A's bar).
 * Inert (false) on the Android skin or when `enabled` is false.
 */
export function usePdpBarGlass(headerRef, { enabled = true, rootKey = 'window' } = {}) {
  const [uiTheme] = useUiTheme()
  const active = enabled && uiTheme === 'ios'
  const [glass, setGlass] = useState(false)

  useEffect(() => {
    if (!active) {
      setGlass(false)
      return undefined
    }
    /* two rect reads per scroll event (already one per frame); React skips the render while
       the answer stays the same */
    const measure = () => {
      const header = headerRef.current
      const hero = header?.parentElement?.querySelector('.pdp-hero')
      const back = header?.querySelector('.pdp-back')
      if (!header || !hero || !back) return
      const barBottom = back.getBoundingClientRect().bottom + 16
      const heroBottom = hero.getBoundingClientRect().bottom
      setGlass((prev) => (prev ? heroBottom < barBottom + CLEAR_BELOW : heroBottom <= barBottom))
    }
    measure()
    const off = onRootScroll(measure)
    window.addEventListener('resize', measure)
    return () => {
      off()
      window.removeEventListener('resize', measure)
    }
  }, [active, rootKey, headerRef])

  return active && glass
}
