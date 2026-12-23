import { useState, useMemo, useEffect, useLayoutEffect, useRef, useCallback } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'

const HOME_SCROLL_KEY = 'homeScrollPosition'
/* iOS: scrollY past which the Home bar collapses — the full bar's height minus the collapsed
   one (162 − 100, glassNav.css), i.e. where the feed row meets the collapsed bar */
const HOME_BAR_COLLAPSE_AT = 62
import { getProductsForGrid, getProductById } from '../data/products'
import { getSelectedPincode, openTestGate } from '../utils/testPincode'
import { useVariants } from '../utils/homeVariants'
import { getHeroImageForProduct } from '../data/categoryProductImages'
import { useWishlist } from '../context/WishlistContext'
import { useCart } from '../context/CartContext'
import CartBadge, { cartAriaLabel } from '../components/cart/CartBadge'
import ProductCardGrid from '../components/ProductCardGrid'
import PickupPriceSwitch from '../components/PickupPriceSwitch'
import StoreDiscountOverlay from '../components/StoreDiscountOverlay'
import PickupTicketPopup from '../components/PickupTicketPopup'
import StoreAddressIntro from '../components/StoreAddressIntro'
import { addressIntroDueOnLoad, popupDueOnLoad, useFeedPickupPrice, useFeedRevealOpen } from '../utils/feedPrice'
import SwapText from '../components/SwapText'
import HomeDeliverySheet from '../components/HomeDeliverySheet'
import PickupDiscountBanner from '../components/PickupDiscountBanner'
import { publicUrl } from '../utils/publicUrl'
import languageIcon from '../assets/account/language.svg'
import saleBannerSrc from '../assets/home/sale-banner@3x.png'
import BottomNav from '../components/BottomNav'
import OutForDeliveryBar from '../components/order/OutForDeliveryBar'
import HomeNudgeBar from '../components/order/HomeNudgeBar'
import { getOutForDeliveryOrder } from '../utils/orders'
import { getPriceDrops, getRetainedProfile, isRetainedUser } from '../utils/retained'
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
  CATEGORY_FALLBACK_IMG,
  HOME_SUBCATEGORIES,
  OLD_CATEGORY_NAV,
  PARALLEL_FEEDS,
} from '../constants/homeCategoryNav'
import feedCheckIcon from '../assets/review-sot/check-on.svg'
import SkinText from '../components/SkinText'
import SortFilterPills from '../components/SortFilterPills'
import { LgCamera, LgCart, LgChevron, LgLanguages, LgMic, LgSearch, LgWishlist, skinIcon } from '../components/ios/LiquidIcons'
import './Home.css'
import '../styles/cart-sot/badge.css'

const IMAGE_FALLBACK = 'https://placehold.co/400x400/e2e8f0/64748b?text=Product'

const SearchIconSot = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
)
const MicIconSot = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>
)
const CameraIconSot = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>
)
const CartIconSot = () => (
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
/* Personal loan pill (iOS 'pl' variant): a bundle of ₹ notes on the same Jamun tile */
const CashBundleIcon = () => (
  <svg className="home-loan-icon" viewBox="0 0 20 20" aria-hidden="true">
    <rect width="20" height="20" rx="5" fill="var(--jamun-base)" />
    <rect x="5.4" y="4.6" width="11" height="7" rx="1.4" fill="none" stroke="var(--white)" strokeOpacity="0.55" strokeWidth="1.1" />
    <rect x="3.6" y="7.4" width="11" height="7.6" rx="1.4" fill="var(--jamun-base)" stroke="var(--white)" strokeWidth="1.3" />
    <path
      d="M7.55 9.55h3.1M7.55 10.95h3.1M8.45 9.55c.9 0 1.35.45 1.35 1 0 .6-.5 1.05-1.45 1.05h-.8l1.95 1.95"
      fill="none"
      stroke="var(--white)"
      strokeWidth="1.05"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
/* Refer and Earn pill (iOS 'refer' variant, today's app): a gift badge */
const GiftIcon = () => (
  <svg className="home-loan-icon" viewBox="0 0 20 20" aria-hidden="true">
    <path d="M10 6.2C8.6 3.4 5.6 3 5.2 4.6c-.4 1.5 2.3 1.9 4.8 1.6Z" fill="#F2A31B" />
    <path d="M10 6.2c1.4-2.8 4.4-3.2 4.8-1.6.4 1.5-2.3 1.9-4.8 1.6Z" fill="#F2A31B" />
    <rect x="3.5" y="9.5" width="13" height="8" rx="1.4" fill="#C2369E" />
    <rect x="2.5" y="6.2" width="15" height="3.8" rx="1.2" fill="#9F2089" />
    <rect x="9" y="6.2" width="2" height="11.3" fill="#F2A31B" />
  </svg>
)
const PinIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
)
const ChevronRightIconSot = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"><path d="m9 18 6-6-6-6"/></svg>
)

/* iOS: the Liquid Glass icon set (24px, 1.3px line); Android keeps its own art. The pill's
   search glyph sits in the old 20px slot (-2px margin) so the placeholder doesn't move. */
const SearchIcon = skinIcon(LgSearch, SearchIconSot, { style: { margin: -2 } })
const MicIcon = skinIcon(LgMic, MicIconSot)
const CameraIcon = skinIcon(LgCamera, CameraIconSot)
const CartIcon = skinIcon(LgCart, CartIconSot)
const ChevronRightIcon = skinIcon(LgChevron, ChevronRightIconSot, { size: 16 })
const HeaderHeartIcon = skinIcon(LgWishlist, HeartIcon)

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
  const retained = isRetainedUser()
  /* Pickup regulars' feed-price demo (roll / banner / toggle) */
  const { showPickupPrice, variant: feedPriceVariant } = useFeedPickupPrice()
  /* "Delivering to": the pincode, then — as the pickup prices finish rolling in (after the
     store-discount overlay) — the regular's store; back to the pincode when the switch is off */
  const pincodeLabel = getSelectedPincode() ? `Nagpur - ${getSelectedPincode()}` : 'Bengaluru - 560068'
  /* storeTick: re-read their store after the delivery sheet changes it */
  const [storeTick, setStoreTick] = useState(0)
  const pickupStore = useMemo(
    () => (retained ? getRetainedProfile().lastStore ?? null : null),
    [retained, storeTick],
  )
  const pickupStoreName = pickupStore?.name ?? null
  const [deliverySheetOpen, setDeliverySheetOpen] = useState(false)
  const deliverySheetEnabled = Boolean(pickupStoreName) && feedPriceVariant !== 'off'
  const revealOpen = useFeedRevealOpen()
  /* 'address': the store-address card plays first and lands on the strip (then the overlay) */
  const addressFeed = feedPriceVariant === 'address'
  const [addressIntroPending, setAddressIntroPending] = useState(
    () => Boolean(pickupStoreName) && addressIntroDueOnLoad(),
  )
  /* 'popup': one thing at a time — the ticket above the cards (the prices roll under it), then, as
     it leaves, the strip swaps to their shop with its glow */
  const popupFeed = feedPriceVariant === 'popup'
  const [popupPending, setPopupPending] = useState(() => Boolean(pickupStoreName) && popupDueOnLoad())
  const wantStoreLabel = Boolean(
    pickupStoreName &&
      showPickupPrice &&
      (addressFeed ? !addressIntroPending : popupFeed ? !popupPending && revealOpen : revealOpen),
  )
  /* 'roll' swaps to the store with an announcement once the prices land; 'address' as its card
     lands on the strip; 'banner' / 'toggle' simply show the store (a toggle tap swaps it, without
     the glow) */
  const animatedFeed = feedPriceVariant === 'roll'
  const [storeLabelOn, setStoreLabelOn] = useState(() => wantStoreLabel && !animatedFeed)
  /* the moment it switches, the strip announces itself (green glow + shine, the pin pops into a
     store) so the eye goes there; then it calms down to the usual strip */
  const [announceStore, setAnnounceStore] = useState(false)
  const announceCalmRef = useRef(null)
  const onAddressLand = useCallback(() => {
    setAddressIntroPending(false)
    setAnnounceStore(true)
    clearTimeout(announceCalmRef.current)
    announceCalmRef.current = setTimeout(() => setAnnounceStore(false), 2400)
  }, [])
  const onPopupLeave = useCallback(() => {
    setPopupPending(false)
    setAnnounceStore(true)
    clearTimeout(announceCalmRef.current)
    announceCalmRef.current = setTimeout(() => setAnnounceStore(false), 2400)
  }, [])
  useEffect(() => () => clearTimeout(announceCalmRef.current), [])
  useEffect(() => {
    if (!wantStoreLabel) {
      setStoreLabelOn(false)
      setAnnounceStore(false)
      return undefined
    }
    if (!animatedFeed) {
      setStoreLabelOn(true)
      return undefined
    }
    const show = setTimeout(() => {
      setStoreLabelOn(true)
      setAnnounceStore(true)
    }, 1100)
    const calm = setTimeout(() => setAnnounceStore(false), 1100 + 2400)
    return () => {
      clearTimeout(show)
      clearTimeout(calm)
    }
  }, [wantStoreLabel, animatedFeed])
  const deliveringTo = storeLabelOn ? pickupStoreName : pincodeLabel
  const subcategories = useMemo(() => {
    /* the same row for everyone (the "New for you" tiles were removed, PM 4 Dec) */
    return HOME_SUBCATEGORIES.map((item) => {
      const product = allProducts.find((p) => p.categoryId === item.categoryId)
      return {
        ...item,
        image: (product && (getHeroImageForProduct(product) || product.hero_image_url)) || CATEGORY_FALLBACK_IMG,
      }
    })
  }, [allProducts])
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
  /* iOS design variants (picked on the gate's first screen, utils/homeVariants.js): the pill
     next to the profile picture, the language icon + today's search copy for 0–4 order users,
     and the red sale bar. Android keeps today's bar (Pay Later pill, no language icon). */
  const variants = useVariants()
  /* parallel feeds (every skin): on, the feed tiles row; off (the fallback, today's app), no feed
     row and the "Products for you" Sort · Category · Gender · Filters row docks to the bar instead */
  const pfOn = variants.pf !== 'off'
  const topPill = isIos ? variants.pill : 'bnpl'
  const showLanguage = isIos && variants.od === '0-4'
  /* sale variant: the bar is red at every scroll (23 Dec: "in sale keep it red when it is being
     scrolled and when it is scrolled back up in between feed"). The sale banner rides on it at the
     top of the page only: scrolled (collapsed) the bar is the search row on the same red glass; a
     scroll back up in the middle of the feed brings the full bar back red without the banner, and
     the banner comes back only once the page is back at the top (saleTop, below) */
  const saleBar = isIos && variants.sale === 'on'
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
  /* Duo with the side rail: the top bar is the search row only, the same height collapsed or not */
  const railLayout = uiLayout === 'duo' && postureUsesRail(committedPosture)
  /* The bar collapses once the feed row would reach the collapsed bar (162 − 100 = 62, both
     with the safe top, glassNav.css): until then the row rides under the full bar, after it
     under the search row, so there is never an empty band between the bar and the row. It
     comes back in full on any scroll up (hooks/useScrollChrome.js). */
  /* sale variant: the full bar also holds the sale banner (between the avatar row and the
     search), so it is taller by the banner's height — the same sum as --home-sale-banner-h in
     glassNav.css (the banner image is 1015 × 223, at most 366px wide) */
  const saleBannerH =
    saleBar && !railLayout && typeof window !== 'undefined'
      ? Math.min(window.innerWidth - 32, 366) * (223 / 1015)
      : 0
  const barCollapseAt = Math.round(HOME_BAR_COLLAPSE_AT + saleBannerH)
  const chrome = useScrollChrome({
    enabled: isIos,
    rootKey: `${uiLayout}:${committedPosture ?? ''}`,
    collapseAt: barCollapseAt,
  })
  /* sale variant: "the top of the page" is the stretch the bar stays full in on the way down
     (up to where it first collapses). Back in it, the red bar has its banner again; the page
     keeps the banner's room at the top throughout, so the banner coming back never leaves a gap
     or moves the feed */
  const [saleTop, setSaleTop] = useState(true)
  useEffect(() => {
    if (!saleBar) return undefined
    const check = () => setSaleTop(getScrollY() <= barCollapseAt)
    check()
    return onRootScroll(check)
  }, [saleBar, barCollapseAt, uiLayout, committedPosture])
  const saleBanner = saleBar && saleTop && !chrome.collapsed
  /* parallel feeds off, iOS (and the Duo rail layout, feeds on or off — 23 Dec): at the very top
     of the page the glass bar casts no shadow; it comes in as soon as the page scrolls
     (home--at-top) */
  const [pageTop, setPageTop] = useState(true)
  useEffect(() => {
    if (!isIos) return undefined
    const check = () => setPageTop(getScrollY() <= 2)
    check()
    return onRootScroll(check)
  }, [pfOn, isIos, railLayout, uiLayout, committedPosture])
  /* iOS phone (and the upright Duo): the full bar — avatar row, search, "Delivering to" — is
     out. The parallel-feed row then sticks under the full bar instead of the search row. */
  const barFull = isIos && !railLayout && !chrome.collapsed
  /* the "Delivering to" strip lives inside the glass bar on iOS — the Duo rail layout too since
     23 Dec ("in duo as well have all three part of same element (pf+address+search) on scroll and
     before scroll as well"); Android keeps it under the header */
  const locationInBar = isIos

  /* iOS skin (phone and Duo): is the parallel-feed row docked under the bar? Only then does
     the collapsed bar's glass extend behind it (one sheet of glass), never as an empty band.
     The anchor is a zero-height marker right above the sticky row, so its offsetTop is where
     the row sits in the page (the row's own offsetTop includes its sticky shift). */
  const homeRef = useRef(null)
  const feedsRef = useRef(null)
  const feedsAnchorRef = useRef(null)
  const [feedsDocked, setFeedsDocked] = useState(false)
  /* the scroll position at which the feed row docks under the (collapsed) top bar. The anchor
     carries that bar's height as its scroll-margin-top (Home.css); the row's own `top` is not
     used, as on iOS it follows the full bar while that is out. */
  const feedsDockY = () => {
    const anchor = feedsAnchorRef.current
    if (!anchor) return null
    return anchor.offsetTop - (parseFloat(getComputedStyle(anchor).scrollMarginTop) || 0)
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
    if (dockY != null && getScrollY() > dockY) {
      /* a jump back up is not the user scrolling up: the bar stays (or goes) collapsed, so the
         new feed starts right under the docked row */
      chrome.hold(true)
      scrollRootTo(dockY)
    }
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
    /* the language button only for 0–4 order users, as in the top bar */
    ...(showLanguage ? [{ id: 'translate', icon: 'translate', label: 'Language' }] : []),
    { id: 'wishlist', icon: 'heart', label: 'Wishlist', onClick: openTestGate },
    { id: 'cart', icon: 'cart', label: 'Cart', badge: cartCount, onClick: goToCart },
  ])

  /* "Delivering to": inside the glass bar on iOS (under the search row; it stays when the bar
     collapses, only the avatar row goes), under the header on Android and the Duo rail layout */
  const locationStrip = (
    <div
      className={`home-location${announceStore ? ' home-location--announce' : ''}${
        deliverySheetEnabled ? ' home-location--tappable' : ''
      }`}
      onClick={deliverySheetEnabled ? () => setDeliverySheetOpen(true) : undefined}
    >
      <span>
        {storeLabelOn ? (
          /* the Meesho Store "m" tile (the m-Store badge without its "Store" word) */
          <span className="home-location-store" style={{ '--store-icon': `url("${publicUrl('/badges/m-store-icon.svg')}")` }} aria-hidden="true" />
        ) : (
          <PinIcon />
        )}{' '}
        Delivering to{' '}
        <strong>
          {/* Pickup regulars: once the pickup prices have rolled in, it swaps to their store */}
          {pickupStoreName ? <SwapText text={deliveringTo} /> : pincodeLabel}
        </strong>
      </span>
      {/* Pickup regulars on a feed-price demo: the strip opens the delivery-type sheet */}
      {deliverySheetEnabled ? (
        <button
          type="button"
          className="home-location-open"
          aria-label="Change delivery type"
          onClick={() => setDeliverySheetOpen(true)}
        >
          <ChevronRightIcon />
        </button>
      ) : (
        <PickupPriceSwitch fallback={<button type="button"><ChevronRightIcon /></button>} />
      )}
    </div>
  )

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
      className={`home has-bottom-nav${pickupStoreName ? ' home--store-strip' : ''}${showOfdBar ? ' home--ofd' : ''}${homeBar ? ' home--nudge' : ''}${feedsDocked && (collapseSettled || railLayout) ? ' home--feeds-docked' : ''}${pfOn ? '' : ' home--pf-off'}${!pfOn && feedsDocked ? ' home--pills-docked' : ''}${isIos && pageTop ? ' home--at-top' : ''}${barFull ? ' home--bar-full' : ''}${saleBar ? ' home--sale' : ''}${saleBanner ? ' home--sale-banner' : ''}`}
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
      <header
        className={`home-header${isIos && chrome.collapsed ? ' home-header--collapsed' : ''}${saleBar ? ' home-header--sale' : ''}${saleBanner ? ' home-header--sale-banner' : ''}`}
      >
        <div className="home-header-row">
          <div className="home-user-row">
            {/* the profile picture opens the Account screen */}
            <button type="button" className="home-user" aria-label="Profile" onClick={openAccount}>
              <img className="home-avatar" src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80" alt="" />
            </button>
            {/* the pill in place of the user's name: Refer and Earn · Personal loan · Pay Later
                limit (iOS variant; Android always shows the Pay Later limit). With the Loans tab in
                the bottom bar (loanNav on) nothing about loans sits up here: the user's name, as on
                the Account screen (22 Dec: "when loan is there in bottom bar, nothing will be
                visible on top bar related to loan show user name there") */}
            {variants.loanNav === 'on' ? (
              <span className="home-user-text">
                <span className="home-user-name">Meesho User</span>
              </span>
            ) : topPill === 'refer' ? (
              <button type="button" className="home-loan-pill home-loan-pill--refer" aria-label="Refer and Earn">
                <GiftIcon />
                <span>Refer and Earn</span>
              </button>
            ) : topPill === 'pl' ? (
              /* "Personal loan upto ₹60,000" does not fit beside the language icon at 430px */
              <button type="button" className="home-loan-pill home-loan-pill--pl" aria-label="Personal loan up to ₹60,000">
                <CashBundleIcon />
                <span>Loan upto ₹60,000</span>
              </button>
            ) : (
              /* Android keeps today's label */
              <button
                type="button"
                className="home-loan-pill"
                aria-label={isIos ? 'Pay Later limit up to ₹2000' : 'Loan limit up to ₹2000'}
              >
                <LoanIcon />
                <span>Limit upto ₹2000</span>
              </button>
            )}
          </div>
          <div className="home-actions">
            {/* wishlist · cart on both skins (line icons on Android, glass capsules on iOS) */}
            {/* the heart is the entry to the user-testing setup (pincode → COD / non-COD cohort);
                the wishlist itself is on the Account screen */}
            {showLanguage && (
              /* Meesho's coloured अ/A language icon, as in today's app (top right, before the heart) */
              <button type="button" className="home-header-language" aria-label="Language"><SkinText ios={<LgLanguages />} android={<img src={languageIcon} alt="" />} /></button>
            )}
            <button type="button" className="home-header-wishlist" aria-label="Wishlist" onClick={openTestGate}><HeaderHeartIcon /></button>
            <button type="button" className="cart-badge-host" aria-label={cartAriaLabel(cartCount)} onClick={goToCart}>
              <CartIcon />
              <CartBadge count={cartCount} />
            </button>
          </div>
        </div>
        {/* sale variant: the sale banner rides on the red bar between the avatar row and the
            search at the top of the page (glassNav.css): it goes when the bar collapses, and stays
            away when the full bar comes back (still red) in the middle of the feed */}
        {saleBar && (
          <div className="home-sale-banner">
            <img src={saleBannerSrc} alt="First Sunday Maha Sale: up to 70% off, 6th July" draggable="false" />
          </div>
        )}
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
              placeholder={showLanguage ? 'Search by Keyword or Product ID' : isIos ? 'Search for ‘Kurtis’' : "Search for 'kurtis'"}
              aria-label="Search products"
            />
            {/* mic and camera sit inside the pill on both skins (iOS: Figma Liquid Glass 47:5246) */}
            <button type="button" className={`home-search-icon-btn${isListening ? ' home-search-icon-btn--listening' : ''}`} aria-label={isListening ? 'Stop listening' : 'Voice search'} onClick={startVoiceSearch}><MicIcon /></button>
            <button type="button" className="home-search-icon-btn" aria-label="Camera search"><CameraIcon /></button>
          </div>
        </div>
        {locationInBar && locationStrip}
      </header>

      {!locationInBar && locationStrip}
      {deliverySheetOpen && (
        <HomeDeliverySheet
          onClose={() => setDeliverySheetOpen(false)}
          onStoreChange={() => setStoreTick((n) => n + 1)}
        />
      )}
      {/* 'address': their shop's address first, flying into "Delivering to" */}
      {addressFeed && <StoreAddressIntro store={pickupStore} onLand={onAddressLand} />}
      {/* the ₹10 OFF ticket pop-up just before the prices roll down: on landing (Roll), or once
          their shop's address card has landed on "Delivering to" (Address) */}
      {(feedPriceVariant === 'roll' || addressFeed) && <StoreDiscountOverlay look="ticket" />}

      {/* Parallel feeds (in place of the category bar): sticks under the top bar on scroll */}
      {pfOn && <div ref={feedsAnchorRef} className="home-feeds-anchor" aria-hidden="true" />}
      {pfOn && (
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
      )}

      {/* a feed's tag chips (no feed has tags today) scroll with the page, under the feed row */}
      {pfOn && cohort?.tags?.length > 0 && (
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

      {/* parallel feeds off (today's app): Meesho's category bar — two rows of arched tiles that
          scroll sideways together — in place of the shop-by-category row */}
      {!pfOn && (
        <nav className="home-oldcats" aria-label="Categories">
          <div className="home-oldcats-grid">
            {OLD_CATEGORY_NAV.map((row, r) => (
              <div key={r} className="home-oldcats-row">
                {row.map((item) => (
                  <button
                    key={item.slug}
                    type="button"
                    className={`home-oldcat${item.plain ? ' home-oldcat--plain' : ''}`}
                    onClick={() => (item.searchTerm ? goToSearch(item.searchTerm) : openSearch())}
                  >
                    <span className="home-oldcat-art">
                      <img src={item.image} alt="" draggable="false" />
                    </span>
                    <span className="home-oldcat-label">{item.label}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </nav>
      )}

      {/* shop by category: on the pink band under the feed row, scrolls away with the page */}
      {pfOn && (
        <section className="home-subcats" aria-label="Shop by category">
          <div className="home-subcats-row">
            {subcategories.map((item) => (
              <button
                key={item.id}
                type="button"
                className="home-subcat"
                onClick={() => openCategory(item.id)}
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
                <span className="home-subcat-label">{item.label}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* parallel feeds off (today's app): "Products for you" over the Sort · Category · Gender ·
          Filters row, which docks to the top bar once it reaches it — the feed row's own sticky
          slot, anchor and docking (glass pills on iOS) */}
      {!pfOn && (
        <>
          {/* Android (the app) titles the list; the iOS reference runs the pills straight on */}
          {!isIos && <h2 className="home-pfy-title">Products for you</h2>}
          <div ref={feedsAnchorRef} className="home-feeds-anchor" aria-hidden="true" />
          <nav ref={feedsRef} className="home-categories home-feeds home-feeds--pills" aria-label="Sort and filter">
            <SortFilterPills />
          </nav>
        </>
      )}

      {/* 'banner' / 'toggle': one line at the top of the feed says every price has the ₹10 off */}
      {['banner', 'toggle', 'coupon'].includes(feedPriceVariant) && <PickupDiscountBanner />}
      {/* 'popup': the ₹10 OFF ticket pops in right above the product cards, then leaves by itself */}
      {feedPriceVariant === 'popup' && pickupStoreName && <PickupTicketPopup onLeave={onPopupLeave} />}

      <ProductCardGrid
        columns={feedColumns}
        className="home-grid"
        products={pfOn ? cohortFeed : mixedFeed}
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
      <SearchSheet
        ref={searchSheetRef}
        onSubmit={goToSearch}
        placeholder={showLanguage ? 'Search by Keyword or Product ID' : undefined}
      />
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
