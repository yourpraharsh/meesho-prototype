/**
 * Horizontal visual filters (HVF) for the search results page: round photo tiles built from the
 * results themselves, so the row only ever offers what the page can show.
 *   · one tile per size the matching products come in (their own size options, in the order
 *     the products list them: S, M, L … or UK 6, UK 7 …). Products without a size use their
 *     first buy-in choice instead (a bottle's volume, a lipstick's quantity).
 *   · then one tile per sub-category present ("Women Kurtis"). A search the catalogue does not
 *     know has no matches, so its tiles are the categories of the products it shows instead,
 *     and no sizes (shoe sizes next to shirt sizes would read as noise).
 * Each tile shows a photo of a product it would keep, a different product per tile where the
 * results allow it.
 */
import { getHeroImageForProduct } from '../../data/categoryProductImages'
import { CATEGORY_LABELS } from '../../constants/homeCategoryNav'

/* the sub-category names as the app's filter tiles read them; the rest use the shelf names */
const TILE_LABELS = {
  women_kurti: 'Women Kurtis',
  women_saree: 'Sarees',
  lod_top_bottom_sets: 'Women Co-ord Sets',
  women_top_bottom_sets: 'Women Co-ord Sets',
  mens_shirts: 'Men Shirts',
}

const MAX_SIZES = 8
const MAX_CATEGORIES = 8

const categoryLabel = (id) => TILE_LABELS[id] ?? CATEGORY_LABELS[id] ?? id

/** The photo the product card shows for this product. */
const imageOf = (p) => getHeroImageForProduct(p) || p.base_media?.hero_image || ''

/* clothes are shot on a model, full length on a big square: the tile zooms in on the
   garment (VisualFilters.css), where a shoe or a bottle already fills its photo */
const WORN_CATEGORIES = new Set([
  'women_kurti',
  'women_saree',
  'lod_top_bottom_sets',
  'women_top_bottom_sets',
  'mens_shirts',
])

const functionalLayers = (p) =>
  (p.vsku?.layers ?? []).filter((l) => l.layer_type === 'FUNCTIONAL' && l.options?.length)

const optionLabels = (p, axis) =>
  functionalLayers(p)
    .find((l) => l.axis_id === axis)
    ?.options.map((o) => String(o.label)) ?? []

/* the choice the results are bought in: size when any product has one, else the first
   functional choice they have */
function sizeAxisOf(products) {
  const axes = products.flatMap(functionalLayers).map((l) => l.axis_id)
  return axes.includes('size') ? 'size' : axes[0] ?? null
}

const hasOption = (p, axis, label) =>
  optionLabels(p, axis).some((o) => o.toLowerCase() === label.toLowerCase())

/**
 * @param {object[]} matches the query's own products
 * @param {object[]} others the rest of the page ("More products you may like")
 * @returns {{ kind: 'size'|'category', key: string, label: string, image: string,
 *   fallbacks: string[], worn: boolean, axis?: string, ids?: string[] }[]} sizes first,
 *   then sub-categories
 */
export function buildVisualFilters(matches, others) {
  const used = new Set()
  /* a photo for the tile: the first product it keeps that no earlier tile shows, plus two
     more of its products to fall back on when the image host drops a photo */
  const photoFrom = (list) => {
    const p = list.find((x) => !used.has(x.product_id)) ?? list[0]
    if (!p) return { image: '', fallbacks: [], worn: false }
    used.add(p.product_id)
    const image = imageOf(p)
    const fallbacks = [...new Set(list.filter((x) => x !== p).slice(0, 4).map(imageOf))]
      .filter((src) => src && src !== image)
      .slice(0, 2)
    return { image, fallbacks, worn: WORN_CATEGORIES.has(p.categoryId) }
  }

  const sizes = []
  const axis = matches.length ? sizeAxisOf(matches) : null
  if (axis) {
    const labels = []
    matches.forEach((p) =>
      optionLabels(p, axis).forEach((label) => {
        if (!labels.includes(label)) labels.push(label)
      }),
    )
    labels.slice(0, MAX_SIZES).forEach((label) => {
      sizes.push({
        kind: 'size',
        key: label,
        label,
        axis,
        ...photoFrom(matches.filter((p) => hasOption(p, axis, label))),
      })
    })
  }

  /* categories that share a name (the two cooker categories) are one tile */
  const source = matches.length ? matches : others
  const categories = []
  source.forEach((p) => {
    if (!p.categoryId) return
    const label = categoryLabel(p.categoryId)
    let tile = categories.find((t) => t.label === label)
    if (!tile) {
      if (categories.length >= MAX_CATEGORIES) return
      tile = { kind: 'category', key: p.categoryId, label, ids: [] }
      categories.push(tile)
    }
    if (!tile.ids.includes(p.categoryId)) tile.ids.push(p.categoryId)
  })
  categories.forEach((tile) => {
    Object.assign(tile, photoFrom(source.filter((p) => tile.ids.includes(p.categoryId))))
  })

  return [...sizes, ...categories]
}

/**
 * Does the product stay on the page with these tiles picked? A picked size keeps only the
 * products sold in that size; a picked sub-category only its products.
 * @param {object} p
 * @param {{ size?: object|null, category?: object|null }} picks tiles from buildVisualFilters
 */
export function fitsVisualFilters(p, { size = null, category = null }) {
  if (category && !category.ids.includes(p.categoryId)) return false
  if (size && !hasOption(p, size.axis, size.label)) return false
  return true
}
