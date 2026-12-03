import { useState, useMemo, useEffect, useLayoutEffect, useRef, useCallback } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'

const HOME_SCROLL_KEY = 'homeScrollPosition'
import { getProductsForGrid, getProductById } from '../data/products'
import { getSelectedPincode, openTestGate } from '../utils/testPincode'
import { getHeroImageForProduct } from '../data/categoryProductImages'
import { useWishlist } from '../context/WishlistContext'
import { useCart } from '../context/CartContext'
import CartBadge, { cartAriaLabel } from '../components/cart/CartBadge'
import ProductCardGrid from '../components/ProductCardGrid'
import PickupPriceSwitch from '../components/PickupPriceSwitch'
import { useFeedPickupPrice } from '../utils/feedPrice'
import BottomNav from '../components/BottomNav'
import OutForDeliveryBar from '../components/order/OutForDeliveryBar'
import HomeNudgeBar from '../components/order/HomeNudgeBar'
import { getOutForDeliveryOrder, getPlacedOrders } from '../utils/orders'
import { getPriceDrops, getRetainedProfile, isRetainedUser, shelfUrl } from '../utils/retained'
import { dismissHomeBar, getHomeBar, HOME_BAR_STORAGE_KEYS } from '../utils/homeBar'
import { postureUsesRail, useCommittedPosture, useCommittedSplit, useUiLayout, useUiTheme } from '../utils/uiTheme'
import { getScrollY, onRootScroll, scrollRootTo } from '../utils/scrollRoot'
import { useScrollChrome } from '../hooks/useScrollChrome'
import { useRailActions } from '../context/RailContext'
import SearchSheet from '../components/search/SearchSheet'
import { HeartFilledIcon, HeartIcon } from '../components/ProductCard'
import { buildMixedFeed, buildCohortFeed } from '../utils/cohortFeed'
import { rememberFeedPosition } from '../utils/pickupVariants'
import { useCohort } from '../context/CohortContext'
import { COHORT_TAGS } from '../constants/cohortNavigation'
import {
  BUDGET_BANDS,
  CATEGORY_FALLBACK_IMG,
  DISCOVERY_CATEGORIES,
  HOME_SUBCATEGORIES,
  PARALLEL_FEEDS,
  budgetTitle,
} from '../constants/homeCategoryNav'
import feedCheckIcon from '../assets/review-sot/check-on.svg'
import './Home.css'
import '../styles/cart-sot/badge.css'

const IMAGE_FALLBACK = 'https://placehold.co/400x400/e2e8f0/64748b?text=Product'

const SearchIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
)
const MicIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>
)
const CameraIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>
)
const CartIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
)
/* the loan pill's badge: a ₹ bill on a Jamun tile (no library icon exists for it) */
const LoanIcon = () => (
  <svg className="home-loan-icon" viewBox="0 0 20 20" aria-hidden="true">
    <rect width="20" height="20" rx="5" fill="#9F2089" />
    <rect x="5.25" y="3.75" width="9.5" height="12.5" rx="2" fill="none" stroke="#fff" strokeWidth="1.3" />
    <path
      d="M7.6 7.1h4.8M7.6 8.9h4.8M8.9 7.1c1.25 0 1.9.6 1.9 1.4 0 .85-.75 1.45-2.05 1.45H7.6l3.05 3.05"
      fill="none"
      stroke="#fff"
      strokeWidth="1.15"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
const PinIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
)
const ChevronRightIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"><path d="m9 18 6-6-6-6"/></svg>
)

const NEW_FOR_YOU_COUNT = 2
/* an easy first order: a category whose cheapest product costs more never shows as new */
const NEW_FOR_YOU_MAX_FROM = 499

/* Pickup regulars: the categories they have never ordered from, cheapest first ("New for you") */
function newForYouCategories(allProducts) {
  const ordered = new Set(getRetainedProfile().orderedCategoryIds)
  for (const order of getPlacedOrders()) {
    const categoryId = getProductById(order.productId)?.categoryId
    if (categoryId) ordered.add(categoryId)
  }
  return [...HOME_SUBCATEGORIES, ...DISCOVERY_CATEGORIES]
    .filter((c) => !ordered.has(c.categoryId))
    .map((c) => {
      const prices = allProducts
        .filter((p) => p.categoryId === c.categoryId)
        .map((p) => p.price_summary?.price)
        .filter((price) => price > 0)
      return { ...c, fromPrice: prices.length ? Math.min(...prices) : null }
    })
    .filter((c) => c.fromPrice != null && c.fromPrice <= NEW_FOR_YOU_MAX_FROM)
    .sort((a, b) => a.fromPrice - b.fromPrice)
    .slice(0, NEW_FOR_YOU_COUNT)
}

export default function Home() {
  const location = useLocation()
  const navigate = useNavigate()
  const returnTo = location.pathname + location.search
  /* the bar opens the search sheet; a submitted search shows on its own page (/search) */
  const searchSheetRef = useRef(null)
  const openSearch = () => searchSheetRef.current?.open('')
  const goToSearch = useCallback((term) => {
    /* Back from the results returns to this feed position (restored on mount below) */
    sessionStorage.setItem(HOME_SCROLL_KEY, String(getScrollY()))
    navigate(`/search?q=${encodeURIComponent(term)}`)
  }, [navigate])
  /* the profile picture opens Account; its Back returns to this feed position */
  const openAccount = () => {
    sessionStorage.setItem(HOME_SCROLL_KEY, String(getScrollY()))
    navigate('/account', { state: { returnTo } })
  }
  /* the shop-by-category row opens a category landing page (DCLP), not a search; a "New for
     you" tile opens it on its popular first picks */
  const openCategory = (id, firstPicks = false) => {
    sessionStorage.setItem(HOME_SCROLL_KEY, String(getScrollY()))
    navigate(`/category/${encodeURIComponent(id)}${firstPicks ? '?first=1' : ''}`)
  }
  /* a budget tile (pickup regulars) opens its shelf */
  const openBudget = (max) => {
    sessionStorage.setItem(HOME_SCROLL_KEY, String(getScrollY()))
    navigate(shelfUrl({ max, title: budgetTitle(max), sub: 'Your usual categories first', from: 'budget' }))
  }
  const [isListening, setIsListening] = useState(false)
  const [interimText, setInterimText] = useState('')
  const recognitionRef = useRef(null)

  const startVoiceSearch = useCallback(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) return

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop()
      return
    }

    const launchRecognition = () => {
      const recognition = new SpeechRecognition()
      recognition.lang = 'en-IN'
      recognition.interimResults = true
      recognition.maxAlternatives = 1

      recognitionRef.current = recognition
      setIsListening(true)
      setInterimText('')

      recognition.onresult = (e) => {
        let interim = ''
        let final = ''
        for (const result of e.results) {
          if (result.isFinal) final += result[0].transcript
          else interim += result[0].transcript
        }
        setInterimText(interim || final)
        if (final) {
          goToSearch(final)
          setIsListening(false)
          setInterimText('')
        }
      }

      recognition.onerror = () => { setIsListening(false); setInterimText('') }
      recognition.onend = () => { setIsListening(false); setInterimText('') }

      recognition.start()
    }

    // Explicitly request mic permission so the browser re-prompts if previously denied
    if (navigator.mediaDevices?.getUserMedia) {
      navigator.mediaDevices.getUserMedia({ audio: true })
        .then((stream) => {
          // Stop the stream immediately — we only needed the permission grant
          stream.getTracks().forEach((t) => t.stop())
          launchRecognition()
        })
        .catch(() => {
          // Permission denied — do nothing, browser already shows its own error UI
        })
    } else {
      launchRecognition()
    }
  }, [isListening, goToSearch])

  const [wishlistOpen, setWishlistOpen] = useState(() => Boolean(location.state?.openWishlist))
  const { has, toggle } = useWishlist()
  const { cohortId, cohort, tagId, setCohortId, setTagId } = useCohort()
  const allProducts = getProductsForGrid()
  /* shop-by-category row: each tile shows a real product photo of its category */
  /* pickup regulars: "New for you" categories lead the row, the rest keep their order */
  const retained = isRetainedUser()
  /* feedPrice drop / switch ON: a tile's "from ₹" is the lowest price its cards show */
  const { showPickupPrice, pickupPrice } = useFeedPickupPrice()
  const subcategories = useMemo(() => {
    const fresh = retained ? newForYouCategories(allProducts) : []
    const freshIds = new Set(fresh.map((c) => c.id))
    const row = [...fresh, ...HOME_SUBCATEGORIES.filter((c) => !freshIds.has(c.id))]
    return row.map((item) => {
      const product = allProducts.find((p) => p.categoryId === item.categoryId)
      return {
        ...item,
        isNew: freshIds.has(item.id),
        image: (product && (getHeroImageForProduct(product) || product.hero_image_url)) || CATEGORY_FALLBACK_IMG,
      }
    })
  }, [allProducts, retained])
  const mixedFeed = useMemo(() => buildMixedFeed(allProducts), [allProducts])
  const cohortFeed = useMemo(
    () => (cohortId == null ? mixedFeed : buildCohortFeed(allProducts, cohortId)),
    [allProducts, cohortId, mixedFeed],
  )
  const saveHomeScroll = () => {
    sessionStorage.setItem(HOME_SCROLL_KEY, String(getScrollY()))
  }

  /* an order out for delivery today → sticky bar above the nav with its OTP */
  const ofdOrder = useMemo(() => getOutForDeliveryOrder(), [])

  /* a post-order bar (rate · refund · reached store · last day), one at a time, outranking the
     out-for-delivery bar (?homeBar=…, see utils/homeBar.js). It also follows a close made in
     another copy of the app (the Duo cover screen shares this tab's storage). */
  const [homeBar, setHomeBar] = useState(() => getHomeBar())
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key == null || HOME_BAR_STORAGE_KEYS.includes(e.key)) setHomeBar(getHomeBar())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])
  const showOfdBar = Boolean(ofdOrder) && !homeBar

  /* cart icon (header + Duo rail): opens the cart; the feed position comes back on return */
  const { count: cartCount } = useCart()
  const goToCart = () => {
    saveHomeScroll()
    navigate('/cart', { state: { returnTo } })
  }

  /* iOS skin: header collapses to the search row on scroll; the tab bar always stays full */
  const [uiTheme] = useUiTheme()
  const isIos = uiTheme === 'ios'
  const [uiLayout] = useUiLayout()
  const committedPosture = useCommittedPosture()
  const committedSplit = useCommittedSplit()
  /* the wide inner display (Open full screen, Book) shows four columns */
  const feedColumns =
    uiLayout === 'duo' &&
    (committedPosture === 'landscape' || committedPosture === 'book') &&
    committedSplit === 'full'
      ? 4
      : 2
  const chrome = useScrollChrome({ enabled: isIos, rootKey: `${uiLayout}:${committedPosture ?? ''}` })
  /* Duo with the side rail: the top bar is the search row only, the same height collapsed or not */
  const railLayout = uiLayout === 'duo' && postureUsesRail(committedPosture)

  /* iOS skin (phone and Duo): is the parallel-feed row docked under the bar? Only then does
     the collapsed bar's glass extend behind it (one sheet of glass), never as an empty band.
     The anchor is a zero-height marker right above the sticky row, so its offsetTop is where
     the row sits in the page (the row's own offsetTop includes its sticky shift). */
  const homeRef = useRef(null)
  const feedsRef = useRef(null)
  const feedsAnchorRef = useRef(null)
  const [feedsDocked, setFeedsDocked] = useState(false)
  /* the scroll position at which the feed row docks under the top bar */
  const feedsDockY = () => {
    const anchor = feedsAnchorRef.current
    const row = feedsRef.current
    if (!anchor || !row) return null
    return anchor.offsetTop - (parseFloat(getComputedStyle(row).top) || 0)
  }
  useEffect(() => {
    if (!isIos) {
      setFeedsDocked(false)
      return undefined
    }
    let raf = 0
    const check = () => {
      raf = 0
      const dockY = feedsDockY()
      if (dockY == null) return
      /* offsetTop ignores the device's 3D transforms */
      setFeedsDocked(getScrollY() >= dockY - 0.5)
    }
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(check)
    }
    check()
    const off = onRootScroll(schedule)
    window.addEventListener('resize', schedule)
    /* the feed also moves without a scroll (a cohort's tag row appearing, images settling),
       so follow the page's own size too */
    const ro = new ResizeObserver(schedule)
    if (homeRef.current) ro.observe(homeRef.current, { box: 'border-box' })
    return () => {
      off()
      window.removeEventListener('resize', schedule)
      ro.disconnect()
      if (raf) cancelAnimationFrame(raf)
    }
  }, [isIos, uiLayout, committedPosture])
  /* The picked tile stays in view in the row: on mount (a deep link, Back from a PDP) and after
     a pick, e.g. a tap on a tile that only peeks in at the edge. Only the row scrolls (never
     scrollIntoView, which would also move the page). */
  const feedPicked = useRef(false)
  useLayoutEffect(() => {
    const row = feedsRef.current?.querySelector('.home-feeds-row')
    const tile = row?.querySelector('.home-feed-tile--active')
    if (!row || !tile) return
    const cs = getComputedStyle(row)
    const padL = parseFloat(cs.paddingLeft) || 0
    const padR = parseFloat(cs.paddingRight) || 0
    const peek = 24 /* part of the next tile, so the row still reads as scrollable */
    const left = tile.offsetLeft - row.offsetLeft
    const right = left + tile.offsetWidth
    let to = null
    if (left - padL < row.scrollLeft) to = left - padL
    else if (right + padR + peek > row.scrollLeft + row.clientWidth) to = right + padR + peek - row.clientWidth
    if (to != null) row.scrollTo({ left: Math.max(0, to), behavior: feedPicked.current ? 'smooth' : 'auto' })
    feedPicked.current = true
  }, [cohortId, uiLayout, committedPosture, committedSplit])

  /* Pick a parallel feed. Already scrolled into the feed: the new one starts at its top, right
     under the docked row, instead of somewhere down a list that just changed under the user. */
  const selectFeed = (id) => {
    if ((cohortId ?? null) === id) return
    setCohortId(id)
    const dockY = feedsDockY()
    if (dockY != null && getScrollY() > dockY) scrollRootTo(dockY)
  }

  /* The bar takes 220ms to collapse (glassNav.css). A jump past the dock point (scroll
     restore, fast flick) docks the feed row in that same frame, so it only moves onto the bar
     once the search pill has risen clear of its row (~80ms in on the ease-out curve) */
  const [collapseSettled, setCollapseSettled] = useState(false)
  useEffect(() => {
    if (!chrome.collapsed) {
      setCollapseSettled(false)
      return undefined
    }
    const t = setTimeout(() => setCollapseSettled(true), 80)
    return () => clearTimeout(t)
  }, [chrome.collapsed])
  /* iPhone Duo folded: header actions live in the right rail */
  useRailActions([
    { id: 'profile', icon: 'profile', label: 'Account', onClick: () => openAccount() },
    { id: 'translate', icon: 'translate', label: 'Language' },
    { id: 'wishlist', icon: 'heart', label: 'Wishlist', onClick: openTestGate },
    { id: 'cart', icon: 'cart', label: 'Cart', badge: cartCount, onClick: goToCart },
  ])

  /* Restore the feed position when coming back from a PDP */
  useEffect(() => {
    const saved = sessionStorage.getItem(HOME_SCROLL_KEY)
    if (saved === null) return
    const y = parseInt(saved, 10)
    if (Number.isNaN(y)) return
    sessionStorage.removeItem(HOME_SCROLL_KEY)
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        scrollRootTo(y)
      })
    })
  }, [])
  return (
    <div
      ref={homeRef}
      className={`home has-bottom-nav${showOfdBar ? ' home--ofd' : ''}${homeBar ? ' home--nudge' : ''}${feedsDocked && (collapseSettled || railLayout) ? ' home--feeds-docked' : ''}`}
    >
      {isListening && (
        <div className="voice-modal-overlay" onClick={() => recognitionRef.current?.stop()}>
          <div className="voice-modal" onClick={(e) => e.stopPropagation()}>
            <div className="voice-modal-rings">
              <span className="voice-modal-ring" />
              <span className="voice-modal-ring" />
              <span className="voice-modal-ring" />
              <span className="voice-modal-mic"><MicIcon /></span>
            </div>
            <p className="voice-modal-label">Listening…</p>
            {interimText && <p className="voice-modal-interim">"{interimText}"</p>}
            <button type="button" className="voice-modal-cancel" onClick={() => recognitionRef.current?.stop()}>Cancel</button>
          </div>
        </div>
      )}
      <header className={`home-header${isIos && chrome.collapsed ? ' home-header--collapsed' : ''}`}>
        <div className="home-header-row">
          <div className="home-user-row">
            {/* the profile picture opens the Account screen */}
            <button type="button" className="home-user" aria-label="Profile" onClick={openAccount}>
              <img className="home-avatar" src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80" alt="" />
            </button>
            {/* loan entry point (in place of the user's name) */}
            <button type="button" className="home-loan-pill" aria-label="Loan limit up to ₹2000">
              <LoanIcon />
              <span>Limit upto ₹2000</span>
            </button>
          </div>
          <div className="home-actions">
            {/* wishlist · cart on both skins (line icons on Android, glass capsules on iOS) */}
            {/* the heart is the entry to the user-testing setup (pincode → COD / non-COD cohort);
                the wishlist itself is on the Account screen */}
            <button type="button" className="home-header-wishlist" aria-label="Wishlist" onClick={openTestGate}><HeartIcon /></button>
            <button type="button" className="cart-badge-host" aria-label={cartAriaLabel(cartCount)} onClick={goToCart}>
              <CartIcon />
              <CartBadge count={cartCount} />
            </button>
          </div>
        </div>
        <div className="home-search-wrap">
          <div className="home-search">
            <SearchIcon />
            {/* a trigger only: focusing it opens the sheet, whose own field takes the typing */}
            <input
              readOnly
              onFocus={openSearch}
              onClick={openSearch}
              type="search"
              className="home-search-input"
              placeholder={isIos ? 'Search for ‘Kurtis’' : "Search for 'kurtis'"}
              aria-label="Search products"
            />
            {!isIos && (
              <button type="button" className={`home-search-icon-btn${isListening ? ' home-search-icon-btn--listening' : ''}`} aria-label={isListening ? 'Stop listening' : 'Voice search'} onClick={startVoiceSearch}><MicIcon /></button>
            )}
            {isIos && <span className="home-search-divider" aria-hidden />}
            <button type="button" className="home-search-icon-btn" aria-label="Camera search"><CameraIcon /></button>
          </div>
          {isIos && (
            /* Liquid Glass: the mic floats as its own circle beside the search pill */
            <button type="button" className={`home-search-mic${isListening ? ' home-search-mic--listening' : ''}`} aria-label={isListening ? 'Stop listening' : 'Voice search'} onClick={startVoiceSearch}><MicIcon /></button>
          )}
        </div>
      </header>

      <div className="home-location">
        <span><PinIcon /> Delivering to <strong>{getSelectedPincode() ? `Nagpur - ${getSelectedPincode()}` : 'Bengaluru - 560068'}</strong></span>
        {/* ?feedPrice=switch (Pickup regulars): "Self pickup" switch in the chevron's place */}
        <PickupPriceSwitch fallback={<button type="button"><ChevronRightIcon /></button>} />
      </div>

      {/* Parallel feeds (in place of the category bar): sticks under the top bar on scroll */}
      <div ref={feedsAnchorRef} className="home-feeds-anchor" aria-hidden="true" />
      <nav ref={feedsRef} className="home-categories home-feeds" aria-label="Feeds">
        <div className="home-feeds-row">
          {PARALLEL_FEEDS.map((item) => {
            const isActive = (cohortId ?? null) === item.cohortId
            return (
              <button
                key={item.cohortId ?? 'for-you'}
                type="button"
                className={`home-feed-tile${isActive ? ' home-feed-tile--active' : ''}${item.icon ? ' home-feed-tile--icon' : ''}${item.photo ? ' home-feed-tile--photo' : ''}`}
                aria-current={isActive ? 'true' : undefined}
                onClick={() => selectFeed(item.cohortId)}
              >
                <span className="home-feed-tile-art">
                  <img
                    src={item.image}
                    alt=""
                    onError={(e) => {
                      e.target.onerror = null
                      e.target.src = CATEGORY_FALLBACK_IMG
                    }}
                  />
                </span>
                <span className="home-feed-tile-label">{item.label}</span>
                {isActive && <img className="home-feed-tile-check" src={feedCheckIcon} alt="" />}
              </button>
            )
          })}
        </div>
      </nav>

      {/* a feed's tag chips (no feed has tags today) scroll with the page, under the feed row */}
      {cohort?.tags?.length > 0 && (
        <div className="home-categories home-feed-tags">
          <div className="home-categories-row home-categories-row--tags">
            {cohort.tags.map((tagKey) => {
              const tag = COHORT_TAGS[tagKey]
              const isActive = tagId === tagKey
              return (
                <button
                  key={tagKey}
                  type="button"
                  className={`home-cat-item home-cat-item--tag${isActive ? ' home-cat-item--active' : ''}`}
                  aria-pressed={isActive}
                  onClick={() => setTagId(isActive ? null : tagKey)}
                >
                  <span className="home-cat-label home-cat-label--tag">{tag.label}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* shop by category: on the pink band under the feed row, scrolls away with the page */}
      <section className="home-subcats" aria-label="Shop by category">
        <div className="home-subcats-row">
          {/* pickup regulars: budget tiles first, the price in place of a photo */}
          {retained &&
            BUDGET_BANDS.map((max) => (
              <button
                key={`budget-${max}`}
                type="button"
                className="home-subcat home-subcat--budget"
                aria-label={budgetTitle(max)}
                onClick={() => openBudget(max)}
              >
                <span className="home-subcat-img home-subcat-price" aria-hidden="true">
                  <span className="home-subcat-price-rupee">₹</span>
                  {max}
                </span>
                <span className="home-subcat-label" aria-hidden="true">
                  ₹{max} <span className="home-subcat-nowrap">&amp; below</span>
                </span>
              </button>
            ))}
          {subcategories.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`home-subcat${item.isNew ? ' home-subcat--new' : ''}`}
              onClick={() => openCategory(item.id, item.isNew)}
            >
              <span className="home-subcat-img">
                <img
                  src={item.image}
                  alt=""
                  loading="lazy"
                  onError={(e) => {
                    e.target.onerror = null
                    e.target.src = CATEGORY_FALLBACK_IMG
                  }}
                />
              </span>
              {item.isNew && <span className="home-subcat-tag">New for you</span>}
              <span className="home-subcat-label">{item.label}</span>
              {item.isNew && (
                <span className="home-subcat-from">
                  from ₹{showPickupPrice ? pickupPrice(item.fromPrice) : item.fromPrice}
                </span>
              )}
            </button>
          ))}
        </div>
      </section>

      <ProductCardGrid
        columns={feedColumns}
        className="home-grid"
        products={cohortFeed}
        returnTo={returnTo}
        onNavigate={(product, index) => {
          saveHomeScroll()
          /* per-card A/B variants follow the card's place in the feed as shown (pills, search) */
          rememberFeedPosition(product.product_id, index)
        }}
        isWishlisted={has}
        onWishlistToggle={toggle}
      />

      {wishlistOpen && (
        <WishlistDrawer returnTo={returnTo} onClose={() => setWishlistOpen(false)} />
      )}
      {homeBar && (
        <HomeNudgeBar
          key={homeBar.kind}
          kind={homeBar.kind}
          order={homeBar.order}
          storeName={homeBar.storeName}
          amount={homeBar.amount}
          onView={() => {
            /* the order's Back returns here, to the same feed position */
            saveHomeScroll()
            navigate(`/orders/${homeBar.order.id}`, { state: { returnTo } })
          }}
          onSettle={() => dismissHomeBar(homeBar.kind)}
          onDismiss={() => setHomeBar(null)}
        />
      )}
      {showOfdBar && (
        <OutForDeliveryBar
          order={ofdOrder}
          onOpen={() => {
            /* the order's Back returns here, to the same feed position */
            saveHomeScroll()
            navigate(`/orders/${ofdOrder.id}`, { state: { returnTo } })
          }}
        />
      )}
      <BottomNav active="home" />
      <SearchSheet ref={searchSheetRef} onSubmit={goToSearch} />
    </div>
  )
}

export function WishlistDrawer({ onClose, returnTo }) {
  const { wishlistIds, toggle, has } = useWishlist()
  const IMAGE_FALLBACK = 'https://placehold.co/400x400/e2e8f0/64748b?text=Product'
  /* pickup regulars: saved products that got cheaper lead the list */
  const drops = getPriceDrops(wishlistIds)
  const dropById = new Map(drops.map((d) => [String(d.product.product_id), d]))
  const listIds = [
    ...wishlistIds.filter((id) => dropById.has(String(id))),
    ...wishlistIds.filter((id) => !dropById.has(String(id))),
  ]
  return (
    <div className="wishlist-drawer-backdrop" onClick={onClose} aria-hidden="true">
      <div className="wishlist-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="wishlist-drawer-header">
          <h2>Wishlist</h2>
          <button type="button" className="wishlist-drawer-close" aria-label="Close" onClick={onClose}>&times;</button>
        </div>
        <div className="wishlist-drawer-list">
          {wishlistIds.length === 0 ? (
            <p className="wishlist-drawer-empty">Nothing in your wishlist yet.</p>
          ) : (
            listIds.map((id) => {
              const p = getProductById(id)
              if (!p) return null
              const drop = dropById.get(String(id))
              const fromJson = getHeroImageForProduct(p)
              const heroMedia = p.base_media?.hero_image
              const cardSrc = fromJson || (typeof heroMedia === 'string' ? heroMedia : '')
              return (
                <div key={id} className="wishlist-drawer-item">
                  <Link to={`/product/${id}`} state={{ returnTo }} className="wishlist-drawer-item-link" onClick={onClose}>
                    <div className="wishlist-drawer-item-img-wrap">
                      <img src={cardSrc || IMAGE_FALLBACK} alt="" onError={(e) => { e.target.onerror = null; e.target.src = IMAGE_FALLBACK }} />
                    </div>
                    <div className="wishlist-drawer-item-body">
                      <span className="wishlist-drawer-item-title">{p.title}</span>
                      {drop ? (
                        <>
                          <span className="wishlist-drawer-item-price-row">
                            <span className="wishlist-drawer-item-price">₹{drop.price}</span>
                            <span className="wishlist-drawer-item-drop">₹{drop.drop} less</span>
                          </span>
                          <span className="wishlist-drawer-item-was">
                            <s>₹{drop.savedPrice}</s> when you saved it
                          </span>
                        </>
                      ) : (
                        <span className="wishlist-drawer-item-price">₹{p.price_summary?.price ?? '—'}</span>
                      )}
                    </div>
                  </Link>
                  <button type="button" className={`wishlist-drawer-item-remove ${has(id) ? 'selected' : ''}`} aria-label="Remove from wishlist" onClick={() => toggle(id)}><HeartFilledIcon /></button>
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}
