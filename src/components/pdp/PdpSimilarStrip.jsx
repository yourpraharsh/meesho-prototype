import { Link } from 'react-router-dom'
import { getHeroImageForProduct } from '../../data/categoryProductImages'
import { getPdpFlavour } from '../../utils/pdpFlavour'
import { useFeedPickupPrice } from '../../utils/feedPrice'
import './PdpSimilarStrip.css'
import similarNextIcon from '../../assets/pdp-sot/top/similar-next.svg'

const IMAGE_FALLBACK = 'https://placehold.co/120x160/f2f2f6/8b8ba3?text=Meesho'
/* a thumb this much cheaper (and rated at least as well) gets "₹N less" */
const MIN_LESS = 20

const rating1 = (value) => Math.round(Math.min(4.9, Math.max(0, Number(value) || 0)) * 10) / 10

/**
 * "N Similar Products" thumbnail strip (Figma Duo PDP): the current product first and
 * selected, then same-category alternatives. Tapping a thumb opens that product.
 * `compare` ({ price, rating } of the current product; Pickup regulars only) adds a price
 * caption under every thumb, plus a green "₹N less" on cheaper ones rated as well or better.
 * Captions are the prices the feed cards show (feedPrice drop / switch ON: the pickup price, the
 * current product's too), and "₹N less" is the gap between the shown prices.
 */
export default function PdpSimilarStrip({ product, products, returnTo, onSeeAll, onNext, compare = null }) {
  const { showPickupPrice, pickupPrice } = useFeedPickupPrice()
  const shownPrice = (price) => Math.round(showPickupPrice ? pickupPrice(price) : price)
  const items = [product, ...products.filter((p) => p.product_id !== product.product_id)].slice(0, 8)
  const currentPrice = compare?.price == null ? null : shownPrice(compare.price)
  const captions =
    currentPrice == null
      ? null
      : items.map((p, i) => {
          if (i === 0) return { price: currentPrice, less: 0 }
          const todayPrice = Math.round(p.price_summary?.price ?? 0)
          const price = shownPrice(todayPrice)
          /* the rating that product's own page shows */
          const rating = getPdpFlavour(p, { displayPrice: todayPrice }).rating
          const diff = currentPrice - price
          const less = diff >= MIN_LESS && rating1(rating) >= rating1(compare.rating) ? diff : 0
          return { price, less }
        })

  if (items.length < 2) return null
  return (
    <section className={`pdp-similar${captions ? ' pdp-similar--priced' : ''}`} aria-label="Similar products">
      <div className="pdp-similar-head">
        <span className="pdp-similar-title">{items.length} Similar Products</span>
        {onSeeAll && (
          <button type="button" className="pdp-similar-all" onClick={onSeeAll}>
            View all
          </button>
        )}
      </div>
      <div className="pdp-similar-row">
        {items.map((p, i) => {
          const src = getHeroImageForProduct(p) || p.hero_image_url || IMAGE_FALLBACK
          const thumb = (
            <img
              src={src}
              alt={p.title}
              loading="lazy"
              onError={(e) => {
                e.target.onerror = null
                e.target.src = IMAGE_FALLBACK
              }}
            />
          )
          if (captions) {
            const { price, less } = captions[i]
            const body = (
              <>
                <span className={`pdp-similar-thumb${i === 0 ? ' pdp-similar-thumb--current' : ''}`}>{thumb}</span>
                <span className="pdp-similar-price">₹{price}</span>
                {less > 0 && <span className="pdp-similar-less">₹{less} less</span>}
              </>
            )
            return i === 0 ? (
              <span key={p.product_id} className="pdp-similar-item" aria-current="true">
                {body}
              </span>
            ) : (
              <Link
                key={p.product_id}
                to={`/product/${p.product_id}`}
                state={{ returnTo }}
                className="pdp-similar-item"
                title={p.title}
              >
                {body}
              </Link>
            )
          }
          return i === 0 ? (
            <span key={p.product_id} className="pdp-similar-thumb pdp-similar-thumb--current" aria-current="true">
              {thumb}
            </span>
          ) : (
            <Link
              key={p.product_id}
              to={`/product/${p.product_id}`}
              state={{ returnTo }}
              className="pdp-similar-thumb"
              title={p.title}
            >
              {thumb}
            </Link>
          )
        })}
      </div>
      {onNext && (
        <button type="button" className="pdps-similar-next" aria-label="See more similar products" onClick={onNext}>
          <img src={similarNextIcon} alt="" />
        </button>
      )}
    </section>
  )
}
