import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import './SortFilterSheets.css'

/* The sheets behind the Sort · Category · Gender · Filters pills (components/SortFilterPills),
   from Meesho's app: SORT, a list of radios that closes on a pick; FILTERS, a rail of filter
   types on the left and the picked type's options on the right (a search over long lists),
   "1000+ Products" and Done at the foot. Done with anything ticked is the row's applied state;
   ✕ or a tap outside leaves the filters as they were. Android draws the app's sheets; the iOS
   skin rounds them more and puts Done on the glass footer bar. Both portal into the app
   screen (.app), clear of the sticky / blurred bars the pills ride in. */

export const SORT_OPTIONS = ['Relevance', 'New Arrivals', 'Price (High to Low)', 'Price (Low to High)', 'Ratings', 'Discount']

export const FILTER_GROUPS = [
  {
    id: 'category',
    label: 'Category',
    options: [
      'Women T-shirts', 'Women Tops And Tunics', 'Analog Watches', 'Appliance Covers', 'Bedsheets',
      'Blouses', 'Caps & Hats', 'Earrings & Studs', 'Face Gels', 'Foot Creams & Lotions', 'Fridge Covers',
      'Kurtis', 'Lipsticks', 'Sarees', 'Water Bottles', 'Pressure Cookers', 'Men Shirts', 'Co-ord Sets',
      'Baby Diapers', 'Men Shoes',
    ],
  },
  { id: 'gender', label: 'Gender', options: ['Women', 'Men', 'Girls', 'Boys', 'Unisex'] },
  { id: 'color', label: 'Color', options: ['Black', 'White', 'Blue', 'Red', 'Pink', 'Green', 'Yellow', 'Maroon', 'Multicolor'] },
  { id: 'size', label: 'Size', options: ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', 'Free Size'] },
  { id: 'price', label: 'Price', options: ['Below ₹299', '₹300 – ₹499', '₹500 – ₹999', '₹1000 – ₹1999', '₹2000 & above'] },
  { id: 'rating', label: 'Rating', options: ['4.0 & above', '3.5 & above', '3.0 & above', '2.0 & above'] },
  { id: 'combo', label: 'Combo', options: ['Single', 'Pack of 2', 'Pack of 3', 'Pack of 4 & more'] },
  { id: 'discount', label: 'Discount', options: ['10% & above', '20% & above', '30% & above', '40% & above', '50% & above', '60% & above', '70% & above'] },
  { id: 'gold', label: 'Meesho Gold', options: ['Meesho Gold'] },
  { id: 'mall', label: 'Meesho Mall', options: ['Meesho Mall'] },
  { id: 'country', label: 'Country Of Origin', options: ['India', 'China', 'Bangladesh', 'Others'] },
  { id: 'material', label: 'Material', options: ['Cotton', 'Rayon', 'Silk', 'Polyester', 'Georgette', 'Crepe', 'Chiffon', 'Leather'] },
]

/* long lists get a search field, as Category does in the app */
const SEARCH_FROM = 8

const portalRoot = () => (typeof document === 'undefined' ? null : document.querySelector('.app') ?? document.body)

const CloseIcon = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden>
    <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
)

const SearchIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden>
    <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.6" />
    <path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
)

const TickIcon = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden>
    <path d="m3.5 8.2 3 3 6-6.4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

function Sheet({ kind, title, onClose, children, footer }) {
  /* Escape closes, as a tap outside does */
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  const root = portalRoot()
  if (!root) return null
  return createPortal(
    <div className="sfs-backdrop" onClick={onClose}>
      <div
        className={`sfs-sheet sfs-sheet--${kind}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sfs-head">
          <h2 className="sfs-title">{title}</h2>
          <button type="button" className="sfs-close" aria-label="Close" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>
        {children}
        {footer}
      </div>
    </div>,
    root,
  )
}

export function SortSheet({ value, onPick, onClose }) {
  return (
    <Sheet kind="sort" title="Sort" onClose={onClose}>
      <div className="sfs-sort" role="radiogroup" aria-label="Sort by">
        {SORT_OPTIONS.map((option) => {
          const on = option === value
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={on}
              className={`sfs-sort-row${on ? ' sfs-sort-row--on' : ''}`}
              onClick={() => onPick(option)}
            >
              <span>{option}</span>
              <span className="sfs-radio" aria-hidden />
            </button>
          )
        })}
      </div>
    </Sheet>
  )
}

export function FilterSheet({ initialTab = 'category', picks, onDone, onClose }) {
  const [tab, setTab] = useState(initialTab)
  const [draft, setDraft] = useState(() => ({ ...picks }))
  const [query, setQuery] = useState('')
  const group = FILTER_GROUPS.find((g) => g.id === tab) ?? FILTER_GROUPS[0]
  const options = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? group.options.filter((o) => o.toLowerCase().includes(q)) : group.options
  }, [group, query])
  const chosen = draft[group.id] ?? []
  const anyPicked = Object.values(draft).some((list) => list.length > 0)
  const toggle = (option) =>
    setDraft((prev) => {
      const list = prev[group.id] ?? []
      return { ...prev, [group.id]: list.includes(option) ? list.filter((o) => o !== option) : [...list, option] }
    })
  const pickTab = (id) => {
    setTab(id)
    setQuery('')
  }
  return (
    <Sheet
      kind="filters"
      title="Filters"
      onClose={onClose}
      footer={
        <div className="sfs-foot">
          <span className="sfs-count">1000+ Products</span>
          <div className="sfs-ctas">
            {/* secondary CTA, only while something is ticked: unticks everything in the sheet
                (every tab); Done then applies it */}
            {anyPicked && (
              <button
                type="button"
                className="sfs-clear"
                onClick={() => {
                  setDraft({})
                  setQuery('')
                }}
              >
                Clear filters
              </button>
            )}
            <button type="button" className="sfs-done" onClick={() => onDone(draft)}>
              Done
            </button>
          </div>
        </div>
      }
    >
      <div className="sfs-filters">
        <div className="sfs-rail" role="tablist" aria-orientation="vertical" aria-label="Filter by">
          {FILTER_GROUPS.map((g) => {
            const on = g.id === group.id
            return (
              <button
                key={g.id}
                type="button"
                role="tab"
                aria-selected={on}
                className={`sfs-rail-item${on ? ' sfs-rail-item--on' : ''}`}
                onClick={() => pickTab(g.id)}
              >
                <span>{g.label}</span>
              </button>
            )
          })}
        </div>
        <div className="sfs-panel" role="tabpanel" aria-label={group.label}>
          <h3 className="sfs-panel-title">{group.label}</h3>
          {group.options.length >= SEARCH_FROM && (
            <label className="sfs-search">
              <SearchIcon />
              <input
                type="search"
                placeholder="Search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label={`Search ${group.label}`}
              />
            </label>
          )}
          <div className="sfs-options">
            {options.map((option) => {
              const on = chosen.includes(option)
              return (
                <button
                  key={option}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  className={`sfs-option${on ? ' sfs-option--on' : ''}`}
                  onClick={() => toggle(option)}
                >
                  <span className="sfs-check" aria-hidden>
                    {on && <TickIcon />}
                  </span>
                  <span>{option}</span>
                </button>
              )
            })}
            {options.length === 0 && <p className="sfs-empty">No matches</p>}
          </div>
        </div>
      </div>
    </Sheet>
  )
}
