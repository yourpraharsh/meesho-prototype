import { useEffect, useMemo, useRef, useState } from 'react'
import { publicUrl } from '../../utils/publicUrl'
import { pickupCopy } from '../../utils/pickupComms'
import { useRailActions } from '../../context/RailContext'
import { getHeroImageForProduct } from '../../data/categoryProductImages'
import { ReviewDiscountMarker } from '../plp/PlpPriceMarkers'
import { buildOrderDiscountLines, getPlpIndexForProduct } from '../../utils/orderDiscountLines'
import { reachDays, weekdayIn } from '../order/odp/orderHelpers'
import CartStepPill from '../cart/CartStepPill'
import { getStoreFaqVariantForProduct } from '../../utils/pickupVariants'
import { getSoldByInfo } from '../../utils/pdpSections'
import {
  ChevronRightIcon,
  DeliveryTypeSection,
  DeliveryTypeSheets,
  useDeliveryTypeChoice,
} from './DeliveryTypeSection'
import ratingStarIcon from '../../assets/pdp-sot/info/rating-star.svg'
import savingsConfettiIcon from '../../assets/cart-sot/savings-confetti.svg'
import './ReviewShell.css'
import './DeliveryTypeReview.css'

const IMAGE_FALLBACK = 'https://placehold.co/400x400/e2e8f0/64748b?text=Product'

/** Same rating the PDP and cards show: product rating, capped at 4.9, one decimal. */
const getLineRating = (product) => {
  const value = Math.min(4.9, Number(product?.rating?.value ?? 0))
  return value > 0 ? value.toFixed(1) : null
}

const BackIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" width="24" height="24" aria-hidden>
    <path
      className="glass-chevron"
      d="M15 18L9 12L15 6"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  <path className="glass-arrow" d="M10 17L5 12L9.99996 7M5 12H19" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
  </svg>
)

/* the footer CTA's store glyph (the pickup strip's store icon, soldby-store.svg), in the
   button's text colour: it stands for "Pickup at" so the store name gets the room */
const CtaStoreIcon = () => (
  <svg className="dtr-footer-continue-store-icon" viewBox="0 0 16.1 14.1" width="12" height="11" fill="currentColor" aria-hidden>
    <path d="M16.035 4.429L15.035 0.429C14.98 0.206 14.779 0.05 14.55 0.05H1.55C1.321 0.05 1.12 0.206 1.065 0.429L0.065 4.429C0.055 4.468 0.05 4.509 0.05 4.55C0.05 5.388 0.447 6.127 1.05 6.581V13.55C1.05 13.826 1.274 14.05 1.55 14.05H6.55C6.826 14.05 7.05 13.826 7.05 13.55V10.05H9.05V13.55C9.05 13.826 9.274 14.05 9.55 14.05H14.55C14.826 14.05 15.05 13.826 15.05 13.55V6.581C15.653 6.127 16.05 5.388 16.05 4.55C16.05 4.509 16.045 4.468 16.035 4.429ZM14.05 13.05H10.05V9.55C10.05 9.274 9.826 9.05 9.55 9.05H6.55C6.274 9.05 6.05 9.274 6.05 9.55V13.05H2.05V7.01C2.173 7.031 2.297 7.05 2.425 7.05C3.187 7.05 3.865 6.671 4.3 6.083C4.735 6.671 5.413 7.05 6.175 7.05C6.937 7.05 7.615 6.671 8.05 6.083C8.485 6.671 9.163 7.05 9.925 7.05C10.687 7.05 11.365 6.671 11.8 6.083C12.235 6.671 12.913 7.05 13.675 7.05C13.803 7.05 13.927 7.031 14.05 7.01V13.05ZM13.675 6.05C12.917 6.05 12.3 5.377 12.3 4.55C12.3 4.274 12.076 4.05 11.8 4.05C11.524 4.05 11.3 4.274 11.3 4.55C11.3 5.377 10.683 6.05 9.925 6.05C9.167 6.05 8.55 5.377 8.55 4.55C8.55 4.274 8.326 4.05 8.05 4.05C7.774 4.05 7.55 4.274 7.55 4.55C7.55 5.377 6.933 6.05 6.175 6.05C5.417 6.05 4.8 5.377 4.8 4.55C4.8 4.274 4.576 4.05 4.3 4.05C4.024 4.05 3.8 4.274 3.8 4.55C3.8 5.377 3.183 6.05 2.425 6.05C1.685 6.05 1.079 5.408 1.051 4.608L1.941 1.05H14.16L15.05 4.608C15.021 5.408 14.415 6.05 13.675 6.05Z" />
  </svg>
)

const ChevronDownIcon = ({ expanded }) => (
  <svg
    viewBox="0 0 8 16"
    fill="none"
    width="8"
    height="16"
    aria-hidden
    className={expanded ? 'review-shell-chevron review-shell-chevron--open' : 'review-shell-chevron'}
  >
    <path d="M2 2L6 8L2 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)


/** Compact cart item row (cart 1:1097): image | title, price, rating · Size / Qty, ETA.
 *  `pickupReach` (a Pickup regular on pickup): the product's reach day, never a date. */
function CartItemRow({ line, deliveryEta, pickupReach = false }) {
  const { product } = line
  const rating = getLineRating(product)
  return (
    <div className="review-shell-section dtr-citem">
      <img className="dtr-citem-img" src={line.image || IMAGE_FALLBACK} alt="" />
      <div className="dtr-citem-body">
        <div className="dtr-citem-stack">
          <div className="dtr-citem-info">
            <span className="dtr-citem-title">{product?.title}</span>
            <span className="dtr-citem-price">₹{line.order.orderTotal}</span>
            <span className="dtr-citem-meta">
              {rating && (
                <>
                  <span className="dtr-citem-rating">
                    {rating}
                    <img src={ratingStarIcon} alt="" width={8} height={7.64} aria-hidden />
                  </span>
                  <span className="dtr-citem-dot" aria-hidden />
                </>
              )}
              {line.sizeLabel && (
                <span className="dtr-citem-attr">
                  Size:<strong>{line.sizeLabel}</strong>
                </span>
              )}
              <span className="dtr-citem-attr">
                Qty:<strong>{line.qty}</strong>
              </span>
            </span>
          </div>
          {pickupReach ? (
            <p className="dtr-citem-eta">
              <span className="dtr-citem-truck" aria-hidden />
              <span className="dtr-citem-eta-text">
                Reaches the store by <strong>{weekdayIn(reachDays(product))}</strong>
              </span>
            </p>
          ) : (
            deliveryEta && (
              <p className="dtr-citem-eta">
                <span className="dtr-citem-truck" aria-hidden />
                <span className="dtr-citem-eta-text">
                  Free Delivery by <strong>{deliveryEta}</strong>
                </span>
              </p>
            )
          )}
        </div>
      </div>
    </div>
  )
}

/**
 * Self-pickup v2 review page — Figma 779:50287 ("REVIEW YOUR ORDER").
 * Header → offer band → item card → Select Delivery Type → Price Details → sticky footer.
 *
 * Cart mode (`items` = computeCartOrder(...).lines, `order` = that cart total): step 2/3 header
 * with the cart stepper, Select Delivery Type at the top, then one compact row per line, a static "Price Details (N Products)" block
 * with one Total Discount row and the savings banner.
 * Without `items` (Buy Now) everything renders and behaves as before. Continue calls
 * onContinue({ storeId }) in both modes.
 * The Select Delivery Type section itself is DeliveryTypeSection (shared with the cart);
 * `onStoreChange` reports a store change, `autoOpenEdu` false skips a variant's education
 * sheet on landing. `lastChoice` (retained only, { deliveryTypeId, storeId }): the section's
 * last-choice treatment, and the CTA names the store while pickup is chosen.
 * `selection` (retained only, utils/pickupSelection): 'top' lists pickup first; 'hide' puts a
 * "Delivery to" block at the top of the body (Buy Now too) that Change opens into both options;
 * `choiceOpenAtStart` lands with them open.
 */
export default function DeliveryTypeReview({
  product,
  order,
  sizeLabel,
  returnTypeLabel,
  deliveryEta,
  address,
  deliveryTypeId,
  onSelectDeliveryType,
  onBack,
  onChangeAddress,
  onContinue,
  pickupVariant = null,
  pickupOff = false,
  items = null,
  initialStoreId = null,
  onStoreChange = null,
  autoOpenEdu = true,
  lastChoice = null,
  selection = null,
  choiceOpenAtStart = false,
  storeSheetAtStart = false,
  /* the cart's step pill; the retained two-step cart's Change keeps its 2-step count */
  step = 2,
  stepTotal = 3,
}) {
  useRailActions([{ id: 'back', icon: 'back', label: 'Back', onClick: onBack }])
  const isCart = items != null
  const [priceExpanded, setPriceExpanded] = useState(false)
  const priceRef = useRef(null)
  /* Home vs pickup, the store (the one chosen before when coming back from payment / the
     cart), pickup pricing, the pickup-variant lab and the sheets */
  const choice = useDeliveryTypeChoice({
    order,
    address,
    deliveryTypeId,
    onSelectDeliveryType,
    pickupVariant,
    initialStoreId,
    onStoreChange,
    autoOpenEdu,
    /* the store FAQ's "when will the parcel come" answer — Buy Now only: cart items can reach
       the store on different days, so the cart's sheet names no date */
    deliveryEta,
    faqShowsArrival: !isCart,
    /* store FAQ A/B by feed card: plain · story video on top · accordion · video + accordion · still image */
    faqVariant: getStoreFaqVariantForProduct(
      product?.product_id ?? product?.productId ?? product?.id ?? items?.[0]?.productId,
    ),
    lastChoice,
    selection,
    choiceOpenAtStart,
    storeSheetAtStart,
  })
  const { activeStore, isPickup, pickupSavings, effectiveOrder, treatment, variantProps } = choice
  /* the CTA is a plain "Continue" (PM, 3 Dec: no store line under it) */
  const ctaStore = null
  /* Pickup regulars landing on pickup: the top green band rotates between "Store discount of ₹10
     already applied" and the usual "₹X OFF on this order" — 3 rounds (store, total ×3), each
     line held 2.2s, every change a 0.76s upward crossfade — and rests on the total (Buy Now).
     The cart review has no total band, so there the store line simply stays. Picking Home
     ends it on the total. */
  const storeNote = Boolean(lastChoice) && isPickup && pickupSavings > 0
  const BAND_LAST_STEP = 5 /* steps 0…5: store, total, store, total, store, total */
  const [band, setBand] = useState(() => ({
    step: Boolean(lastChoice) && isPickup ? 0 : BAND_LAST_STEP,
    swapping: false,
  }))
  useEffect(() => {
    if (isCart || (band.step >= BAND_LAST_STEP && !band.swapping)) return undefined
    const timer = setTimeout(
      () => setBand((b) => (b.swapping ? { ...b, swapping: false } : { step: b.step + 1, swapping: true })),
      band.swapping ? 760 : 2200,
    )
    return () => clearTimeout(timer)
  }, [band, isCart])
  useEffect(() => {
    if (!isPickup && band.step < BAND_LAST_STEP) setBand({ step: BAND_LAST_STEP, swapping: false })
  }, [isPickup, band.step])
  const bandLine = (step) => (storeNote && step % 2 === 0 ? 'store' : 'total')
  const bandNow = bandLine(band.step)
  const bandBefore = band.swapping ? bandLine(band.step - 1) : null
  /* the Meesho Store "m" tile (the m-Store badge without its "Store" word), then "₹10 OFF" big and
     bold, then "Meesho Store Pickup discount already applied" (utils/pickupComms) */
  const reviewCopy = pickupCopy('review', pickupSavings)
  const storeLine = (
    <>
      <span className="dtr-offer-store-icon" style={{ '--store-icon': `url("${publicUrl('/badges/m-store-icon.svg')}")` }} aria-hidden="true" />
      <span className="dtr-offer-highlight">{reviewCopy.strong}</span>
      <span className="dtr-offer-rest">{reviewCopy.rest}</span>
    </>
  )

  const heroSrc = isCart
    ? null
    : getHeroImageForProduct(product) || product?.hero_image_url || IMAGE_FALLBACK
  const plpIndex = useMemo(() => (product ? getPlpIndexForProduct(product) : 0), [product])
  const discountLines = useMemo(
    () => (product && order ? buildOrderDiscountLines(product, order) : []),
    [product, order],
  )
  const productId = product?.product_id ?? product?.productId ?? product?.id

  const handleViewPriceDetails = () => {
    setPriceExpanded(true)
    priceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  return (
    <div className={`review-shell dtr${isCart ? ' dtr--cart' : ''}`}>
      <header className="review-shell-header">
        <div className="review-shell-header-main">
          <button type="button" className="review-shell-back" onClick={onBack} aria-label="Back">
            <BackIcon />
          </button>
          <h1 className="review-shell-title">Review Your Order</h1>
          {/* cart: a STEP 2/3 pill at the right of the nav (no stepper, not in the app);
              Buy Now shows no step progress on any skin */}
          {isCart ? <CartStepPill current={step} total={stepTotal} /> : <span className="glass-nav-spacer" aria-hidden />}
        </div>
        {!isCart && <span className="review-shell-step-spacer" aria-hidden />}
      </header>

      {/* the "₹X OFF on this order" band: Buy Now only (the app's cart review has none).
          Pickup regulars see the store-discount line in it first, then the total slides in */}
      {!isCart && effectiveOrder.totalDiscount > 0 && (
        <div className="dtr-offer" role="status">
          <div className="dtr-offer-stack">
            {[bandBefore, bandNow].map((line, i) => {
              if (!line) return null
              const leaving = i === 0
              return (
                <p
                  key={`${band.step - (leaving ? 1 : 0)}-${line}`}
                  className={`dtr-offer-text dtr-offer-layer${
                    band.swapping ? (leaving ? ' dtr-offer-layer--out' : ' dtr-offer-layer--in') : ''
                  }`}
                  aria-hidden={leaving || undefined}
                >
                  {line === 'store' ? (
                    storeLine
                  ) : (
                    <>
                      <span className="dtr-offer-highlight">₹{effectiveOrder.totalDiscount} OFF</span>
                      <span className="dtr-offer-rest">on this order</span>
                    </>
                  )}
                </p>
              )
            })}
          </div>
          {treatment?.OfferBandExtra && <treatment.OfferBandExtra {...variantProps} />}
        </div>
      )}
      {isCart && storeNote && (
        <div className="dtr-offer" role="status">
          <p className="dtr-offer-text">{storeLine}</p>
        </div>
      )}

      <div className="review-shell-body dtr-body">
        {/* Cart: Select Delivery Type comes first — home vs store pickup for the whole cart;
            no "Order will reach by" line (each row already shows its delivery date) */}
        {isCart &&
          (pickupOff ? (
            <CartAddressSection address={address} onChangeAddress={onChangeAddress} />
          ) : (
            <DeliveryTypeSection choice={choice} onChangeAddress={onChangeAddress} />
          ))}
        {/* 'hide': Buy Now's delivery choice is the "Delivery to" area, at the top */}
        {!isCart && selection === 'hide' && (
          <DeliveryTypeSection choice={choice} deliveryEta={deliveryEta} onChangeAddress={onChangeAddress} />
        )}

        {/* Item card(s) */}
        {isCart ? (
          items.map((line) => (
            <CartItemRow key={line.key} line={line} deliveryEta={deliveryEta} pickupReach={Boolean(lastChoice) && isPickup} />
          ))
        ) : (
        /* the non-pickup Review (pickupOff, 22 Dec — "all the changes in review page do only for
           non self pickup review page"): a bigger photo, the price · MRP · green discount % on one
           line, and a "Sold by" strip attached under the card */
        <div className={`dtr-item-group${pickupOff ? ' dtr-item-group--seller' : ''}`}>
        <button type="button" className={`review-shell-section dtr-item${pickupOff ? ' dtr-item--large' : ''}`} onClick={onBack}>
          <img className="dtr-item-img" src={heroSrc} alt="" />
          <span className="dtr-item-body">
            <span className="dtr-item-title">{product?.title}</span>
            {pickupOff && order?.mrp > 0 && (
              <span className="dtr-item-price">
                <span className="dtr-item-price-now">₹{order.orderTotal}</span>
                {order.mrp > order.orderTotal && <span className="dtr-item-price-mrp">₹{order.mrp}</span>}
                {order.mrp > order.orderTotal && (
                  <span className="dtr-item-price-off">{Math.round(((order.mrp - order.orderTotal) / order.mrp) * 100)}% off</span>
                )}
              </span>
            )}
            {returnTypeLabel && <span className="dtr-item-line">{returnTypeLabel}</span>}
            <span className="dtr-item-line">
              {sizeLabel && (
                <>
                  Size: {sizeLabel}
                  <span className="review-shell-meta-dot" aria-hidden />
                </>
              )}
              Qty: 1
            </span>
          </span>
          <span className="dtr-item-chevron" aria-hidden>
            <ChevronRightIcon />
          </span>
        </button>
        {pickupOff && (
          <div className="review-shell-section dtr-item-seller">
            <span className="dtr-item-seller-label">Sold by:</span>
            <span className="dtr-item-seller-name">{getSoldByInfo(product).name}</span>
          </div>
        )}
        </div>
        )}

        {/* Buy Now: Select Delivery Type under the item */}
        {!isCart && selection !== 'hide' &&
          (pickupOff ? (
            <DeliveryAddressSection deliveryEta={deliveryEta} address={address} onChangeAddress={onChangeAddress} />
          ) : (
            <DeliveryTypeSection choice={choice} deliveryEta={deliveryEta} onChangeAddress={onChangeAddress} />
          ))}

        {/* Price details — cart: always-open block (cart 1:1149), one Total Discount row */}
        {isCart ? (
          <section ref={priceRef} className="review-shell-section dtr-cprice" aria-label="Price details">
            <h2 className="dtr-cprice-heading">
              Price Details ({order.qtyTotal ?? items.length} {(order.qtyTotal ?? items.length) === 1 ? 'Product' : 'Products'})
            </h2>
            <div className="dtr-cprice-row">
              <span>Total Price</span>
              <span className="dtr-cprice-value">+ ₹{order.mrp}</span>
            </div>
            {order.totalDiscount > 0 && (
              <div className="dtr-cprice-row dtr-cprice-row--discount">
                <span className="dtr-cprice-link">Total Discount</span>
                <span className="dtr-cprice-value">- ₹{order.totalDiscount}</span>
              </div>
            )}
            {isPickup && pickupSavings > 0 && (
              <div className="dtr-cprice-row dtr-cprice-row--discount">
                <span>Pickup store discount</span>
                <span className="dtr-cprice-value">- ₹{pickupSavings}</span>
              </div>
            )}
            <div className="dtr-cprice-divider" aria-hidden />
            <div className="dtr-cprice-row dtr-cprice-row--total">
              <span>Order Total</span>
              <span className="dtr-cprice-value">₹{effectiveOrder.orderTotal}</span>
            </div>
            {effectiveOrder.totalDiscount > 0 && (
              <p className="dtr-cprice-banner">
                <img src={savingsConfettiIcon} alt="" width={16} height={16} aria-hidden />
                Yay! Your total discount is ₹{effectiveOrder.totalDiscount}
              </p>
            )}
          </section>
        ) : (
        <section
          ref={priceRef}
          className="review-shell-section review-shell-price-details"
          aria-label="Price details"
        >
          <button
            type="button"
            className="review-shell-price-summary"
            aria-expanded={priceExpanded}
            onClick={() => setPriceExpanded((open) => !open)}
          >
            <span>Price Details</span>
            <span className="review-shell-price-summary-right">
              ₹{effectiveOrder.orderTotal}
              <ChevronDownIcon expanded={priceExpanded} />
            </span>
          </button>

          {priceExpanded && (
            <div className="review-shell-price-breakdown">
              <div className="review-shell-price-row">
                <span>Total Price</span>
                <span>+ ₹{order.mrp}</span>
              </div>
              {discountLines.map((line) => (
                <div
                  key={line.id}
                  className="review-shell-price-row review-shell-price-row--discount review-shell-price-row--marker"
                >
                  <span className="review-shell-price-marker">
                    <ReviewDiscountMarker line={line} productId={productId} globalIndex={plpIndex} />
                  </span>
                  <span>−₹{line.amount}</span>
                </div>
              ))}
              {isPickup && pickupSavings > 0 && (
                <div className="review-shell-price-row review-shell-price-row--discount">
                  <span>Pickup store discount</span>
                  <span>−₹{pickupSavings}</span>
                </div>
              )}
              <div className="review-shell-price-row review-shell-price-row--total">
                <span>Order Total</span>
                <span>₹{effectiveOrder.orderTotal}</span>
              </div>
            </div>
          )}
        </section>
        )}
      </div>

      {/* Sticky footer */}
      <footer className="dtr-footer">
        <div className="dtr-footer-left">
          <span className="dtr-footer-price-row">
            <span className="dtr-footer-price">₹{effectiveOrder.orderTotal}</span>
            {effectiveOrder.totalDiscount > 0 && (
              <span className="dtr-footer-off-chip">₹{effectiveOrder.totalDiscount} OFF</span>
            )}
          </span>
          <button type="button" className="dtr-footer-view-details" onClick={handleViewPriceDetails}>
            View Price Details
          </button>
        </div>
        <button
          type="button"
          className={`dtr-footer-continue${ctaStore ? ' dtr-footer-continue--store' : ''}`}
          aria-label={ctaStore ? `Continue · Pickup at ${ctaStore}` : undefined}
          onClick={() => onContinue?.({ storeId: activeStore?.id ?? null })}
        >
          {ctaStore ? (
            <>
              <span className="dtr-footer-continue-main">Continue</span>
              {/* the store icon in place of "Pickup at"; a long name wraps to a 2nd line */}
              <span className="dtr-footer-continue-sub">
                <CtaStoreIcon />
                {ctaStore}
              </span>
            </>
          ) : (
            'Continue'
          )}
        </button>
      </footer>

      <DeliveryTypeSheets choice={choice} />
    </div>
  )
}

/* No pickup store for this pincode (?pickup=off): today's app — when it arrives and where, with
   Change for the address (Design SoT "Review" 4557:135346), in place of Select Delivery Type */
function DeliveryAddressSection({ deliveryEta, address, onChangeAddress }) {
  return (
    <section className="review-shell-section dtr-ship" aria-label="Delivery address">
      {deliveryEta && (
        <h2 className="dtr-ship-heading">
          <span>Delivery by {deliveryEta}</span>
        </h2>
      )}
      <div className="dtr-ship-row">
        <div className="dtr-ship-body">
          {(address?.name || address?.phone) && (
            <p className="dtr-ship-name">
              {address?.name}
              {address?.name && address?.phone && <span className="review-shell-meta-dot" aria-hidden />}
              {address?.phone && <span className="dtr-ship-phone">{address.phone}</span>}
            </p>
          )}
          <p className="dtr-ship-line">
            {address?.line}
            {address?.pin ? ` - ${address.pin}` : ''}
          </p>
        </div>
        <button type="button" className="dtr-ship-change" onClick={() => onChangeAddress?.()}>
          Change
        </button>
      </div>
    </section>
  )
}

/* The cart without a pickup store (?pickup=off): the delivery address on top, Change beside its
   title (Cart Usability "Review" 1043:41738) — each item row already shows its delivery date */
function CartAddressSection({ address, onChangeAddress }) {
  return (
    <section className="review-shell-section dtr-ship dtr-ship--cart" aria-label="Delivery address">
      <div className="dtr-ship-row dtr-ship-row--title">
        <h2 className="dtr-ship-heading dtr-ship-heading--pin">Delivery Address</h2>
        <button type="button" className="dtr-ship-change" onClick={() => onChangeAddress?.()}>
          Change
        </button>
      </div>
      <div className="dtr-ship-body">
        {(address?.name || address?.phone) && (
          <p className="dtr-ship-name">
            {address?.name}
            {address?.name && address?.phone && <span className="review-shell-meta-dot" aria-hidden />}
            {address?.phone && <span className="dtr-ship-phone">{address.phone}</span>}
          </p>
        )}
        <p className="dtr-ship-line">
          {address?.line}
          {address?.pin ? ` - ${address.pin}` : ''}
        </p>
      </div>
    </section>
  )
}
