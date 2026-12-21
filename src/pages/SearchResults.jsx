import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { getProductById, getProductsForGrid } from '../data/products'
import { useWishlist } from '../context/WishlistContext'
import { useCart } from '../context/CartContext'
import CartBadge, { cartAriaLabel } from '../components/cart/CartBadge'
import ProductCardGrid from '../components/ProductCardGrid'
import SearchSheet from '../components/search/SearchSheet'
import VisualFilters from '../components/search/VisualFilters'
import SortFilterPills from '../components/SortFilterPills'
import { useVariants } from '../utils/homeVariants'
import { buildVisualFilters, fitsVisualFilters } from '../components/search/visualFilterTiles'
import { HeartIcon } from '../components/ProductCard'
import { useRailActions } from '../context/RailContext'
import { useCommittedPosture, useCommittedSplit, useUiLayout, useUiTheme } from '../utils/uiTheme'
import { buildMixedFeed } from '../utils/cohortFeed'
import { getScrollY, scrollRootTo } from '../utils/scrollRoot'
import { rememberFeedPosition } from '../utils/pickupVariants'
import { searchProducts } from '../utils/search'
import { getOrdersForListing, getPlacedOrders } from '../utils/orders'
import { getHoldArm, getRetainedProfile, getWaitingParcel, isRetainedUser } from '../utils/retained'
import { feedPriceOf, useFeedPickupPrice } from '../utils/feedPrice'
import { reachDays, tripEndOffset, tripProducts, weekdayIn } from '../components/order/odp/orderHelpers'
import { CATEGORY_LABELS, budgetTitle, findHomeCategory } from '../constants/homeCategoryNav'
import { WishlistDrawer } from './Home'
import { LgCart, LgWishlist, skinIcon } from '../components/ios/LiquidIcons'
import './Home.css'
import './SearchResults.css'
import '../styles/cart-sot/badge.css'

const SRP_SCROLL_KEY = 'searchResultsScroll'

const SearchIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
)
const CartIconSot = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
)
/* iOS: the Liquid Glass icon set for the bar's wishlist and cart */
const CartIcon = skinIcon(LgCart, CartIconSot)
const HeaderHeartIcon = skinIcon(LgWishlist, HeartIcon)
const BackIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" width="24" height="24" aria-hidden>
    <path className="glass-chevron" d="M15 18L9 12L15 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <path className="glass-arrow" d="M10 17L5 12L9.99996 7M5 12H19" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
  </svg>
)
/* the picked visual filter tiles ride in the URL, so a product's Back (to returnTo) comes
   back to the same filtered list at the same depth */
const HVF_SIZE_PARAM = 'fsize'
const HVF_CATEGORY_PARAM = 'fcat'

const ratingOf = (p) => Number(p.rating?.value ?? 0)
const priceOf = (p) => Number(p.price_summary?.price ?? 0)

/** Each product once, first appearance wins. */
const uniqueProducts = (list) => {
  const seen = new Set()
  return list.filter((p) => {
    const id = String(p.product_id)
    if (seen.has(id)) return false
    seen.add(id)
    return true
  })
}

/* the size filter only applies to products that have sizes */
const fitsSize = (p, size) => {
  const layer = p.vsku?.layers?.find((l) => l.axis_id === 'size')
  if (!layer?.options?.length) return true
  return layer.options.some((o) => String(o.label).toLowerCase() === size.toLowerCase())
}

/** Pickup regulars: categories they have ordered from, latest first (seeded + this session). */
function orderedCategoryIds() {
  const placed = getPlacedOrders().map((o) => getProductById(o.productId)?.categoryId)
  return [...new Set([...placed, ...getRetainedProfile().orderedCategoryIds].filter(Boolean))]
}

/**
 * /shelf products: the Home feed's products (then the rest of the catalogue), each once,
 * filtered by max (the UPI price on the card: `shownPrice`, the pickup price when the cards
 * show it), categoryId (comma list ok), minRating and size; `first` moves that product to the
 * front. `pool` replaces the starting list; `exclude` (ids) leaves products out.
 */
function shelfProducts(allProducts, params, { pool = null, exclude = null, shownPrice = priceOf } = {}) {
  const max = Number(params.get('max')) || null
  const categoryIds = (params.get('categoryId') ?? '').split(',').filter(Boolean)
  const minRating = Number(params.get('minRating')) || null
  const size = params.get('size')
  const first = params.get('first')
  const list = (pool ?? uniqueProducts([...buildMixedFeed(allProducts), ...allProducts])).filter(
    (p) =>
      !exclude?.has(String(p.product_id)) &&
      (max == null || shownPrice(p) <= max) &&
      (!categoryIds.length || categoryIds.includes(p.categoryId)) &&
      (minRating == null || ratingOf(p) >= minRating) &&
      (!size || fitsSize(p, size)),
  )
  const firstIndex = first ? list.findIndex((p) => String(p.product_id) === String(first)) : -1
  if (firstIndex > 0) list.unshift(...list.splice(firstIndex, 1))
  return list
}

/**
 * Search results (/search?q=): the Home feed's layout without the tab bar. One row up top —
 * back · the keyword in the search bar · wishlist · cart — then, as page content, the visual
 * filter row (round photo tiles: the results' sizes, then their sub-categories; no sort /
 * filter pills), then the products: the catalogue's real matches first (each once), then
 * everything else so the page always fills. A picked tile (&fsize= / &fcat=) filters both.
 * Tapping the bar reopens the search sheet on the keyword.
 *
 * Category landing page (/category/:id, DCLP — from Home's shop-by-category row): the same
 * products for that category, but it isn't a search, so the top row is back · the category
 * name · wishlist · cart, with no search bar and no sort / filter pills. Pickup regulars
 * opening a "New for you" category (?first=1) see its popular first picks: best rated, then
 * lowest price.
 *
 * Shelf (/shelf?max=&title=&sub=&categoryId=&minRating=&size=&first=&from=, links from
 * shelfUrl() in utils/retained.js): the category page's layout with the title and a sub-line.
 * A pickup regular's budget shelf (from=budget) shows the categories they order from first,
 * one section each, then everything else.
 */
export default function SearchResults({ shelf = false }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [uiTheme] = useUiTheme()
  const { categoryId } = useParams()
  const category = categoryId
    ? findHomeCategory(categoryId) ?? { label: categoryId, searchTerm: categoryId }
    : null
  const query = shelf ? '' : category?.searchTerm ?? params.get('q') ?? ''
  const returnTo = location.pathname + location.search
  const retained = isRetainedUser()
  const firstPicks = Boolean(category) && params.get('first') === '1' && retained

  const allProducts = getProductsForGrid()
  const searched = useMemo(
    () => (shelf ? null : searchProducts(allProducts, query, buildMixedFeed(allProducts))),
    [allProducts, query, shelf],
  )
  const matches = useMemo(() => {
    const list = searched?.matches ?? []
    /* popular first picks: best rated first, the lower price on a tie */
    if (!firstPicks) return list
    return [...list].sort((a, b) => ratingOf(b) - ratingOf(a) || priceOf(a) - priceOf(b))
  }, [searched, firstPicks])
  const others = useMemo(() => searched?.others ?? [], [searched])

  /* a search's visual filter row: tiles from the full results (so picking one never shrinks
     the row), the picked ones read back from the URL; both grids keep only what fits. With the
     parallel feeds off (the "pf" variant: today's app) search and category pages show the
     Sort · Category · Gender · Filters row in the top bar instead */
  const isSearch = !category && !shelf
  const pfOn = useVariants().pf !== 'off'
  const visualFilters = isSearch && pfOn
  const sortPills = !pfOn && !shelf
  const filterTiles = useMemo(
    () => (visualFilters ? buildVisualFilters(matches, others) : []),
    [visualFilters, matches, others],
  )
  const sizeKey = params.get(HVF_SIZE_PARAM)
  const categoryKey = params.get(HVF_CATEGORY_PARAM)
  const sizePick = filterTiles.find((t) => t.kind === 'size' && t.key === sizeKey) ?? null
  const categoryPick = filterTiles.find((t) => t.kind === 'category' && t.key === categoryKey) ?? null
  const shownMatches = useMemo(
    () =>
      sizePick || categoryPick
        ? matches.filter((p) => fitsVisualFilters(p, { size: sizePick, category: categoryPick }))
        : matches,
    [matches, sizePick, categoryPick],
  )
  const shownOthers = useMemo(
    () =>
      sizePick || categoryPick
        ? others.filter((p) => fitsVisualFilters(p, { size: sizePick, category: categoryPick }))
        : others,
    [others, sizePick, categoryPick],
  )
  const toggleFilter = (tile) => {
    const name = tile.kind === 'size' ? HVF_SIZE_PARAM : HVF_CATEGORY_PARAM
    const next = new URLSearchParams(params)
    if (next.get(name) === tile.key) next.delete(name)
    else next.set(name, tile.key)
    setParams(next, { replace: true })
  }

  /* the shelf: one grid, or (a pickup regular's budget shelf) one section per category they
     order from, then the rest */
  const shelfMax = Number(params.get('max')) || null
  const shelfTitle = params.get('title') || (shelfMax ? budgetTitle(shelfMax) : 'Shop more')
  const shelfSub = params.get('sub')
  /* a pickup regular's trip shelf (from=trip, the order page's SEE ALL) is the strip's list:
     never ordered before, the ones that reach before the parcel leaves first */
  const shelfFrom = shelf && retained ? params.get('from') : null
  const tripEnd = useMemo(
    () => (shelfFrom === 'trip' ? tripEndOffset(getWaitingParcel(), getHoldArm()) : null),
    [shelfFrom],
  )
  /* a budget shelf ("₹299 & below") filters on the price its cards show: the pickup price in
     feedPrice drop / switch ON, so a ₹305 product shown at ₹295 is in */
  const { showPickupPrice } = useFeedPickupPrice()
  const shelfSections = useMemo(() => {
    if (!shelf) return []
    const list = shelfProducts(allProducts, params, {
      shownPrice: (p) => Number(feedPriceOf(p, showPickupPrice) ?? 0),
      pool: tripEnd != null ? tripProducts(tripEnd, Infinity) : null,
      /* "Still need a kurti?" leaves out the one just returned */
      exclude:
        shelfFrom === 'refund'
          ? new Set(getOrdersForListing().filter((o) => o.refunded).map((o) => String(o.productId)))
          : null,
    })
    if (shelfFrom !== 'budget') return [{ key: 'all', products: list, offset: 0 }]
    const sections = orderedCategoryIds().map((id) => ({
      key: id,
      label: CATEGORY_LABELS[id] ?? id,
      products: list.filter((p) => p.categoryId === id),
    }))
    const grouped = new Set(sections.map((s) => s.key))
    sections.push({ key: 'rest', label: 'Something new', products: list.filter((p) => !grouped.has(p.categoryId)) })
    /* the two co-ord categories share one name: merge sections that read the same */
    const merged = []
    for (const section of sections) {
      const same = merged.find((m) => m.label === section.label)
      if (same) same.products = [...same.products, ...section.products]
      else merged.push({ ...section })
    }
    /* each section's place in the shelf, for the cards' feed position */
    let offset = 0
    return merged
      .filter((section) => section.products.length > 0)
      .map((section) => {
        const placed = { ...section, offset }
        offset += section.products.length
        return placed
      })
  }, [shelf, allProducts, params, shelfFrom, tripEnd, showPickupPrice])
  const shelfEmpty = shelf && shelfSections.every((section) => section.products.length === 0)
  const shelfFallback = useMemo(
    () => (shelfEmpty ? uniqueProducts(buildMixedFeed(allProducts)) : []),
    [shelfEmpty, allProducts],
  )

  const [uiLayout] = useUiLayout()
  const committedPosture = useCommittedPosture()
  const committedSplit = useCommittedSplit()
  /* the wide inner display (Open full screen, Book) shows four columns, as Home does */
  const columns =
    uiLayout === 'duo' &&
    (committedPosture === 'landscape' || committedPosture === 'book') &&
    committedSplit === 'full'
      ? 4
      : 2

  const { has, toggle } = useWishlist()
  const { count: cartCount } = useCart()
  const [wishlistOpen, setWishlistOpen] = useState(false)
  const sheetRef = useRef(null)

  /* Back opens Home, which puts its feed back where the search started (as the PDP's Back
     does) — never a history step that could leave the app after a cold-opened link. A shelf
     goes back to the page that linked it when that page passed state.returnTo. */
  const goBack = () => navigate((shelf && location.state?.returnTo) || '/')
  const goToCart = () => navigate('/cart', { state: { returnTo } })
  const runSearch = (term) => navigate(`/search?q=${encodeURIComponent(term)}`, { replace: true })

  /* a new query (or page) starts at the top, so its real matches are in view; coming back
     from a product of this page puts the list back where it was */
  useLayoutEffect(() => {
    let saved = null
    try {
      saved = JSON.parse(sessionStorage.getItem(SRP_SCROLL_KEY) ?? 'null')
    } catch {
      saved = null
    }
    sessionStorage.removeItem(SRP_SCROLL_KEY)
    const y = saved?.q === returnTo ? saved.y : 0
    scrollRootTo(y) /* before paint: no frame at Home's (or the last query's) depth */
    if (y) requestAnimationFrame(() => scrollRootTo(y)) /* again once images have sized */
  }, [returnTo])
  const openProduct = (product, index) => {
    sessionStorage.setItem(SRP_SCROLL_KEY, JSON.stringify({ q: returnTo, y: getScrollY() }))
    rememberFeedPosition(product.product_id, index)
  }

  /* iPhone Duo with the rail: back, wishlist and cart live in the rail */
  useRailActions([
    { id: 'back', icon: 'back', label: 'Back', onClick: goBack },
    { id: 'wishlist', icon: 'heart', label: 'Wishlist', onClick: () => setWishlistOpen(true) },
    { id: 'cart', icon: 'cart', label: 'Cart', badge: cartCount, onClick: goToCart },
  ])

  const gridProps = {
    columns,
    className: 'home-grid',
    returnTo,
    isWishlisted: has,
    onWishlistToggle: toggle,
  }
  /* the trip shelf's cards say when each reaches the store, as the order page's strip */
  const tripNote =
    tripEnd != null
      ? (product) => {
          const days = reachDays(product)
          return { text: `Reaches by ${weekdayIn(days)}`, ok: days <= tripEnd }
        }
      : undefined

  return (
    <div className={`srp${category || shelf ? ' srp--clp' : ''}${shelf ? ' srp--shelf' : ''}${sortPills ? ' srp--pills' : ''}`}>
      <div className="srp-top">
        <header className="srp-header">
          {/* iOS search results: Back rides inside the search pill instead (below) */}
          {!(uiTheme === 'ios' && isSearch) && (
            <button type="button" className="srp-back" aria-label="Back" onClick={goBack}>
              <BackIcon />
            </button>
          )}
          {shelf ? (
            <div className="srp-titles">
              <h1 className="srp-title">{shelfTitle}</h1>
              {shelfSub && <p className="srp-sub">{shelfSub}</p>}
            </div>
          ) : category ? (
            <h1 className="srp-title">{category.label}</h1>
          ) : (
            uiTheme === 'ios' ? (
              /* iOS: one capsule — Back · the keyword (reopens the search sheet on it) · × (opens
                 the sheet empty, for a new search) */
              <div className="home-search srp-search srp-search--merged" role="search">
                <button type="button" className="srp-search-back" aria-label="Back" onClick={goBack}>
                  <BackIcon />
                </button>
                <button type="button" className="srp-search-query" aria-label={`Search: ${query}`} onClick={() => sheetRef.current?.open(query)}>
                  <span className="srp-search-text">{query}</span>
                </button>
                <button type="button" className="srp-search-clear" aria-label="Clear search" onClick={() => sheetRef.current?.open('')}>
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden>
                    <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
            ) : (
              <button type="button" className="home-search srp-search" aria-label={`Search: ${query}`} onClick={() => sheetRef.current?.open(query)}>
                <SearchIcon />
                <span className="srp-search-text">{query}</span>
              </button>
            )
          )}
          <div className="home-actions srp-actions">
            <button type="button" className="home-header-wishlist" aria-label="Wishlist" onClick={() => setWishlistOpen(true)}><HeaderHeartIcon /></button>
            <button type="button" className="cart-badge-host" aria-label={cartAriaLabel(cartCount)} onClick={goToCart}>
              <CartIcon />
              <CartBadge count={cartCount} />
            </button>
          </div>
        </header>
        {/* parallel feeds off: the sort / filter row rides in the top bar (glass pills on iOS) */}
        {sortPills && <SortFilterPills className="srp-pills" />}
      </div>

      {visualFilters && (
        <VisualFilters
          tiles={filterTiles}
          sizeKey={sizePick?.key ?? null}
          categoryKey={categoryPick?.key ?? null}
          onToggle={toggleFilter}
        />
      )}

      {shelf &&
        shelfSections.map((section, i) => (
          <section key={section.key} className="srp-section">
            {section.label && (
              <h2 className={`srp-more${i === 0 ? ' srp-more--first' : ''}`}>
                {section.label} · {shelfTitle}
              </h2>
            )}
            <ProductCardGrid
              {...gridProps}
              products={section.products}
              noteFor={tripNote}
              onNavigate={(product, index) => openProduct(product, section.offset + index)}
            />
          </section>
        ))}
      {shelfEmpty && (
        <>
          <p className="srp-empty">Nothing on this shelf right now.</p>
          <h2 className="srp-more">More products you may like</h2>
          <ProductCardGrid {...gridProps} products={shelfFallback} onNavigate={openProduct} />
        </>
      )}

      {firstPicks && matches.length > 0 && (
        <h2 className="srp-more srp-more--first">
          Popular first picks
          <span className="srp-more-sub">Best rated, lowest price first</span>
        </h2>
      )}
      {shownMatches.length > 0 && (
        <ProductCardGrid
          {...gridProps}
          products={shownMatches}
          onNavigate={openProduct}
        />
      )}
      {shownOthers.length > 0 && (
        <>
          {shownMatches.length > 0 && <h2 className="srp-more">More products you may like</h2>}
          <ProductCardGrid
            {...gridProps}
            products={shownOthers}
            onNavigate={(product, index) => openProduct(product, shownMatches.length + index)}
          />
        </>
      )}
      {visualFilters && shownMatches.length === 0 && shownOthers.length === 0 && (
        <p className="srp-empty">No products for these filters. Tap a picked tile to clear it.</p>
      )}

      {!category && !shelf && <SearchSheet ref={sheetRef} onSubmit={runSearch} />}
      {wishlistOpen && <WishlistDrawer returnTo={returnTo} onClose={() => setWishlistOpen(false)} />}
    </div>
  )
}
