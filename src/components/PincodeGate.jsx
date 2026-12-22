import { useEffect, useState } from 'react'
import {
  TEST_PINCODES,
  getSelectedPincode,
  setSelectedPincode,
  clearSelectedPincode,
  getSelectedTestCohort,
  setSelectedTestCohort,
  clearSelectedTestCohort,
  getSelectedCardVariant,
  setSelectedCardVariant,
  clearSelectedCardVariant,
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
import { IS_DUO_COVER } from '../utils/duoCoverEmbed'
import { setUiState, useUiTheme } from '../utils/uiTheme'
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

const CardIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" width="22" height="22" aria-hidden>
    <rect x="3" y="5" width="18" height="15" rx="2.5" stroke="var(--jamun-base)" strokeWidth="1.8" />
    <path d="M3 9.5h18" stroke="var(--jamun-base)" strokeWidth="1.8" />
    <path d="M7 13.5h6M7 16.5h4" stroke="var(--jamun-base)" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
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

const COHORT_OPTIONS = [
  { value: 'cod', label: 'Cash on Delivery', meta: 'I usually pay cash when my order arrives' },
  { value: 'non-cod', label: 'UPI / Online payment', meta: 'I usually pay online while ordering' },
]

/* Moderator's pick: how the store pickup card shows on the cart Review (Figma self-pickup v3) */
const CARD_OPTIONS = [
  { value: 'open', label: 'Card always open', meta: 'Variant 1 · store details always show' },
  { value: 'closed', label: 'Card closed until tapped', meta: 'Variant 2 · band + header only; tapping opens it' },
]

/**
 * User-testing gate — it opens with the design variants (one screen: five choices on iOS, three
 * on Android, parallel feeds first; utils/homeVariants.js, ?od= ?pill= ?loanNav= ?sale= all four
 * skip it, ?pf=on|off pre-selects parallel feeds, default on), then
 * pincode, then payment habit (COD vs non-COD cohort), then
 * (non-COD only) the cart pickup card variant, shown before any app UI on first
 * launch. The Home heart re-launches the same flow via
 * OPEN_GATE_EVENT so the researcher can switch pincode/cohort/card between
 * participants. Choices are session-scoped; ?pin= / ?cohort= / ?card= pre-select
 * and skip. COD testers see the plain pickup card, so they skip the card step.
 */
export default function PincodeGate({ children }) {
  const [pin, setPin] = useState(getSelectedPincode)
  const [cohort, setCohort] = useState(getSelectedTestCohort)
  const [card, setCard] = useState(getSelectedCardVariant)
  const [variantsDone, setVariantsDone] = useState(false)
  const [picks, setPicks] = useState(initialPicks)
  const [uiTheme] = useUiTheme()

  useEffect(() => {
    const reopen = () => {
      clearSelectedPincode()
      clearSelectedTestCohort()
      clearSelectedCardVariant()
      /* a new participant: the design variants are asked again too */
      clearVariants()
      /* a shared link's ?pin= / ?cohort= / … must not answer for the next participant (the
         gate reads them from the address bar), so they leave it; ?ui= / ?layout= stay */
      try {
        const url = new URL(window.location.href)
        ;['pin', 'cohort', 'card', 'user', 'od', 'pill', 'loanNav', 'sale', 'tenure'].forEach((k) =>
          url.searchParams.delete(k),
        )
        window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
      } catch {
        /* noop */
      }
      setVariantsDone(false)
      setPicks({ ...VARIANT_DEFAULTS })
      setPin(null)
      setCohort(null)
      setCard(null)
    }
    window.addEventListener(OPEN_GATE_EVENT, reopen)
    return () => window.removeEventListener(OPEN_GATE_EVENT, reopen)
  }, [])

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
  if (!askingVariants && pin && cohort && (card || cohort === 'cod')) return children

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

  const chooseCard = (value) => {
    setSelectedCardVariant(value)
    setCard(value)
  }

  const askingCard = !askingVariants && Boolean(pin && cohort)
  const askingCohort = !askingVariants && Boolean(pin) && !askingCard

  return (
    <div className="pincode-gate">
      <div className="pincode-gate-card">
        <span className="pincode-gate-icon">
          {askingVariants ? <VariantsIcon /> : askingCard ? <CardIcon /> : askingCohort ? <CashIcon /> : <PinIcon />}
        </span>
        <h1 className="pincode-gate-title">
          {askingVariants
            ? 'Design variants'
            : askingCard
              ? 'Pickup card on cart Review'
              : askingCohort ? 'How do you usually pay?' : 'Where should we deliver?'}
        </h1>
        <p className="pincode-gate-sub">
          {askingVariants
            ? 'For the moderator: pick what this participant sees'
            : askingCard
            ? 'For the moderator: pick the variant for this participant'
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
        ) : askingCard ? (
          <div className="pincode-gate-list" role="listbox" aria-label="Pickup card variant">
            {CARD_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className="pincode-gate-option"
                onClick={() => chooseCard(option.value)}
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
