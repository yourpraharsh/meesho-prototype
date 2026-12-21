import { useState } from 'react'
import './SortFilterPills.css'

/* Sort · Category · Gender · Filters — the product list's sort / filter row when the parallel
   feeds are off (the "pf" design variant; utils/homeVariants.js). Today's app (Design SoT
   "FY-feed-old" 158:19120): one white bar of four equal cells on Android; on the iOS skin each is
   its own Liquid Glass pill.

   Applied state: once a filter is on, the row is just Sort and Filters (the all-filters pill), and
   Filters carries a Jamun dot. This prototype has no sort or filter sheets, so a tap on Category,
   Gender or Filters stands for applying one, and a tap on Filters in the applied state clears it.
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
  const [applied, setApplied] = useState(appliedFromUrl)
  const apply = () => setApplied(true)
  return (
    <div
      className={`sf-pills${applied ? ' sf-pills--applied' : ''} ${className}`.trim()}
      role="toolbar"
      aria-label="Sort and filter"
    >
      <button type="button" className="sf-pill">
        <SortIcon />
        <span>Sort</span>
      </button>
      {!applied && (
        <button type="button" className="sf-pill sf-pill--menu" onClick={apply}>
          <span>Category</span>
          <ChevronDownIcon />
        </button>
      )}
      {!applied && (
        <button type="button" className="sf-pill sf-pill--menu" onClick={apply}>
          <span>Gender</span>
          <ChevronDownIcon />
        </button>
      )}
      <button
        type="button"
        className={`sf-pill sf-pill--filters${applied ? ' sf-pill--applied' : ''}`}
        aria-label={applied ? 'Filters, filters applied' : 'Filters'}
        onClick={() => setApplied((on) => !on)}
      >
        <span className="sf-pill-icon">
          <FilterIcon />
          {applied && <span className="sf-pill-dot" aria-hidden />}
        </span>
        <span>Filters</span>
      </button>
    </div>
  )
}
