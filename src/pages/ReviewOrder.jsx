import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useLocation, useSearchParams } from 'react-router-dom'
import { getProductById } from '../data/products'
import { computeOrder } from '../utils/computeOrder'
import { getDeliveryEtaForPin, getReturnTypeById, isBuyNowSizeSelectionValid } from '../utils/checkoutConfig'
import { getBuyNowFunctionalLayer } from '../utils/pdpPricing'
import { getOutOfStockIds } from '../components/BuyNowSheet'
import {
  computePaymentOptions,
  getOrderOfferLabel,
  getPaymentCtaLabel,
  shouldNavigateToPaymentStep,
} from '../utils/paymentMethods'
import { goToOrderSuccess, recordBuyNowOrder } from '../utils/orderSuccess'
import { getDefaultPaymentMethod, getUserPaymentCohort } from '../utils/userPaymentProfile'
import { REVIEW_VARIANT } from '../constants/reviewVariants'
import ReviewShell, { ReviewConfirmButton } from '../components/review/ReviewShell'
import DeliveryTypeReview from '../components/review/DeliveryTypeReview'
import SkinText from '../components/SkinText'
import { DELIVERY_TYPE, isPickupOff } from '../utils/deliveryTypes'
import { RETAINED_EYEBROW_VARIANT, getPickupVariantById, getPickupVariantForProduct } from '../utils/pickupVariants'
import { isCodTestUser } from '../utils/testPincode'
import { getRetainedProfile, isRetainedUser } from '../utils/retained'
import { getPickupSelectionVariant, pickupFirst } from '../utils/pickupSelection'
import AddressPicker from '../components/review/AddressPicker'
import PaymentMethodSection from '../components/review/PaymentMethodSection'
import UnifiedCheckoutV4 from '../components/review/UnifiedCheckoutV4'
import { useCheckoutAddress } from '../components/review/useCheckoutAddress'
import '../components/review/ReviewShell.css'
import '../components/review/PaymentMethodSection.css'
import '../components/review/UnifiedCheckoutV4.css'
import '../components/review/PaymentPage.css'
/* Self-pickup v2 review screen (Figma H1GW5y6IAWYTrscEJHvRK4 · 3695:105372) */
import '../styles/review-sot/review.css'

/**
 * Post–Buy Now review route. Default = Self-pickup v2 delivery-type review (Figma 779:50287);
 * legacy variants 1–4 stay reachable via an explicit ?variant= param.
 */
export default function ReviewOrder() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const product = getProductById(id)

  const checkoutState = location.state?.checkout
  const selectedOptions = checkoutState?.selectedOptions ?? {}
  const returnTypeId = checkoutState?.returnTypeId ?? 'all_easy'
  const sizeLabel = checkoutState?.sizeLabel ?? null

  const functionalLayer = useMemo(
    () => getBuyNowFunctionalLayer(product?.vsku?.layers ?? []),
    [product?.vsku?.layers],
  )
  const oosOptionIds = useMemo(
    () => (product ? getOutOfStockIds(product, selectedOptions) : new Set()),
    [product, selectedOptions],
  )

  const variantOverride = Number(searchParams.get('variant'))
  const cohort = getUserPaymentCohort(searchParams.get('cohort'), product?.categoryId)
  /** null → updated delivery-type review page (default for every category). */
  const variant = Number.isFinite(variantOverride) && variantOverride >= 1 && variantOverride <= 4
    ? variantOverride
    : null

  const order = useMemo(
    () => (product ? computeOrder(product, selectedOptions, returnTypeId) : null),
    [product, selectedOptions, returnTypeId],
  )

  const paymentOptions = useMemo(
    () => (order ? computePaymentOptions(order, cohort) : null),
    [order, cohort],
  )

  const [paymentMethodId, setPaymentMethodId] = useState(
    () => location.state?.paymentMethodId ?? getDefaultPaymentMethod(cohort),
  )

  /* Retained: opens on the last checkout's choice (pickup at their last store); no first-time
     pickup treatment */
  const [retained] = useState(isRetainedUser)
  const [lastChoice] = useState(() => {
    if (!retained) return null
    const profile = getRetainedProfile()
    return { deliveryTypeId: profile.lastDeliveryTypeId, storeId: profile.lastStoreId }
  })

  /* "optimise selection" lab (retained only, ?sel=): 'top' / 'hide' start on pickup at the last
     store even after a home order; 'last' starts on the last choice */
  const [selection] = useState(getPickupSelectionVariant)
  const [deliveryTypeId, setDeliveryTypeId] = useState(
    () =>
      location.state?.deliveryTypeId ??
      (lastChoice && pickupFirst(selection) ? DELIVERY_TYPE.PICKUP : lastChoice?.deliveryTypeId) ??
      DELIVERY_TYPE.HOME,
  )
  /* the store chosen before (payment's Back), else the retained shopper's last store */
  const initialStoreId = location.state?.storeId ?? lastChoice?.storeId ?? null

  useEffect(() => {
    if (location.state?.paymentMethodId) {
      setPaymentMethodId(location.state.paymentMethodId)
      return
    }
    setPaymentMethodId(getDefaultPaymentMethod(cohort))
  }, [cohort, location.state?.paymentMethodId])

  const returnTypeLabel =
    getReturnTypeById(returnTypeId).reviewLabel ??
    checkoutState?.returnTypeLabel ??
    order?.returnTypeLabel

  const {
    address,
    showPicker,
    setShowPicker,
    justUpdated,
    selectAddress,
    saveAddress,
    addresses,
    addressId,
  } = useCheckoutAddress('home')

  const deliveryEta = getDeliveryEtaForPin(address.pin)

  useEffect(() => {
    if (!product) return
    if (!checkoutState) {
      navigate(`/product/${id}`, { replace: true })
      return
    }
    if (!isBuyNowSizeSelectionValid(functionalLayer, selectedOptions, oosOptionIds)) {
      navigate(`/product/${id}`, {
        replace: true,
        state: { returnTo: location.state?.returnTo, openBuyNow: true },
      })
    }
  }, [product, checkoutState, functionalLayer, selectedOptions, oosOptionIds, id, navigate, location.state?.returnTo])

  if (!product || !order) return null

  const handleBack = () => {
    navigate(`/product/${id}`, { state: { returnTo: location.state?.returnTo } })
  }

  const goToPaymentStep = (extraState = {}) => {
    /* Back from payment (the browser's / system Back too) returns to this entry: it reopens on
       the choice made here, not on what it opened with (Quick Buy's "Change store": pickup at
       the last store, both options revealed, the store list open), as CartReview's `settled` */
    const chosen = extraState.deliveryTypeId
      ? { deliveryTypeId: extraState.deliveryTypeId, storeId: extraState.storeId ?? null }
      : null
    if (chosen || location.state?.openStores || location.state?.revealDelivery) {
      navigate(
        { pathname: location.pathname, search: location.search },
        {
          replace: true,
          state: { ...location.state, ...chosen, openStores: false, revealDelivery: false },
        },
      )
    }
    const isLegacyV3OrV4 =
      variant === REVIEW_VARIANT.PAYMENT_INLINE || variant === REVIEW_VARIANT.PAYMENT_STEP
    navigate(`/product/${id}/payment`, {
      state: {
        returnTo: location.state?.returnTo,
        checkout: checkoutState,
        cohort,
        reviewVariant: variant ?? REVIEW_VARIANT.CLARITY,
        /* Non-legacy: every payment entry re-applies the delivery-type rule —
           pickup → pay-online default, home → nothing selected. No carry-over. */
        paymentMethodId: isLegacyV3OrV4 ? paymentMethodId : null,
        ...extraState,
      },
    })
  }

  const handleReviewPaymentCta = async () => {
    if (shouldNavigateToPaymentStep(paymentMethodId)) {
      goToPaymentStep()
      return
    }
    if (paymentOptions) {
      /* Place Order (Cash on Delivery / Ask Friends) skips the payment page: into My Orders here,
         so the Order confirmed page after the splash shows this order */
      recordBuyNowOrder({ product, order, paymentMethodId, paymentOptions, sizeLabel, returnTypeId, etaLabel: deliveryEta })
      await goToOrderSuccess(navigate, { paymentMethodId, paymentOptions, order })
    }
  }

  if (variant === REVIEW_VARIANT.CHECK_ADDRESS) {
    return (
      <div className="review-page">
        <ReviewShell
          title="CHECK ADDRESS"
          layout="address-first"
          deliveryEta={deliveryEta}
          product={product}
          order={order}
          sizeLabel={sizeLabel}
          returnTypeLabel={returnTypeLabel}
          address={address}
          addressConfirmed={justUpdated}
          onBack={handleBack}
          onAddNewAddress={() => setShowPicker(true)}
          onDeliverToAddress={goToPaymentStep}
        />
        {showPicker && (
          <AddressPicker
            addresses={addresses}
            selectedId={addressId}
            onSelect={selectAddress}
            onSaveAddress={saveAddress}
            onClose={() => setShowPicker(false)}
          />
        )}
      </div>
    )
  }

  const qrSeed = product ? `${product.product_id ?? product.id}-${order.orderTotal}` : 'checkout'

  if (variant === REVIEW_VARIANT.PAYMENT_INLINE) {
    const ctaLabel = getPaymentCtaLabel(paymentMethodId)
    const offerLabel = cohort === 'prepaid' ? getOrderOfferLabel(order) : null

    return (
      <div className="review-page">
        <ReviewShell
          title={<SkinText ios="REVIEW YOUR ORDER" android="REVIEW ORDER" />}
          layout="payment-inline"
          cohort={cohort}
          offerLabel={offerLabel}
          deliveryEta={deliveryEta}
          product={product}
          order={order}
          sizeLabel={sizeLabel}
          returnTypeLabel={returnTypeLabel}
          address={address}
          addressConfirmed={justUpdated}
          onBack={handleBack}
          onChangeAddress={() => setShowPicker(true)}
          footer={
            <ReviewConfirmButton
              label={ctaLabel}
              onClick={handleReviewPaymentCta}
            />
          }
        >
          {paymentOptions && (
            <PaymentMethodSection
              paymentOptions={paymentOptions}
              selectedId={paymentMethodId}
              onSelect={setPaymentMethodId}
              qrSeed={qrSeed}
              cohort={cohort}
            />
          )}
        </ReviewShell>
        {showPicker && (
          <AddressPicker
            addresses={addresses}
            selectedId={addressId}
            onSelect={selectAddress}
            onSaveAddress={saveAddress}
            onClose={() => setShowPicker(false)}
          />
        )}
      </div>
    )
  }

  if (variant === REVIEW_VARIANT.PAYMENT_STEP) {
    if (!paymentOptions) return null

    return (
      <div className="review-page">
        <UnifiedCheckoutV4
          cohort={cohort}
          product={product}
          order={order}
          address={address}
          addressConfirmed={justUpdated}
          deliveryEta={deliveryEta}
          paymentOptions={paymentOptions}
          onBack={handleBack}
          onChangeAddress={() => setShowPicker(true)}
          addresses={addresses}
          addressId={addressId}
          onSelectAddress={selectAddress}
          onSaveAddress={saveAddress}
          sizeLabel={sizeLabel}
          returnTypeId={returnTypeId}
        />
      </div>
    )
  }

  if (variant === REVIEW_VARIANT.CLARITY) {
    return (
      <div className="review-page">
        <ReviewShell
          title={<SkinText ios="REVIEW YOUR ORDER" android="REVIEW ORDER" />}
          layout="clarity"
          deliveryEta={deliveryEta}
          product={product}
          order={order}
          sizeLabel={sizeLabel}
          returnTypeLabel={returnTypeLabel}
          address={address}
          addressConfirmed={justUpdated}
          onBack={handleBack}
          onChangeAddress={() => setShowPicker(true)}
          footer={
            <ReviewConfirmButton
              label="Confirm Order"
              onClick={() => goToPaymentStep()}
            />
          }
        />
        {showPicker && (
          <AddressPicker
            addresses={addresses}
            selectedId={addressId}
            onSelect={selectAddress}
            onSaveAddress={saveAddress}
            onClose={() => setShowPicker(false)}
          />
        )}
      </div>
    )
  }

  /* Default — Self-pickup v2 delivery-type review (Figma 779:50287).
     Pickup-anytime lab (Figma 2146:110053): first 8 feed products each carry
     one education variant; ?pv=1..8 overrides for demos. COD-cohort testers
     see the plain card instead — their education is the UPI-only strip — and
     so do retained shoppers unless ?pv= forces an arm. */
  /* ?pickup=off: no pickup store here — home delivery only, no pickup lab */
  const pickupOff = isPickupOff()
  const pickupVariant = isCodTestUser() || pickupOff
    ? null
    : getPickupVariantById(searchParams.get('pv')) ??
      (retained ? RETAINED_EYEBROW_VARIANT : getPickupVariantForProduct(product.product_id ?? product.id))

  return (
    <div className="review-page">
      <DeliveryTypeReview
        product={product}
        order={order}
        sizeLabel={sizeLabel}
        returnTypeLabel={returnTypeLabel}
        deliveryEta={deliveryEta}
        address={address}
        deliveryTypeId={pickupOff ? DELIVERY_TYPE.HOME : deliveryTypeId}
        onSelectDeliveryType={setDeliveryTypeId}
        onBack={handleBack}
        onChangeAddress={() => setShowPicker(true)}
        /* the chosen store rides to payment, so the placed order and ODP name it */
        onContinue={({ storeId = null } = {}) =>
          goToPaymentStep(pickupOff ? { deliveryTypeId: DELIVERY_TYPE.HOME, storeId: null } : { deliveryTypeId, storeId })}
        pickupVariant={pickupVariant}
        pickupOff={pickupOff}
        initialStoreId={initialStoreId}
        lastChoice={lastChoice}
        selection={selection}
        /* Quick Buy's "Change store" lands with both options open ('hide') */
        choiceOpenAtStart={Boolean(location.state?.revealDelivery)}
        storeSheetAtStart={Boolean(location.state?.openStores)}
      />
      {showPicker && (
        <AddressPicker
          addresses={addresses}
          selectedId={addressId}
          onSelect={selectAddress}
          onSaveAddress={saveAddress}
          onClose={() => setShowPicker(false)}
        />
      )}
    </div>
  )
}
