import { useState } from 'react'
import './VisualFilters.css'

/* the tile's photo; when the image host drops it, the next product's photo takes its place,
   and with none left the grey disc shows alone. The row is always at the top of the page,
   while the grids under it ask for hundreds of photos at once (eagerly), so the tiles ask
   first and at high priority — lazy, they waited behind the whole grid and sat as empty
   discs for seconds. (Lowercase fetchpriority: React 18 has no fetchPriority prop.) */
function TilePhoto({ sources }) {
  const list = sources.filter(Boolean)
  const [index, setIndex] = useState(0)
  if (index >= list.length) return null
  return (
    <img
      src={list[index]}
      alt=""
      fetchpriority="high"
      decoding="async"
      onError={() => setIndex((i) => i + 1)}
    />
  )
}

/**
 * The search results page's visual filter row (HVF): round product photos with a label under
 * each, scrolling sideways, right under the search bar. It replaces the sort / filter pills.
 * Tapping a tile filters the page to it (jamun ring + bold label); tapping it again clears it.
 * One size and one sub-category can be picked together. Tiles come from buildVisualFilters()
 * (./visualFilterTiles.js); the page owns what is picked.
 *
 * @param {object[]} tiles
 * @param {string|null} sizeKey the picked size tile's key
 * @param {string|null} categoryKey the picked sub-category tile's key
 * @param {(tile: object) => void} onToggle
 */
export default function VisualFilters({ tiles, sizeKey = null, categoryKey = null, onToggle }) {
  if (!tiles?.length) return null
  return (
    <section className="visual-filters" aria-label="Filters">
      <div className="visual-filters-row">
        {tiles.map((tile) => {
          const on = tile.key === (tile.kind === 'size' ? sizeKey : categoryKey)
          return (
            <button
              key={`${tile.kind}:${tile.key}`}
              type="button"
              className={`visual-filter${tile.worn ? ' visual-filter--worn' : ''}${on ? ' is-on' : ''}`}
              aria-pressed={on}
              onClick={() => onToggle(tile)}
            >
              <span className="visual-filter-disc">
                <TilePhoto key={tile.image} sources={[tile.image, ...(tile.fallbacks ?? [])]} />
              </span>
              <span className="visual-filter-label">{tile.label}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
