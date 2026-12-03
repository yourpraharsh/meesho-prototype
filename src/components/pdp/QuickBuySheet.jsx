import { useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { buildCheckoutState, formatDeliveryDate, isBuyNowSizeSelectionValid } from '../../utils/checkoutConfig'
import { computeOrder } from '../../utils/computeOrder'
import { applyDeliveryType, DELIVERY_TYPE } from '../../utils/deliveryTypes'
import { computePaymentOptions, getPayableForSelection } from '../../utils/paymentMethods'
import { goToOrderSuccess } from '../../utils/orderSuccess'
import { recordPlacedOrder } from '../../utils/orders'
import { fromToday, reachDays, weekdayIn } from '../order/odp/orderHelpers'
import { getUserPaymentCohort } from '../../utils/userPaymentProfile'
import { REVIEW_VARIANT } from '../../constants/reviewVariants'
import { getHeroImageForProduct } from '../../data/categoryProductImages'
import { isGalleryLookLayer } from '../../utils/vskuGalleryLooks'
import {
  getHoldArm,
  getRetainedProfile,
  getWaitingParcel,
  holdForNewOrder,
  rememberCheckout,
} from '../../utils/retained'
import { getPickupSelectionVariant, pickupFirst } from '../../utils/pickupSelection'
import { GPayIcon, PaytmMark, PhonePeMark } from '../review/upiBrandMarks'
import radioOnIcon from '../../assets/review-sot/check-on.svg'
import radioOffIcon from '../../assets/review-sot/radio-off.svg'
import '../VskuPills.css'
import '../BuyNowSheet.css'
import '../../styles/pdp-sot/buy-now-sheet.css'
import './PdpRetained.css'
import './QuickBuySheet.css'

const RETURN_TYPE_ID = 'all_easy'
/* the payment step after the default review prices for the prepaid cohort (PaymentOrder V1) */
const PAYMENT_COHORT = 'prepaid'
const IMAGE_FALLBACK = 'https://placehold.co/120x160/f2f2f6/8b8ba3?text=Meesho'

const CloseIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" width="24" height="24" aria-hidden>
    <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

function UpiAppMark({ brand }) {
  if (brand === 'phonepe') return <PhonePeMark size={24} />
  if (brand === 'gpay') return <GPayIcon size={24} />
  if (brand === 'paytm') return <PaytmMark size={24} radius={12} />
  return <span className="qb-pay-mark-fallback" aria-hidden>₹</span>
}

/**
 * Prices exactly as the Buy Now payment step does (PaymentOrder): home totals from
 * computeOrder, the pickup discount on top, and COD kept on home delivery.
 */
function quoteOrder(product, selectedOptions, deliveryTypeId) {
  const baseOrder = computeOrder(product, selectedOptions, RETURN_TYPE_ID)
  const order = applyDeliveryType(baseOrder, deliveryTypeId)
  const isPickup = deliveryTypeId === DELIVERY_TYPE.PICKUP
  const options = computePaymentOptions(order, PAYMENT_COHORT)
  if (!isPickup) return { baseOrder, order, isPickup, paymentOptions: options }
  const homeCod = computePaymentOptions(baseOrder, PAYMENT_COHORT).cod
  return {
    baseOrder,
    order,
    isPickup,
    paymentOptions: {
      ...options,
      cod: { ...homeCod, note: { tone: 'warn', text: 'Only Delivery to Home' } },
      pay_online: {
        ...options.pay_online,
        compareAt: homeCod.payable,
        savingsVsCod: Math.max(0, homeCod.payable - options.pay_online.payable),
      },
    },
  }
}

/**
 * Quick Buy ("Your order") for Pickup regulars: Buy Now opens this instead of the review.
 * Size inline, the last delivery choice and UPI app pre-picked, open price lines, one Pay.
 * Pay records the order as PaymentOrder does and opens /order/success; the Change links open
 * the normal review / payment pages pre-filled. Closing places nothing.
 */
export default function QuickBuySheet({
  product,
  functionalLayer,
  selectedOptions,
  onSelectOption,
  oosOptionIds,
  usualSize = null,
  image,
  onClose,
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const profile = useMemo(() => getRetainedProfile(), [])
  const store = profile.lastStore
  const upi = profile.lastUpi
  /* "optimise selection" lab (?sel=): 'top' / 'hide' pre-pick pickup even after a home order;
     'hide' shows only the pickup row until its Change reveals home */
  const [selection] = useState(getPickupSelectionVariant)
  const [deliveryTypeId, setDeliveryTypeId] = useState(() =>
    !store || (profile.lastDeliveryTypeId === DELIVERY_TYPE.HOME && !pickupFirst(selection))
      ? DELIVERY_TYPE.HOME
      : DELIVERY_TYPE.PICKUP,
  )
  const [homeRevealed, setHomeRevealed] = useState(selection !== 'hide')
  const [sizeNudge, setSizeNudge] = useState(false)
  const placingRef = useRef(false)
  const [placing, setPlacing] = useState(false)

  /* this product's delivery promise, as the order page's trip strip: "Reaches the store by Sun"
     (a weekday, never a date, before it has arrived); the order keeps the full date */
  const reachIn = reachDays(product)
  const deliveryEta = formatDeliveryDate(fromToday(reachIn))
  const sizeOptionId = functionalLayer ? selectedOptions[functionalLayer.axis_id] : null
  const sizeValid = isBuyNowSizeSelectionValid(functionalLayer, selectedOptions, oosOptionIds)

  const quote = useMemo(
    () => quoteOrder(product, selectedOptions, deliveryTypeId),
    [product, selectedOptions, deliveryTypeId],
  )
  const { baseOrder, order, isPickup, paymentOptions } = quote
  /* never hidden while it is the choice */
  const showHome = homeRevealed || !isPickup || !store
  const payable = getPayableForSelection(paymentOptions, upi.id)

  /* sizes priced differently: each shows its own price under it (as the size sheet) */
  const sizePrices = useMemo(() => {
    if (!functionalLayer?.options?.length) return null
    const prices = new Map(
      functionalLayer.options.map((opt) => [
        opt.option_id,
        computeOrder(product, { ...selectedOptions, [functionalLayer.axis_id]: opt.option_id }, RETURN_TYPE_ID)
          .orderTotal,
      ]),
    )
    const sold = [...prices].filter(([optId]) => !oosOptionIds?.has(optId)).map(([, price]) => price)
    return new Set(sold).size > 1 ? prices : null
  }, [functionalLayer, product, selectedOptions, oosOptionIds])

  const colourLabel = useMemo(() => {
    const layer = product?.vsku?.layers?.find(
      (l) => l.layer_type === 'VISUAL' && !isGalleryLookLayer(l) && (l.options?.length ?? 0) > 1,
    )
    return layer?.options?.find((o) => o.option_id === selectedOptions[layer.axis_id])?.label ?? null
  }, [product, selectedOptions])
  const sizeLabel = functionalLayer?.options?.find((o) => o.option_id === sizeOptionId)?.label ?? null
  const sizeText = sizeLabel && (/size/i.test(functionalLayer?.axis_label ?? '') ? `Size ${sizeLabel}` : sizeLabel)
  const itemMeta = [colourLabel, sizeText]
    .filter(Boolean)
    .join(' · ')

  const checkoutState = () =>
    buildCheckoutState(product, product?.vsku?.layers, selectedOptions, RETURN_TYPE_ID, functionalLayer)

  /* a Change link needs a size first: the review / payment pages send an unsized order back */
  const requireSize = () => {
    if (sizeValid) return true
    setSizeNudge(true)
    return false
  }

  const handleChangeStore = () => {
    if (!requireSize()) return
    navigate(
      { pathname: `/product/${product.product_id}/review`, search: location.search },
      {
        state: {
          returnTo: location.state?.returnTo,
          checkout: checkoutState(),
          deliveryTypeId: DELIVERY_TYPE.PICKUP,
          storeId: store?.id ?? null,
          paymentMethodId: upi.id,
          /* the review opens with both options shown and the store list open */
          revealDelivery: true,
          openStores: true,
        },
      },
    )
  }

  const handleChangePayment = () => {
    if (!requireSize()) return
    navigate(
      { pathname: `/product/${product.product_id}/payment`, search: location.search },
      {
        state: {
          returnTo: location.state?.returnTo,
          checkout: checkoutState(),
          cohort: getUserPaymentCohort(new URLSearchParams(location.search).get('cohort'), product.categoryId),
          reviewVariant: REVIEW_VARIANT.CLARITY,
          paymentMethodId: upi.id,
          deliveryTypeId,
          ...(isPickup && store ? { storeId: store.id } : {}),
        },
      },
    )
  }

  /* the same order record and success navigation as PaymentOrder's Place Order */
  const handlePay = async () => {
    if (!requireSize() || placingRef.current) return
    placingRef.current = true
    setPlacing(true)
    const checkout = checkoutState()
    const paymentMethodId = upi.id
    /* pickup: savings vs COD already carry the pickup discount, so success keeps home discounts */
    const successOrder = isPickup ? { ...order, totalDiscount: baseOrder.totalDiscount } : order
    const saved = (successOrder.totalDiscount ?? 0) + Math.max(0, paymentOptions.cod.payable - payable)
    const entry = recordPlacedOrder({
      productId: String(product.product_id ?? product.id),
      title: product.title,
      image: getHeroImageForProduct(product) || product?.hero_image_url || '',
      sizeLabel: checkout.sizeLabel ?? null,
      qty: 1,
      payable,
      saved,
      returnTypeId: RETURN_TYPE_ID,
      paymentMethodId,
      deliveryTypeId,
      etaLabel: deliveryEta,
      ...(isPickup && store ? { storeId: store.id, storeName: store.name } : {}),
    })
    rememberCheckout({
      deliveryTypeId,
      storeId: isPickup ? store?.id : undefined,
      paymentMethodId,
    })
    if (isPickup && store && getHoldArm() === 'a' && getWaitingParcel(store.id)) {
      holdForNewOrder(entry.id)
    }
    await goToOrderSuccess(navigate, { paymentMethodId, paymentOptions, order: successOrder })
  }

  return (
    <div className="buy-now-sheet-backdrop" onClick={onClose} aria-hidden="true">
      <div
        className="buy-now-sheet quick-buy-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-buy-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="buy-now-sheet-handle" aria-hidden />

        <div className="buy-now-sheet-header">
          <h2 id="quick-buy-title" className="buy-now-sheet-title">
            Your order
          </h2>
          <button type="button" className="buy-now-sheet-close" aria-label="Close" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>

        <div className="qb-item">
          <img
            className="qb-item-img"
            src={image || IMAGE_FALLBACK}
            alt=""
            onError={(e) => {
              e.target.onerror = null
              e.target.src = IMAGE_FALLBACK
            }}
          />
          <div className="qb-item-body">
            <p className="qb-item-title">{product.title}</p>
            {itemMeta && <p className="qb-item-meta">{itemMeta}</p>}
          </div>
        </div>

        {functionalLayer && (
          <section className="qb-section" aria-label={`Select ${functionalLayer.axis_label}`}>
            <h3 className="buy-now-sheet-section-label">Select {functionalLayer.axis_label}</h3>
            <div
              className={`pdp-vsku-options-wrap buy-now-sheet-size-options${usualSize ? ' pdps-usual-wrap' : ''}`}
            >
              <div className="pdp-vsku-options">
                {functionalLayer.options?.map((opt) => {
                  const isSelected = opt.option_id === sizeOptionId
                  const isOos = oosOptionIds?.has(opt.option_id)
                  const isUsual = usualSize != null && opt.label === usualSize
                  return (
                    <div key={opt.option_id} className="pdp-vsku-option-wrap">
                      <button
                        type="button"
                        disabled={isOos}
                        aria-pressed={isSelected}
                        aria-label={isUsual ? `${opt.label}, you usually buy` : undefined}
                        className={`pdp-vsku-pill${isSelected ? ' selected' : ''}${isOos ? ' oos' : ''}`}
                        onClick={() => {
                          onSelectOption(functionalLayer.axis_id, opt.option_id)
                          setSizeNudge(false)
                        }}
                      >
                        {isUsual && <span className="pdps-usual-tag">You usually buy</span>}
                        {opt.label}
                      </button>
                      {sizePrices && !isOos && (
                        <span className="pdp-vsku-pill-price">₹{sizePrices.get(opt.option_id)}</span>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
            {sizeNudge && !sizeValid && (
              <p className="qb-size-nudge" role="status">
                Select a {String(functionalLayer.axis_label ?? 'size').toLowerCase()} to continue
              </p>
            )}
          </section>
        )}

        <section className="qb-section" aria-label="Delivery">
          <h3 className="buy-now-sheet-section-label">Delivery</h3>
          <div className="qb-options" role="radiogroup" aria-label="Delivery">
            {store && (
              <div className={`qb-option${isPickup ? ' qb-option--selected' : ''}`}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={isPickup}
                  className="qb-option-main"
                  onClick={() => setDeliveryTypeId(DELIVERY_TYPE.PICKUP)}
                >
                  <img className="qb-radio" src={isPickup ? radioOnIcon : radioOffIcon} alt="" aria-hidden />
                  <span className="qb-option-body">
                    <span className="qb-option-title">Pickup at {store.name}</span>
                    <span className="qb-option-sub">Reaches the store by {weekdayIn(reachIn)}</span>
                  </span>
                </button>
                {showHome ? (
                  <button type="button" className="qb-link qb-option-link" onClick={handleChangeStore}>
                    Change store
                  </button>
                ) : (
                  <button
                    type="button"
                    className="qb-link qb-option-link"
                    aria-label="Change delivery"
                    onClick={() => setHomeRevealed(true)}
                  >
                    Change
                  </button>
                )}
              </div>
            )}
            {showHome && (
              <div
                className={`qb-option${!isPickup ? ' qb-option--selected' : ''}${
                  selection === 'hide' ? ' qb-option--revealed' : ''
                }`}
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={!isPickup}
                  className="qb-option-main"
                  onClick={() => setDeliveryTypeId(DELIVERY_TYPE.HOME)}
                >
                  <img className="qb-radio" src={!isPickup ? radioOnIcon : radioOffIcon} alt="" aria-hidden />
                  <span className="qb-option-body">
                    <span className="qb-option-title">Deliver to Home</span>
                  </span>
                  <span className="qb-option-price">₹{baseOrder.orderTotal}</span>
                </button>
              </div>
            )}
          </div>
        </section>

        <div className="qb-pay">
          <span className="qb-pay-mark" aria-hidden>
            <UpiAppMark brand={upi.brand} />
          </span>
          <span className="qb-pay-label">Pay with {upi.label}</span>
          <button type="button" className="qb-link" onClick={handleChangePayment}>
            Change
          </button>
        </div>

        <section className="qb-price" aria-label="Price">
          <div className="qb-price-row">
            <span>Item</span>
            <span>₹{baseOrder.orderTotal}</span>
          </div>
          {isPickup && order.pickupSavings > 0 && (
            <div className="qb-price-row qb-price-row--save">
              <span>Pickup store discount</span>
              <span>−₹{order.pickupSavings}</span>
            </div>
          )}
          <div className="qb-price-row qb-price-row--total">
            <span>You pay</span>
            <span>₹{payable}</span>
          </div>
        </section>

        <button
          type="button"
          className="buy-now-sheet-cta qb-cta"
          disabled={placing}
          aria-disabled={!sizeValid}
          onClick={handlePay}
        >
          Pay ₹{payable} with {upi.label}
        </button>
      </div>
    </div>
  )
}
