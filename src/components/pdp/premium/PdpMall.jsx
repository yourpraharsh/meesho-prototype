import { Link } from 'react-router-dom'
import { useDealTimer } from '../../../hooks/useDealTimer'
import { getMallBrand } from '../../../data/mallBrands'
import { withPickupPrice } from '../../../utils/feedPrice'
import { heroImageOf } from './premiumPdp'
import mallSealIcon from '../../../assets/pdp-premium/mall-seal.svg'
import exchangeOnlyIcon from '../../../assets/pdp-premium/exchange-only.svg'
import trustExchangeIcon from '../../../assets/pdp-premium/trust-only-exchange.svg'
import trustCodIcon from '../../../assets/pdp-premium/trust-cod.svg'
import trustLowestPriceIcon from '../../../assets/pdp-premium/trust-lowest-price.svg'
import dealTimerIcon from '../../../assets/pdp-premium/deal-timer.svg'
import bannerPlayIcon from '../../../assets/pdp-premium/banner-play.svg'
import ratingStarIcon from '../../../assets/pdp-sot/highlights/rating-star.svg'
import './PdpPremium.css'

/* Mall product page — Figma "Design SoT Apr 24" (fdR1rJfu0Yszfeb1Em0Hma) frame 167:172757.
   Only what the Mall page adds to the regular one lives here; the price block, size, sold by,
   reviews and People Also Viewed stay the regular modules. Skin-agnostic (Android and iOS). */

const IMAGE_FALLBACK = 'https://placehold.co/300x300/f2f2f6/8b8ba3?text=Mall'

function onImgError(e) {
  e.currentTarget.onerror = null
  e.currentTarget.src = IMAGE_FALLBACK
}

/** "Mall" seal badge (mall_badge): violet pill, white seal + label. `size` md = title row, sm = cards. */
export function PdpMallBadge({ size = 'md' }) {
  return (
    <span className={`pdpm-badge pdpm-badge--${size}`} aria-label="Mall">
      <img className="pdpm-badge-seal" src={mallSealIcon} alt="" aria-hidden />
      <span className="pdpm-badge-label">Mall</span>
    </span>
  )
}

/** The brand's logo: its name set as a wordmark in the brand colour (no logo artwork in the
 *  catalogue). `shape` box = the 64x28 tile in the brand strip, circle = the 36px Highlights mark. */
export function PdpMallBrandLogo({ brand, shape = 'box' }) {
  return (
    <span className={`pdpm-logo pdpm-logo--${shape}`} style={{ '--pdpm-brand': brand.color }} aria-hidden>
      <span className="pdpm-logo-word">{brand.name}</span>
    </span>
  )
}

/** "VISIT BRAND >" (Button · Link · medium with the right chevron) */
function VisitBrandLink({ to, returnTo }) {
  return (
    <Link className="pdpm-visit" to={to} state={{ returnTo }}>
      Visit Brand
      <span className="pdpm-chevron" aria-hidden />
    </Link>
  )
}

/**
 * Top of the Mall page (167:172758): the lavender band with the Mall bloom pattern and the
 * product photo as a white rounded card. (The Figma's brand strip — logo tile + VISIT BRAND —
 * above the photo is removed by request; the brand and VISIT BRAND stay in Product Highlights.)
 * `children` is the page's own hero block (photos, dots, More Like This), unchanged.
 */
export function PdpMallStage({ children }) {
  return <div className="pdpm-stage">{children}</div>
}

/** Title for the Mall page: the Mall badge inline, the brand in bold, then the product name
 *  ("[Mall] **Wow** onion shampoo…" — the name wraps under the badge, as in the Figma) */
export function PdpMallTitle({ brand, title }) {
  return (
    <>
      <PdpMallBadge size="md" />
      <strong className="pdpm-title-brand">{brand.name}</strong> {title}
    </>
  )
}

/**
 * Brand block at the top of Product Highlights (167:172976 + 167:172985): logo · "Brand" /
 * name · VISIT BRAND, then the brand's images, 3½ up front (one 212x120 tile, two stacked
 * 112x58, the last a video tile with the play button, and more to scroll to).
 */
export function PdpMallBrandShowcase({ brand, images, visitTo, returnTo }) {
  const [lead, top, video, ...rest] = images
  return (
    <div className="pdpm-brand-show">
      <div className="pdpm-brand-row">
        <div className="pdpm-brand-id">
          <PdpMallBrandLogo brand={brand} shape="circle" />
          <span className="pdpm-brand-text">
            <span className="pdpm-brand-kicker">Brand</span>
            <span className="pdpm-brand-name">{brand.name}</span>
          </span>
        </div>
        <VisitBrandLink to={visitTo} returnTo={returnTo} />
      </div>
      {lead && (
        <div className="pdpm-banners" role="region" aria-label={`${brand.name} images`}>
          <img className="pdpm-banner pdpm-banner--lead" src={lead} alt="" loading="lazy" onError={onImgError} />
          {(top || video) && (
            <div className="pdpm-banner-stack">
              {top && <img className="pdpm-banner pdpm-banner--small" src={top} alt="" loading="lazy" onError={onImgError} />}
              {video && (
                <span className="pdpm-banner pdpm-banner--small pdpm-banner--video">
                  <img src={video} alt="" loading="lazy" onError={onImgError} />
                  <span className="pdpm-banner-play" aria-hidden>
                    <img src={bannerPlayIcon} alt="" />
                  </span>
                </span>
              )}
            </div>
          )}
          {rest.map((src) => (
            <img key={src} className="pdpm-banner pdpm-banner--lead" src={src} alt="" loading="lazy" onError={onImgError} />
          ))}
        </div>
      )}
    </div>
  )
}

/** "No Return - Only Exchange" strip (167:173082): Yellow/T1, 40px, under Product Highlights */
export function PdpMallExchangeStrip() {
  return (
    <div className="pdpm-exchange" role="note">
      <img className="pdpm-exchange-icon" src={exchangeOnlyIcon} alt="" aria-hidden />
      <span className="pdpm-exchange-label">No Return - Only Exchange</span>
      <span className="pdpm-chevron pdpm-chevron--grey" aria-hidden />
    </div>
  )
}

/** Mall promises (167:173193): Only Exchange · Cash on Delivery · Lowest Price on Blue/T2 */
export function PdpMallTrustRow() {
  const items = [
    { icon: trustExchangeIcon, label: 'Only Exchange', link: true },
    { icon: trustCodIcon, label: 'Cash on Delivery' },
    { icon: trustLowestPriceIcon, label: 'Lowest Price' },
  ]
  return (
    <section className="pdpm-trust" aria-label="Mall promises">
      {items.map((item) => (
        <div key={item.label} className="pdpm-trust-item">
          <img className="pdpm-trust-icon" src={item.icon} alt="" aria-hidden />
          <span className={`pdpm-trust-label${item.link ? ' pdpm-trust-label--link' : ''}`}>{item.label}</span>
        </div>
      ))}
    </section>
  )
}

/** One 150px Mall product card (167:173254): photo, Mall + deal timer badges on its foot,
 *  "**Brand** name", price · MRP · % off, rating chip + (count). Opens that product's Mall page. */
function PdpMallCard({ product, index, returnTo, pickupPrice }) {
  const timer = useDealTimer(product.product_id, index, true)
  const brand = getMallBrand(product)
  const ps = (pickupPrice ? withPickupPrice(product) : product).price_summary ?? {}
  const showMrp = ps.mrp != null && ps.mrp > (ps.price ?? 0)
  const off = ps.discount_percent ?? (showMrp ? Math.round((1 - ps.price / ps.mrp) * 100) : null)
  const rating = Math.min(4.9, Number(product.rating?.value ?? 0)).toFixed(1)
  return (
    <Link
      className="pdpm-card"
      to={`/product/${product.product_id}`}
      state={{ returnTo, premiumKind: 'mall' }}
      aria-label={`${brand.name} ${product.title}`}
    >
      <span className="pdpm-card-media">
        <img src={heroImageOf(product) || IMAGE_FALLBACK} alt="" loading="lazy" onError={onImgError} />
      </span>
      <span className="pdpm-card-badges">
        <PdpMallBadge size="sm" />
        {timer && (
          <span className="pdpm-card-timer">
            <img src={dealTimerIcon} alt="" aria-hidden />
            {timer}
          </span>
        )}
      </span>
      <span className="pdpm-card-info">
        <span className="pdpm-card-name">
          <strong>{brand.name}</strong> {product.title}
        </span>
        <span className="pdpm-card-price">
          <span className="pdpm-card-final">₹{ps.price}</span>
          {showMrp && <span className="pdpm-card-mrp">₹{ps.mrp}</span>}
          {showMrp && off > 0 && <span className="pdpm-card-off">{off}% off</span>}
        </span>
        {/* the rating chip and count of the page's own product cards (You Might Also Like) */}
        <span className="pdpm-card-rating">
          <span className="pdps-yml-chip">
            {rating}
            <img src={ratingStarIcon} alt="" aria-hidden />
          </span>
          {product.rating?.count != null && (
            <span className="pdps-yml-count">({Number(product.rating.count).toLocaleString('en-IN')})</span>
          )}
        </span>
      </span>
    </Link>
  )
}

/** Mall rail (PDP_widget v1.0, 167:173248): violet band with the Mall bloom pattern, the Mall
 *  intro on its left and Mall product cards scrolling in from the right. */
export function PdpMallWidget({ products, returnTo, pickupPrice }) {
  if (!products?.length) return null
  return (
    <section className="pdpm-widget" aria-label="More on Mall">
      <div className="pdpm-widget-row">
        <div className="pdpm-widget-intro">
          <PdpMallBadge size="lg" />
          <p className="pdpm-widget-title">Top brands on Mall</p>
          <p className="pdpm-widget-sub">100% original products</p>
        </div>
        {products.map((p, i) => (
          <PdpMallCard key={p.product_id} product={p} index={i} returnTo={returnTo} pickupPrice={pickupPrice} />
        ))}
      </div>
    </section>
  )
}

/** "<Brand> Products" + VISIT BRAND (Branded, 167:173249): the brand's other products as Mall cards */
export function PdpMallBrandProducts({ brand, products, visitTo, returnTo, pickupPrice }) {
  if (!products?.length) return null
  return (
    <section className="pdpm-branded" aria-label={`${brand.name} Products`}>
      <div className="pdpm-branded-head">
        <h3 className="pdpm-branded-title">{brand.name} Products</h3>
        <VisitBrandLink to={visitTo} returnTo={returnTo} />
      </div>
      <div className="pdpm-branded-row">
        {products.map((p, i) => (
          <PdpMallCard key={p.product_id} product={p} index={i + 20} returnTo={returnTo} pickupPrice={pickupPrice} />
        ))}
      </div>
    </section>
  )
}
