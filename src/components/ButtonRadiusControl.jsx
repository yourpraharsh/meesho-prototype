import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useUiLayout, useUiShape, useUiTheme } from '../utils/uiTheme'
import './ButtonRadiusControl.css'

/**
 * Research control (iOS skin, Rounded): the corner radius of the full-size buttons — Buy Now, Add to
 * Cart, Continue, Place Order, sheet CTAs — picked on a 4-stop slider beside the phone, under the
 * Liquid Glass one (23 Dec: "add a slider of 12, 14, 16, 18, px for big buttons in the proto of
 * rounded buttons mode").
 *
 * It sets --sq-btn on <body> (an inline value outranks shapeRound.css's 16px), which every Rounded
 * full-size button reads; small buttons (--sq-btn-sm, 14px) and the smallest (--sq-btn-xs, 8px)
 * don't change. Persists for the tab session (sessionStorage) and can be set from a link with
 * ?btnRadius=12|14|16|18. Only shown with the Rounded variant on (shape round or buttons).
 */
export const BUTTON_RADII = [12, 14, 16, 18]
const KEY = 'meesho-btn-radius'
const DEFAULT = 16 /* 23 Dec: "make it 16px default" */

function readStored() {
  if (typeof window === 'undefined') return DEFAULT
  try {
    const fromUrl = parseInt(new URLSearchParams(window.location.search).get('btnRadius') ?? '', 10)
    if (BUTTON_RADII.includes(fromUrl)) {
      window.sessionStorage.setItem(KEY, String(fromUrl))
      return fromUrl
    }
    const v = parseInt(window.sessionStorage.getItem(KEY) ?? '', 10)
    return BUTTON_RADII.includes(v) ? v : DEFAULT
  } catch {
    return DEFAULT
  }
}

export function applyButtonRadius(px) {
  if (typeof document === 'undefined') return
  document.body.style.setProperty('--sq-btn', `${px}px`)
}

/* the stored value applies before React paints, so a reload keeps the picked corners */
if (typeof window !== 'undefined') applyButtonRadius(readStored())

/* a button outline with the given corner, drawn at the ends of the track (as the Liquid Glass card
   has its Clear / Tinted glyphs) */
const CornerGlyph = ({ r }) => (
  <svg width="30" height="20" viewBox="0 0 30 20" aria-hidden>
    <rect x="1" y="1" width="28" height="18" rx={r} fill="none" stroke="currentColor" strokeWidth="1.6" />
  </svg>
)

export default function ButtonRadiusControl() {
  const [theme] = useUiTheme()
  const [layout] = useUiLayout()
  const shape = useUiShape()
  const [value, setValue] = useState(readStored)

  useEffect(() => {
    applyButtonRadius(value)
    try {
      window.sessionStorage.setItem(KEY, String(value))
    } catch {
      /* storage unavailable */
    }
  }, [value])

  if (theme !== 'ios' || layout === 'duo' || shape === 'default') return null

  const idx = Math.max(0, BUTTON_RADII.indexOf(value))
  const pct = (idx / (BUTTON_RADII.length - 1)) * 100

  return createPortal(
    <section className="ui-btn-radius" aria-label="Big button corners">
      <div className="ui-btn-radius-title">Big button corners · {value}px</div>
      <div className="ui-btn-radius-card">
        <span className="ui-btn-radius-icon" title="12px">
          <CornerGlyph r={3} />
        </span>
        <div className="ui-btn-radius-track" style={{ '--btn-radius-p': `${pct}%` }}>
          <input
            type="range"
            min="0"
            max={BUTTON_RADII.length - 1}
            step="1"
            value={idx}
            aria-label="Corner radius of the big buttons"
            aria-valuetext={`${value}px`}
            onChange={(e) => setValue(BUTTON_RADII[Number(e.target.value)])}
            onDoubleClick={() => setValue(DEFAULT)}
          />
          {BUTTON_RADII.map((r, i) => (
            <span
              key={r}
              className={`ui-btn-radius-stop${r === value ? ' ui-btn-radius-stop--on' : ''}`}
              style={{ '--stop-p': `${(i / (BUTTON_RADII.length - 1)) * 100}%` }}
              aria-hidden
            >
              {r}
            </span>
          ))}
        </div>
        <span className="ui-btn-radius-icon" title="18px">
          <CornerGlyph r={8} />
        </span>
      </div>
      <p className="ui-btn-radius-note">
        Buy Now, Add to Cart, Continue and the sheet buttons. Small buttons stay 14px, the smallest
        8px. Double-click the slider for 16px.
      </p>
    </section>,
    document.body,
  )
}
