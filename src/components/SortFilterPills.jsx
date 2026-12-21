import { useState } from 'react'
import { useUiTheme } from '../utils/uiTheme'
import { FilterSheet, SortSheet } from './SortFilterSheets'
import './SortFilterPills.css'

/* Sort · Category · Gender · Filters — the product list's sort / filter row when the parallel
   feeds are off (the "pf" design variant; utils/homeVariants.js). Today's app (Design SoT
   "FY-feed-old" 158:19120): one white bar of four equal cells on Android; on the iOS skin each is
   its own Liquid Glass pill.

   The middle pair is Category · Gender on Android (the app) and Category · Price on iOS, where
   each pill reads label first, glyph after (Sort ⇅, Filters ≡).

   Each pill opens its sheet (components/SortFilterSheets): Sort the SORT sheet; Category, Gender
   and Price the FILTERS sheet on their own tab; Filters the FILTERS sheet on its first tab. Done with any
   filter ticked is the applied state: the row is then just Sort and Filters (the all-filters
   pill), and Filters carries a Jamun dot; unticking everything and Done brings the four back.
   ?filters=applied opens a page in the applied state (share links, Figma captures). */

const appliedFromUrl = () => {
  try {
    return new URLSearchParams(window.location.search).get('filters') === 'applied'
  } catch {
    return false
  }
}

const SortIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden>
    <path d="M5 2.5v11m0 0L2.5 11M5 13.5 7.5 11M11 13.5v-11m0 0L8.5 5M11 2.5 13.5 5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const ChevronDownIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden>
    <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/* three lines, shorter each step down (the app's filter glyph) */
const FilterIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden>
    <path d="M2.5 4h11M4.5 8h7M6.5 12h3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
)

export default function SortFilterPills({ className = '' }) {
  const [uiTheme] = useUiTheme()
  const second = uiTheme === 'ios' ? { tab: 'price', label: 'Price' } : { tab: 'gender', label: 'Gender' }
  const [sort, setSort] = useState('Relevance')
  /* { groupId: [options] } — a shared link in the applied state starts with one category ticked */
  const [picks, setPicks] = useState(() => (appliedFromUrl() ? { category: ['Women Tops And Tunics'] } : {}))
  /* null | { kind: 'sort' } | { kind: 'filters', tab } */
  const [sheet, setSheet] = useState(null)
  const applied = Object.values(picks).some((list) => list.length > 0)
  const close = () => setSheet(null)
  return (
    <>
      <div
        className={`sf-pills${applied ? ' sf-pills--applied' : ''} ${className}`.trim()}
        role="toolbar"
        aria-label="Sort and filter"
      >
        <button type="button" className="sf-pill" aria-haspopup="dialog" onClick={() => setSheet({ kind: 'sort' })}>
          <SortIcon />
          <span>Sort</span>
        </button>
        {!applied && (
          <button
            type="button"
            className="sf-pill sf-pill--menu"
            aria-haspopup="dialog"
            onClick={() => setSheet({ kind: 'filters', tab: 'category' })}
          >
            <span>Category</span>
            <ChevronDownIcon />
          </button>
        )}
        {!applied && (
          <button
            type="button"
            className="sf-pill sf-pill--menu"
            aria-haspopup="dialog"
            onClick={() => setSheet({ kind: 'filters', tab: second.tab })}
          >
            <span>{second.label}</span>
            <ChevronDownIcon />
          </button>
        )}
        <button
          type="button"
          className={`sf-pill sf-pill--filters${applied ? ' sf-pill--applied' : ''}`}
          aria-haspopup="dialog"
          aria-label={applied ? 'Filters, filters applied' : 'Filters'}
          onClick={() => setSheet({ kind: 'filters', tab: 'category' })}
        >
          <span className="sf-pill-icon">
            <FilterIcon />
            {applied && <span className="sf-pill-dot" aria-hidden />}
          </span>
          <span>Filters</span>
        </button>
      </div>
      {sheet?.kind === 'sort' && (
        <SortSheet
          value={sort}
          onClose={close}
          onPick={(option) => {
            setSort(option)
            close()
          }}
        />
      )}
      {sheet?.kind === 'filters' && (
        <FilterSheet
          initialTab={sheet.tab}
          picks={picks}
          onClose={close}
          onDone={(next) => {
            setPicks(next)
            close()
          }}
        />
      )}
    </>
  )
}
