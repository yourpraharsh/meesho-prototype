/**
 * Mall brands for the Mall product page (Figma "Design SoT Apr 24", Mall PDP 167:172757).
 *
 * The catalogue has no brand field, so a Mall product borrows the brand of its category:
 * the page shows it in the brand strip ("<logo> VISIT BRAND >"), in bold before the title,
 * in the "Brand · <name>" row of Product Highlights and as "<name> Products". Names are made
 * up for the prototype (no real brand's logo or artwork); the logo is the name set as a
 * wordmark in the brand's colour. Additive data only: nothing else reads it.
 */

const MALL_BRANDS = {
  beauty_lipstick: { id: 'velvet-muse', name: 'Velvet Muse', color: '#B0124F' },
  beauty_shampoo: { id: 'herbal-roots', name: 'Herbal Roots', color: '#2F6B3A' },
  beauty_hair_oil: { id: 'herbal-roots', name: 'Herbal Roots', color: '#2F6B3A' },
  baby_diaper: { id: 'snuggle-soft', name: 'Snuggle Soft', color: '#2C6CB0' },
  mens_shoes: { id: 'stride-lab', name: 'Stride Lab', color: '#222222' },
  home_bedsheets: { id: 'cotton-nest', name: 'Cotton Nest', color: '#8A5A2B' },
  kitchen_water_bottle: { id: 'aqua-flask', name: 'Aqua Flask', color: '#0F7C8C' },
  kitchen_cooker: { id: 'nirlon', name: 'Nirlon', color: '#C2261B' },
  kitchen_cooker_volume: { id: 'nirlon', name: 'Nirlon', color: '#C2261B' },
}

/* any other category a Mall product could come from */
const FALLBACK_BRAND = { id: 'urban-basics', name: 'Urban Basics', color: '#353543' }

/** The Mall brand a product sells under ({ id, name, color }). */
export function getMallBrand(product) {
  return MALL_BRANDS[product?.categoryId] ?? FALLBACK_BRAND
}
