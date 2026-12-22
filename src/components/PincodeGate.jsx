import { useEffect, useState } from 'react'
import {
  TEST_PINCODES,
  getSelectedPincode,
  setSelectedPincode,
  clearSelectedPincode,
  getSelectedTestCohort,
  setSelectedTestCohort,
  clearSelectedTestCohort,
  clearSelectedCardVariant,
  getSelectedUserType,
  setSelectedUserType,
  clearSelectedUserType,
  getStoreCountForPincode,
  OPEN_GATE_EVENT,
} from '../utils/testPincode'
import {
  VARIANT_DEFAULTS,
  clearVariants,
  getStoredVariant,
  setVariants,
  variantsChosen,
} from '../utils/homeVariants'
import { resetRetainedSession, syncRetainedWishlist } from '../utils/retained'
import { RETAINED_PICKUP_SAVINGS } from '../utils/deliveryTypes'
import { feedPriceChosen, getFeedPriceVariant, setFeedPriceVariant } from '../utils/feedPrice'
import { checkoutChosen, getCheckoutVariant, setCheckoutVariant } from '../utils/checkoutVariant'
import { useWishlist } from '../context/WishlistContext'
import { IS_DUO_COVER } from '../utils/duoCoverEmbed'
import { setUiState, useUiTheme } from '../utils/uiTheme'
import ordersIconSrc from '../assets/bottom-nav/orders.svg'
import './PincodeGate.css'

const PinIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" width="22" height="22" aria-hidden>
    <path
      d="M12 21.5S4.5 14.4 4.5 9.5a7.5 7.5 0 1 1 15 0c0 4.9-7.5 12-7.5 12Z"
      fill="var(--jamun-base)"
    />
    <circle cx="12" cy="9.5" r="2.8" fill="#fff" />
  </svg>
)

const CashIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" width="22" height="22" aria-hidden>
    <rect x="2.5" y="6" width="19" height="12" rx="2" stroke="var(--jamun-base)" strokeWidth="1.8" />
    <circle cx="12" cy="12" r="2.6" stroke="var(--jamun-base)" strokeWidth="1.8" />
    <path d="M6 9.5v5M18 9.5v5" stroke="var(--jamun-base)" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
)

/* My Orders icon (bottom nav, line version): the shopper type is their order history. Painted
   magenta like the other steps' icons. */
const ShopperIcon = () => (
  <span className="pincode-gate-icon-img" style={{ '--icon': `url("${ordersIconSrc}")` }} aria-hidden />
)

/* sliders glyph for the first step: the design variants this participant sees */
const VariantsIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" width="22" height="22" aria-hidden>
    <path d="M4 7h9M17 7h3M4 17h3M11 17h9" stroke="var(--jamun-base)" strokeWidth="1.8" strokeLinecap="round" />
    <circle cx="15" cy="7" r="2.2" stroke="var(--jamun-base)" strokeWidth="1.8" />
    <circle cx="9" cy="17" r="2.2" stroke="var(--jamun-base)" strokeWidth="1.8" />
  </svg>
)

const ChevronIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18" aria-hidden>
    <path d="m9 18 6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/* asked first: the design variants (utils/homeVariants.js), all on one screen (Android shows
   the two that change it). Each choice says in one line what the participant will see with it. */
const VARIANT_GROUPS = [
  {
    name: 'pf',
    label: 'Parallel feeds',
    options: [
      {
        value: 'on',
        label: 'On',
        meta: 'Home opens on the feed tiles (For You, Ganesh Chaturthi, Sarees…); search shows the visual filters',
      },
      {
        value: 'off',
        label: 'Off',
        meta: 'Home shows “Products for you” with glass Sort · Category · Gender · Filters pills that stick to the top bar; search has the same pills',
        metaAndroid: 'Home shows “Products for you” with the Sort · Category · Gender · Filters bar, sticky on scroll; search has the same bar',
      },
    ],
  },
  {
    name: 'od',
    label: 'Orders delivered',
    options: [
      {
        value: '0-4',
        label: '0–4 orders',
        meta: 'Top bars show the अ/A language icon, as in today’s app',
        metaAndroid: 'Product pages show the अ/A language icon, as in today’s app',
      },
      { value: '5plus', label: '5+ orders', meta: 'No language icon in the top bar', metaAndroid: 'No language icon on product pages' },
    ],
  },
  {
    name: 'pill',
    label: 'Top bar pill',
    options: [
      { value: 'refer', label: 'Refer and Earn', meta: 'The pill next to the profile picture invites friends' },
      { value: 'pl', label: 'Personal loan', meta: 'The pill offers a personal loan of up to ₹60,000' },
      { value: 'bnpl', label: 'Pay Later', meta: 'The pill shows the Pay Later limit, up to ₹2000' },
    ],
  },
  {
    name: 'loanNav',
    label: 'Loans tab + FTUX',
    options: [
      { value: 'off', label: 'Off', meta: 'Bottom bar as today' },
      { value: 'on', label: 'On', meta: 'Bottom bar gets a Loans tab, with a first-time card above it' },
    ],
  },
  {
    name: 'sale',
    label: 'Sale theme (red top bar)',
    options: [
      { value: 'off', label: 'Off', meta: 'Home top bar is white glass' },
      { value: 'on', label: 'On', meta: 'Home top bar turns sale red' },
    ],
  },
]

/* preselect what this tab already holds (URL params or an earlier pick), else today's app */
const initialPicks = () =>
  Object.fromEntries(
    VARIANT_GROUPS.map(({ name }) => [name, getStoredVariant(name) ?? VARIANT_DEFAULTS[name]]),
  )

/* asked after "Pickup regular": what this regular sees — the feed comms and the checkout (the
   comms always name their shop, utils/pickupComms). ?feedPrice= ?checkout= (both)
   skip it. The wording lines quote the real copy for the participant's own shop. */
const PICKUP_GROUPS = [
  {
    name: 'feed',
    label: 'Feed',
    options: [
      { value: 'roll', label: 'Roll', meta: 'A green pop-up with a Meesho Store Pickup ₹10 OFF ticket that closes by itself in 3s (a ring fills round the ✕); then prices roll down and “Delivering to” turns into their shop' },
      { value: 'address', label: 'Address', meta: 'Their shop’s address comes up first and flies into “Delivering to”, then the Meesho Store Pickup ₹10 OFF pop-up (as Roll) and prices roll' },
      { value: 'banner', label: 'Banner', meta: 'A sticky green strip on top of the feed; prices already ₹10 lower' },
      { value: 'toggle', label: 'Toggle', meta: 'The banner with an on / off switch for the pickup prices' },
      { value: 'coupon', label: 'Coupon', meta: 'A bold coupon (₹10 OFF stub) pinned on top of the feed' },
      { value: 'popup', label: 'Pop-up', meta: 'A Meesho Store Pickup ₹10 OFF ticket pops up right above the product cards 1s after landing; prices roll while it shows, and it closes by itself after 6s' },
    ],
  },
  {
    name: 'checkout',
    label: 'Checkout',
    options: [
      { value: 'sheet', label: 'Bottom sheet', meta: 'Buy Now opens one sheet with delivery and payment; the cart has 2 steps' },
      { value: 'pages', label: 'Review + payment', meta: 'Buy Now → review (store pickup selected, Home delivery below) → payment' },
    ],
  },
]
const PICKUP_DEFAULTS = { feed: 'roll', checkout: 'sheet' }
/* what this tab already holds (a link's params or an earlier pick), else the defaults */
const initialPickupPicks = () => ({
  feed: feedPriceChosen() ? getFeedPriceVariant() : PICKUP_DEFAULTS.feed,
  checkout: checkoutChosen() ? getCheckoutVariant() ?? PICKUP_DEFAULTS.checkout : PICKUP_DEFAULTS.checkout,
})
const pickupVariantsChosen = () => feedPriceChosen() && checkoutChosen()

const COHORT_OPTIONS = [
  { value: 'cod', label: 'Cash on Delivery', meta: 'I usually pay cash when my order arrives' },
  { value: 'non-cod', label: 'UPI / Online payment', meta: 'I usually pay online while ordering' },
]

/* Moderator's pick: the participant's pickup history (non-COD only; COD testers are new) */
const USER_OPTIONS = [
  { value: 'new', label: 'New to pickup', meta: 'Not activated · ₹40 off, sees pickup education' },
  { value: 'retained', label: 'Pickup regular', meta: `Retained · 4+ orders, mostly pickup · ₹${RETAINED_PICKUP_SAVINGS} off per item` },
]

/**
 * User-testing gate — it opens with the design variants (one screen: five choices on iOS, three
 * on Android, parallel feeds first); then pincode, then payment habit (COD vs non-COD cohort), then
 * (non-COD only) the shopper type (new to pickup / pickup regular), shown before any app UI
 * on first launch. The home-header heart re-launches the same flow via OPEN_GATE_EVENT so
 * the researcher can switch between participants. Choices are session-scoped; ?pin= /
 * ?cohort= / ?user= pre-select and skip, and ?od= ?pill= ?loanNav= ?sale= (all four) skip the
 * variants screen (?pf=on|off pre-selects parallel feeds, default on). (The cart pickup card is always open now; ?card=closed
 * is a hidden demo.)
 */
export default function PincodeGate({ children }) {
  const [pin, setPin] = useState(getSelectedPincode)
  const [cohort, setCohort] = useState(getSelectedTestCohort)
  const [userType, setUserType] = useState(getSelectedUserType)
  const [variantsDone, setVariantsDone] = useState(false)
  const [picks, setPicks] = useState(initialPicks)
  /* the Pickup regular variants step (feed · wording · checkout) */
  const [pickupDone, setPickupDone] = useState(false)
  const [pickupPicks, setPickupPicks] = useState(initialPickupPicks)
  const [uiTheme] = useUiTheme()
  const { wishlistIds, toggle } = useWishlist()

  useEffect(() => {
    const reopen = () => {
      clearSelectedPincode()
      clearSelectedTestCohort()
      clearSelectedCardVariant()
      clearSelectedUserType()
      /* a new participant: the design variants are asked again too */
      clearVariants()
      setFeedPriceVariant(null)
      setCheckoutVariant(null)
      setPickupDone(false)
      setPickupPicks({ ...PICKUP_DEFAULTS })
      /* a shared link's ?pin= / ?cohort= / … must not answer for the next participant (the
         gate reads them from the address bar), so they leave it; ?ui= / ?layout= stay */
      try {
        const url = new URL(window.location.href)
        ;['pin', 'cohort', 'card', 'user', 'od', 'pill', 'loanNav', 'sale', 'tenure', 'feedPrice', 'comms', 'checkout'].forEach((k) =>
          url.searchParams.delete(k),
        )
        window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
      } catch {
        /* noop */
      }
      setVariantsDone(false)
      setPicks({ ...VARIANT_DEFAULTS })
      resetRetainedSession()
      setPin(null)
      setCohort(null)
      setUserType(null)
    }
    window.addEventListener(OPEN_GATE_EVENT, reopen)
    return () => window.removeEventListener(OPEN_GATE_EVENT, reopen)
  }, [])

  /* a Pickup regular has two saved products whose price dropped; a new shopper loses them */
  useEffect(() => {
    if (IS_DUO_COVER) return
    const { add, remove } = syncRetainedWishlist(wishlistIds)
    ;[...add, ...remove].forEach((id) => toggle(id))
  }, [pin, cohort, userType, wishlistIds, toggle])

  /* the design variants are asked first on every skin, before the flow (the Duo cover screen
     never asks). Android only gets the two that change it: orders delivered (the product page's
     language icon) and the Loans tab; the pill and the sale bar are iOS top-bar variants */
  const variantGroups =
    uiTheme === 'ios'
      ? VARIANT_GROUPS
      : VARIANT_GROUPS.filter(({ name }) => name === 'pf' || name === 'od' || name === 'loanNav')
  /* skipped once this skin's variants are all picked (a link with them, or Continue) */
  const askingVariants =
    !variantsDone &&
    /* pf (parallel feeds) defaults to on and never holds the screen open: links made before it
       still skip the screen */
    !variantsChosen(variantGroups.map(({ name }) => name).filter((name) => name !== 'pf')) &&
    !IS_DUO_COVER
  /* a Pickup regular: their variants (feed · wording · checkout), unless a link set all three */
  const askingPickup =
    !askingVariants && Boolean(pin && cohort) && userType === 'retained' && cohort !== 'cod' &&
    !pickupDone && !pickupVariantsChosen() && !IS_DUO_COVER
  if (!askingVariants && !askingPickup && pin && cohort && (userType || cohort === 'cod')) return children

  const confirmPickup = () => {
    setFeedPriceVariant(pickupPicks.feed)
    setCheckoutVariant(pickupPicks.checkout)
    setPickupDone(true)
  }

  const confirmVariants = () => {
    setVariants(picks)
    setVariantsDone(true)
  }

  const choosePin = (value) => {
    setSelectedPincode(value)
    setPin(value)
  }

  const chooseCohort = (value) => {
    setSelectedTestCohort(value)
    setCohort(value)
  }

  const chooseUserType = (value) => {
    setSelectedUserType(value)
    setUserType(value)
  }

  const askingUser = !askingVariants && !askingPickup && Boolean(pin && cohort)
  const askingCohort = !askingVariants && Boolean(pin) && !askingUser

  return (
    <div className="pincode-gate">
      <div className={`pincode-gate-card${askingVariants || askingPickup ? ' pincode-gate-card--variants' : ''}`}>
        <span className="pincode-gate-icon">
          {askingVariants || askingPickup ? <VariantsIcon /> : askingUser ? <ShopperIcon /> : askingCohort ? <CashIcon /> : <PinIcon />}
        </span>
        <h1 className="pincode-gate-title">
          {askingVariants
            ? 'Design variants'
            : askingPickup
              ? 'Pickup regular variants'
            : askingUser
              ? 'Which shopper is this?'
              : askingCohort ? 'How do you usually pay?' : 'Where should we deliver?'}
        </h1>
        <p className="pincode-gate-sub">
          {askingVariants
            ? 'For the moderator: pick what this participant sees'
            : askingPickup
              ? 'For the moderator: pick what this pickup regular sees'
            : askingUser
              ? "For the moderator: pick this participant's pickup history"
            : askingCohort
              ? 'Pick what you do most often on Meesho'
              : 'Select your area PIN code to continue'}
        </p>

        {askingVariants ? (
          <div className="pincode-gate-variants">
            {/* the app's skin, picked here too: a phone opens on Android and the skin switch only
                shows after the gate, yet the top-bar pill and the sale bar are iOS variants */}
            <div className="pincode-gate-variant">
              <span id="gate-variant-skin" className="pincode-gate-variant-label">App</span>
              <div className="pincode-gate-seg" role="radiogroup" aria-labelledby="gate-variant-skin">
                {[
                  { value: 'android', label: 'Android' },
                  { value: 'ios', label: 'iOS' },
                ].map((option) => {
                  const on = option.value === uiTheme
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      className={`pincode-gate-seg-option${on ? ' pincode-gate-seg-option--on' : ''}`}
                      onClick={() => option.value !== uiTheme && setUiState({ theme: option.value, layout: 'phone' })}
                    >
                      {option.label}
                    </button>
                  )
                })}
              </div>
              <span className="pincode-gate-variant-meta">
                {uiTheme === 'ios'
                  ? 'Liquid Glass skin: all the design variants below'
                  : 'Meesho Android skin: pick iOS for the top-bar pill and sale variants'}
              </span>
            </div>
            {variantGroups.map((group) => {
              const picked = group.options.find((o) => o.value === picks[group.name]) ?? group.options[0]
              const labelId = `gate-variant-${group.name}`
              return (
                <div key={group.name} className="pincode-gate-variant">
                  <span id={labelId} className="pincode-gate-variant-label">{group.label}</span>
                  <div className="pincode-gate-seg" role="radiogroup" aria-labelledby={labelId}>
                    {group.options.map((option) => {
                      const on = option.value === picked.value
                      return (
                        <button
                          key={option.value}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          className={`pincode-gate-seg-option${on ? ' pincode-gate-seg-option--on' : ''}`}
                          onClick={() => setPicks((prev) => ({ ...prev, [group.name]: option.value }))}
                        >
                          {option.label}
                        </button>
                      )
                    })}
                  </div>
                  <span className="pincode-gate-variant-meta">{uiTheme === 'ios' ? picked.meta : picked.metaAndroid ?? picked.meta}</span>
                </div>
              )
            })}
            <button type="button" className="pincode-gate-continue" onClick={confirmVariants}>
              Continue
            </button>
          </div>
        ) : askingPickup ? (
          <div className="pincode-gate-variants">
            {PICKUP_GROUPS.map((group) => {
              const picked = group.options.find((o) => o.value === pickupPicks[group.name]) ?? group.options[0]
              const labelId = `gate-pickup-${group.name}`
              /* the wording line quotes the real banner copy for this participant's shop */
              const { meta } = picked
              return (
                <div key={group.name} className="pincode-gate-variant">
                  <span id={labelId} className="pincode-gate-variant-label">{group.label}</span>
                  {/* six feed versions don't fit one row at 360px: two rows of three */}
                  <div
                    className={`pincode-gate-seg${group.options.length > 5 ? ' pincode-gate-seg--wrap' : ''}`}
                    role="radiogroup"
                    aria-labelledby={labelId}
                  >
                    {group.options.map((option) => {
                      const on = option.value === picked.value
                      return (
                        <button
                          key={option.value}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          className={`pincode-gate-seg-option${on ? ' pincode-gate-seg-option--on' : ''}`}
                          onClick={() => setPickupPicks((prev) => ({ ...prev, [group.name]: option.value }))}
                        >
                          {option.label}
                        </button>
                      )
                    })}
                  </div>
                  <span className="pincode-gate-variant-meta">{meta}</span>
                </div>
              )
            })}
            <button type="button" className="pincode-gate-continue" onClick={confirmPickup}>
              Continue
            </button>
          </div>
        ) : askingUser ? (
          <div className="pincode-gate-list" role="listbox" aria-label="Shopper type">
            {USER_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className="pincode-gate-option"
                onClick={() => chooseUserType(option.value)}
              >
                <span className="pincode-gate-cohort">
                  <span className="pincode-gate-pin">{option.label}</span>
                  <span className="pincode-gate-meta">{option.meta}</span>
                </span>
                <span className="pincode-gate-chevron" aria-hidden>
                  <ChevronIcon />
                </span>
              </button>
            ))}
          </div>
        ) : askingCohort ? (
          <div className="pincode-gate-list" role="listbox" aria-label="Usual payment method">
            {COHORT_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className="pincode-gate-option"
                onClick={() => chooseCohort(option.value)}
              >
                <span className="pincode-gate-cohort">
                  <span className="pincode-gate-pin">{option.label}</span>
                  <span className="pincode-gate-meta">{option.meta}</span>
                </span>
                <span className="pincode-gate-chevron" aria-hidden>
                  <ChevronIcon />
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="pincode-gate-list" role="listbox" aria-label="Delivery PIN code">
            {TEST_PINCODES.map((value) => (
              <button
                key={value}
                type="button"
                className="pincode-gate-option"
                onClick={() => choosePin(value)}
              >
                <span className="pincode-gate-pin">{value}</span>
                <span className="pincode-gate-meta">
                  {getStoreCountForPincode(value) > 0
                    ? `Nagpur · ${getStoreCountForPincode(value)} stores nearby`
                    : 'Nagpur · no pickup store nearby · home delivery only'}
                </span>
                <span className="pincode-gate-chevron" aria-hidden>
                  <ChevronIcon />
                </span>
              </button>
            ))}
          </div>
        )}

        <p className="pincode-gate-foot">Research prototype</p>
      </div>
    </div>
  )
}
