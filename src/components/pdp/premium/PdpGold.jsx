import goldChipWordmark from '../../../assets/pdp-premium/gold-chip-wordmark.svg'
import goldTrustedBadge from '../../../assets/pdp-premium/gold-m-trusted.svg'
import goldAppBarLogo from '../../../assets/pdp-premium/gold-logo@3x.png'
import coinIcon from '../../../assets/pdp-premium/coin-stage4.png'
import ratingStarIcon from '../../../assets/pdp-sot/info/rating-star.svg'
import { goldCoinsFor } from './premiumPdp'
import './PdpPremium.css'

/* Gold product page — Figma "GOLD-v3" (fEDgsXztF7oDFttCqmliZD) frame 3563:101424.
   Only what the Gold page adds to the regular one lives here; title, price, size, sold by,
   highlights and reviews stay the regular modules. Skin-agnostic (Android and iOS). */

/**
 * Top of the Gold page (product image section 3563:101428): a brown-to-cream band
 * (#603C2B → #F8F0E2, the Gold app bar's brown at the top) with the product photo as a white
 * rounded card 12px in from every side. `children` is the page's own hero block, unchanged.
 */
export function PdpGoldStage({ children }) {
  return <div className="pdpg-stage">{children}</div>
}

function formatRating(value) {
  return Math.min(4.9, Math.max(0, Number(value ?? 0))).toFixed(1)
}

/* 19000 → 19K, as the Figma rating unit shows the count */
function compactCount(n) {
  const v = Number(n ?? 0)
  if (v >= 100000) return `${Math.round(v / 100000)}L`
  if (v >= 1000) return `${Math.round(v / 1000)}K`
  return String(v)
}

/**
 * Rating line of the Gold page (3563:101457): the green rating chip and (count) sit on a pill
 * that warms into gold (rgba(255,209,130) 0 → 50%), ending in the dark "✦ Gold" chip; the
 * m-Trusted badge follows. Replaces the regular rating line on Gold pages only.
 */
export function PdpGoldQualityRow({ flavour }) {
  return (
    <div className="pdpg-quality">
      <span className="pdpg-quality-pill">
        <span className="pdpg-rating-chip">
          {formatRating(flavour?.rating)}
          <img src={ratingStarIcon} alt="" aria-hidden />
        </span>
        <span className="pdpg-rating-count">({compactCount(flavour?.ratingCountRaw ?? flavour?.ratingCount)})</span>
        <span className="pdpg-gold-chip" aria-label="Gold">
          <img src={goldChipWordmark} alt="" aria-hidden />
        </span>
      </span>
      <img className="pdpg-trusted" src={goldTrustedBadge} alt="m-Trusted" />
    </div>
  )
}

/** "Get (coin) N Coins on this product" + "1 SmartCoin = ₹1 Discount" (PDP Comms, 3563:101481) */
export function PdpGoldCoins({ price }) {
  const coins = goldCoinsFor(price)
  if (!coins) return null
  return (
    <div className="pdpg-coins" role="note">
      <span className="pdpg-coins-text">
        <span className="pdpg-coins-line">
          Get
          <img className="pdpg-coin" src={coinIcon} alt="" aria-hidden />
          <span className="pdpg-coins-count">{coins} Coins</span> on this product
        </span>
        <span className="pdpg-coins-sub">1 SmartCoin = ₹1 Discount</span>
      </span>
      <span className="pdpm-chevron pdpm-chevron--grey pdpg-coins-chevron" aria-hidden />
    </div>
  )
}

/**
 * The Gold app bar's logo ("✦ Gold | Premium Quality", 3563:102180), beside Back in a Gold
 * page's top bar (ProductDetails.jsx; styles in PdpPremium.css). iOS stacks it as the SwiftUI
 * kit does: "✦ Gold" with "Premium Quality" on one line under it, no divider (the break is
 * hidden there; the space after it keeps the two words apart).
 */
export function PdpGoldAppBarLogo() {
  return (
    <span className="pdpg-appbar-logo" aria-label="Gold, Premium Quality">
      <img src={goldAppBarLogo} alt="" aria-hidden />
      <span className="pdpg-appbar-divider" aria-hidden />
      <span className="pdpg-appbar-tagline" aria-hidden>
        Premium
        <br />{' '}
        Quality
      </span>
    </span>
  )
}
