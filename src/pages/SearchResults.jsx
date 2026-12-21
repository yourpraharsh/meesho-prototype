import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { getProductsForGrid } from '../data/products'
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
import { HOME_SUBCATEGORIES } from '../constants/homeCategoryNav'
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
 * name · wishlist · cart, with no search bar and no sort / filter pills.
 */
export default function SearchResults() {
  const location = useLocation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [uiTheme] = useUiTheme()
  const { categoryId } = useParams()
  const category = categoryId
    ? HOME_SUBCATEGORIES.find((c) => c.id === categoryId) ?? { label: categoryId, searchTerm: categoryId }
    : null
  const query = category?.searchTerm ?? params.get('q') ?? ''
  const returnTo = location.pathname + location.search

  const allProducts = getProductsForGrid()
  const { matches, others } = useMemo(
    () => searchProducts(allProducts, query, buildMixedFeed(allProducts)),
    [allProducts, query],
  )

  /* a search's visual filter row: tiles from the full results (so picking one never shrinks
     the row), the picked ones read back from the URL; both grids keep only what fits. With the
     parallel feeds off (the "pf" variant: today's app) search and category pages show the
     Sort · Category · Gender · Filters row in the top bar instead */
  const isSearch = !category
  const pfOn = useVariants().pf !== 'off'
  const visualFilters = isSearch && pfOn
  const sortPills = !pfOn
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
     does) — never a history step that could leave the app after a cold-opened link */
  const goBack = () => navigate('/')
  const goToCart = () => navigate('/cart', { state: { returnTo } })
  const runSearch = (term) => navigate(`/search?q=${encodeURIComponent(term)}`, { replace: true })

  /* a new query starts at the top, so its real matches are in view; coming back from a
     product of this search puts the list back where it was */
  useLayoutEffect(() => {
    let saved = null
    try {
      saved = JSON.parse(sessionStorage.getItem(SRP_SCROLL_KEY) ?? 'null')
    } catch {
      saved = null
    }
    sessionStorage.removeItem(SRP_SCROLL_KEY)
    const y = saved?.q === query ? saved.y : 0
    scrollRootTo(y) /* before paint: no frame at Home's (or the last query's) depth */
    if (y) requestAnimationFrame(() => scrollRootTo(y)) /* again once images have sized */
  }, [query])
  const openProduct = (product, index) => {
    sessionStorage.setItem(SRP_SCROLL_KEY, JSON.stringify({ q: query, y: getScrollY() }))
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

  return (
    <div className={`srp${category ? ' srp--clp' : ''}${sortPills ? ' srp--pills' : ''}`}>
      <div className="srp-top">
        <header className="srp-header">
          {/* iOS search results: Back rides inside the search pill instead (below) */}
          {!(uiTheme === 'ios' && isSearch) && (
            <button type="button" className="srp-back" aria-label="Back" onClick={goBack}>
              <BackIcon />
            </button>
          )}
          {category ? (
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

      {!category && <SearchSheet ref={sheetRef} onSubmit={runSearch} />}
      {wishlistOpen && <WishlistDrawer returnTo={returnTo} onClose={() => setWishlistOpen(false)} />}
    </div>
  )
}
