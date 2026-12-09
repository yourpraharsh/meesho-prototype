import { getPlpCardData } from '../../../utils/plpCardData'
import { getPlpIndexForProduct } from '../../../utils/orderDiscountLines'
import { productDetailGlobalIndex } from '../../../utils/pdpSections'
import { getProductsByCategory, getProductsForGrid } from '../../../data/products'
import { getHeroImageForProduct } from '../../../data/categoryProductImages'
import { COHORT_PARAM, COHORT_TAG_PARAM, resolveCohortId } from '../../../constants/cohortNavigation'
import { getCohortFlavourOptions } from '../../../utils/cohortFlavour'

/**
 * The flavour options the tapped card was dealt with. Feed cards link to a bare /product/:id,
 * so the product page's own URL has lost the feed's ?cohort=; the page the card sat on
 * (`returnTo` in the link state) still has it. Falls back to the page's own cohort.
 */
function cardFlavourOptions(flavourOptions, returnTo) {
  const q = typeof returnTo === 'string' ? returnTo.indexOf('?') : -1
  if (q < 0) return flavourOptions
  const params = new URLSearchParams(returnTo.slice(q + 1))
  const cohortId = resolveCohortId(params.get(COHORT_PARAM))
  return cohortId ? getCohortFlavourOptions(cohortId, params.get(COHORT_TAG_PARAM)) : flavourOptions
}

/**
 * Which product page a product opens: the Mall PDP (Figma 167:172757), the Gold PDP
 * (GOLD-v3 3563:101424) or the regular one (null).
 *
 * The feed decides it: a card shows the "Mall" badge when its flavour has `isMall`, and the
 * "Gold" tag when its `qualityTag` is 'gold' (plpCardData — the two never come together).
 * The page reads the same flavour at the same feed position (`plpIndex` from the card's link),
 * so the badge on the card and the page it opens always agree. The fmcg-mall cohort deals
 * its card flavours from its own profile list, so the page re-reads the flavour with it
 * (taken from the feed page the card was tapped on, `returnTo`).
 *
 * `override` ('mall' | 'gold') comes from the Mall rails on a Mall page: every card there
 * carries the Mall badge, so the page it opens is a Mall page too.
 */
export function resolvePremiumPdpKind({ product, flavour, flavourOptions, returnTo, override } = {}) {
  if (override === 'mall' || override === 'gold') return override
  if (!product || !flavour) return null
  const options = cardFlavourOptions(flavourOptions, returnTo)
  const cardFlavour = options?.profileIndices?.length
    ? getPlpCardData(product, flavour.globalIndex, options)
    : flavour
  if (cardFlavour.isMall) return 'mall'
  if (cardFlavour.qualityTag === 'gold') return 'gold'
  return null
}

/* the feed position a product page uses when it is opened without one (a direct link) */
function directIndexOf(product) {
  return getPlpIndexForProduct(product) ?? productDetailGlobalIndex(product?.product_id)
}

/** Products that open as Mall pages on their own (the purple Mall rail), current one left out. */
export function getMallRailProducts(product, limit = 8) {
  return getProductsForGrid()
    .filter((p) => p.product_id !== product?.product_id && getPlpCardData(p, directIndexOf(p)).isMall)
    .slice(0, limit)
}

/** More from this product's Mall brand ("<Brand> Products"): its own category, current one left out. */
export function getBrandProducts(product, limit = 8) {
  if (!product?.category) return []
  return getProductsByCategory(product.category)
    .filter((p) => p.product_id !== product.product_id)
    .slice(0, limit)
}

/** A product's main photo, as the feed card shows it. */
export function heroImageOf(p) {
  const media = p?.base_media?.hero_image
  return getHeroImageForProduct(p) || p?.hero_image_url || (typeof media === 'string' ? media : '')
}

/** Brand imagery for the Highlights scroller: the brand's other products first, then this
 *  product's other photos. Not the other way round: a catalogue gallery often ends on Meesho's
 *  "7 Days Easy Returns" card, which must not lead a Mall page that says "Only Exchange". */
export function getBrandBannerImages(product, heroImages = []) {
  const fromBrand = getBrandProducts(product, 6).map(heroImageOf).filter(Boolean)
  return [...new Set([...fromBrand, ...heroImages.slice(1), ...heroImages.slice(0, 1)])].slice(0, 4)
}

/** SmartCoins a Gold product earns (Figma: ₹410 → 33 coins, about 8% of the price). */
export function goldCoinsFor(price) {
  const n = Math.round(Number(price) * 0.08)
  return Number.isFinite(n) && n > 0 ? n : null
}
