/**
 * Design variants, picked by the moderator on the tester gate's FIRST screen (every skin), before
 * the pincode / payment / pickup-card questions. One screen, five choices (Android asks pf, od and
 * loanNav; pill and sale are iOS top-bar variants):
 *   pf       'on' | 'off'            parallel feeds. On: Home opens on the feed tiles row (For You,
 *                                     Ganesh Chaturthi…) and search has the visual filters. Off (the fallback,
 *                                     today's app): Home shows "Products for you" with Sort · Category ·
 *                                     Gender · Filters (glass pills on iOS) that dock to the top bar
 *                                     like the feed row, and the search pages have the same pills.
 *   od       '0-4' | '5plus'          orders delivered. 0–4 OD users see the language (अ/A) icon
 *                                     in the top bars (Home on iOS, every product page except
 *                                     Gold and Mall too); 5+ OD users don't.
 *   pill     'refer' | 'pl' | 'bnpl'  the pill right of the profile picture: Refer and Earn,
 *                                     Personal loan, or Pay Later limit (BNPL, "Limit upto ₹2000").
 *   loanNav  'off' | 'on'             loan new design: a Loans tab in the bottom bar + its FTUX card.
 *   sale     'off' | 'on'             sale colour: the Home top bar turns red instead of white glass.
 *
 * URL params pre-select (read once at load, kept for the tab session): ?pf=on|off ?od=0-4|5plus
 * ?pill=refer|pl|bnpl ?loanNav=on|off ?sale=on|off. With od, pill, loanNav and sale set the
 * screen is skipped (pf is not required, so earlier links still skip it; it defaults to on).
 * Legacy ?tenure=new|old (earlier links) maps to od + pill.
 */
import { useEffect, useState } from 'react'

export const VARIANT_OPTIONS = {
  pf: ['on', 'off'],
  od: ['0-4', '5plus'],
  pill: ['refer', 'pl', 'bnpl'],
  loanNav: ['off', 'on'],
  sale: ['off', 'on'],
}

/* today's prototype: parallel feeds, no language icon, Pay Later pill, no Loans tab, white top bar */
export const VARIANT_DEFAULTS = { pf: 'on', od: '5plus', pill: 'bnpl', loanNav: 'off', sale: 'off' }

const KEYS = {
  pf: 'meesho-var-pf',
  od: 'meesho-var-od',
  pill: 'meesho-var-pill',
  loanNav: 'meesho-var-loan-nav',
  sale: 'meesho-var-sale',
}

export const VARIANTS_EVENT = 'meesho-variants-change'

const valid = (name, value) => VARIANT_OPTIONS[name]?.includes(value)

function read(name) {
  try {
    const v = window.sessionStorage.getItem(KEYS[name])
    return valid(name, v) ? v : null
  } catch {
    return null
  }
}

function write(name, value) {
  try {
    if (value == null) window.sessionStorage.removeItem(KEYS[name])
    else if (valid(name, value)) window.sessionStorage.setItem(KEYS[name], value)
  } catch {
    /* storage unavailable — defaults apply */
  }
}

function consumeUrlParams() {
  if (typeof window === 'undefined') return
  try {
    const p = new URLSearchParams(window.location.search)
    const tenure = p.get('tenure')
    if (tenure === 'new') {
      write('od', '0-4')
      write('pill', 'refer')
    } else if (tenure === 'old') {
      write('od', '5plus')
      write('pill', 'bnpl')
    }
    Object.keys(KEYS).forEach((name) => {
      const v = p.get(name)
      if (valid(name, v)) write(name, v)
    })
  } catch {
    /* noop */
  }
}
consumeUrlParams()

/** The stored pick for one variant, or null when the moderator has not chosen it yet. */
export function getStoredVariant(name) {
  return read(name)
}

/** All five, with today's defaults for any not chosen. */
export function getVariants() {
  return {
    pf: read('pf') ?? VARIANT_DEFAULTS.pf,
    od: read('od') ?? VARIANT_DEFAULTS.od,
    pill: read('pill') ?? VARIANT_DEFAULTS.pill,
    loanNav: read('loanNav') ?? VARIANT_DEFAULTS.loanNav,
    sale: read('sale') ?? VARIANT_DEFAULTS.sale,
  }
}

/** True once every variant asked has a stored pick — the gate's variants screen is then skipped.
 *  pf never holds the screen open (it came later; links made before it still skip the screen),
 *  so the default list is od, pill, loanNav and sale; Android passes just od and loanNav. */
export function variantsChosen(names = Object.keys(KEYS).filter((name) => name !== 'pf')) {
  return names.every((name) => read(name) != null)
}

/** Store several picks at once (the gate's Continue). */
export function setVariants(picks) {
  Object.entries(picks || {}).forEach(([name, value]) => {
    if (name in KEYS) write(name, value)
  })
  window.dispatchEvent(new Event(VARIANTS_EVENT))
}

/** Forget every pick (the gate re-opens for a new participant). */
export function clearVariants() {
  Object.keys(KEYS).forEach((name) => write(name, null))
  window.dispatchEvent(new Event(VARIANTS_EVENT))
}

/* convenience reads */
export const showsLanguageIcon = () => getVariants().od === '0-4'
export const getTopPill = () => getVariants().pill
export const loanNavOn = () => getVariants().loanNav === 'on'
export const saleThemeOn = () => getVariants().sale === 'on'
export const parallelFeedsOn = () => getVariants().pf !== 'off'

/** Live variants for components ({ pf, od, pill, loanNav, sale }). */
export function useVariants() {
  const [value, set] = useState(getVariants)
  useEffect(() => {
    const sync = () => set(getVariants())
    sync()
    window.addEventListener(VARIANTS_EVENT, sync)
    return () => window.removeEventListener(VARIANTS_EVENT, sync)
  }, [])
  return value
}
