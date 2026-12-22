import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useUiLayout, useUiTheme } from '../utils/uiTheme'
import './GlassTintControl.css'

/**
 * Research control (iOS skin): Apple's Settings › Liquid Glass slider, outside the phone screen on
 * its right (22 Dec: "add a bar of control like this which is there in ios setting which will
 * adjust the transparency as i move the slider on the right outside the screen").
 *
 * Clear ↔ Tinted, 0–100; the middle (50) is the prototype's own glass. It sets two numbers on
 * <body>, and every glass fill in glassNav.css and the bars' own CSS reads them through
 * --glass-a(alpha): alpha × --glass-mul, then lifted toward opaque by --glass-add.
 *   Clear (0 → 50):   --glass-mul 0.35 → 1, --glass-add 0  (more see-through)
 *   Tinted (50 → 100): --glass-mul 1, --glass-add 0 → 0.9  (more opaque, more contrast)
 * The value persists for the tab session (sessionStorage) and is read once on load.
 */
const KEY = 'meesho-glass-tint'
const DEFAULT = 50

function readStored() {
  try {
    const v = parseInt(window.sessionStorage.getItem(KEY) ?? '', 10)
    return Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : DEFAULT
  } catch {
    return DEFAULT
  }
}

export function applyGlassTint(value) {
  if (typeof document === 'undefined') return
  const p = Math.min(100, Math.max(0, value)) / 100
  const mul = p < 0.5 ? 0.35 + 0.65 * (p / 0.5) : 1
  const add = p > 0.5 ? ((p - 0.5) / 0.5) * 0.9 : 0
  const s = document.body.style
  s.setProperty('--glass-mul', mul.toFixed(3))
  s.setProperty('--glass-add', add.toFixed(3))
}

/* the stored value applies before React paints, so a reload keeps the picked glass */
if (typeof window !== 'undefined') applyGlassTint(readStored())

const ClearGlyph = () => (
  <svg width="28" height="24" viewBox="0 0 28 24" aria-hidden>
    <rect x="1.2" y="1.2" width="18" height="15" rx="5" fill="none" stroke="currentColor" strokeWidth="1.6" />
    <rect x="8.8" y="7.8" width="18" height="15" rx="5" fill="none" stroke="currentColor" strokeWidth="1.6" />
  </svg>
)

const TintedGlyph = () => (
  <svg width="28" height="24" viewBox="0 0 28 24" aria-hidden>
    <rect x="1.2" y="1.2" width="18" height="15" rx="5" fill="currentColor" opacity="0.45" />
    <rect x="8.8" y="7.8" width="18" height="15" rx="5" fill="currentColor" stroke="#fff" strokeWidth="1.6" />
  </svg>
)

export default function GlassTintControl() {
  const [theme] = useUiTheme()
  const [layout] = useUiLayout()
  const [value, setValue] = useState(readStored)

  useEffect(() => {
    applyGlassTint(value)
    try {
      window.sessionStorage.setItem(KEY, String(value))
    } catch {
      /* storage unavailable */
    }
  }, [value])

  if (theme !== 'ios' || layout === 'duo') return null

  return createPortal(
    <section className="ui-glass-tint" aria-label="Liquid Glass">
      <div className="ui-glass-tint-title">Liquid Glass</div>
      <div className="ui-glass-tint-card">
        <span className="ui-glass-tint-icon" title="Clear">
          <ClearGlyph />
        </span>
        <div className="ui-glass-tint-track" style={{ '--glass-tint-p': `${value}%` }}>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            value={value}
            aria-label="Glass: clear to tinted"
            aria-valuetext={value === DEFAULT ? 'As designed' : value < DEFAULT ? 'Clearer' : 'More tinted'}
            onChange={(e) => setValue(Number(e.target.value))}
            onDoubleClick={() => setValue(DEFAULT)}
          />
          <span className="ui-glass-tint-dot" style={{ left: '0%' }} aria-hidden />
          <span className="ui-glass-tint-dot" style={{ left: '50%' }} aria-hidden />
        </div>
        <span className="ui-glass-tint-icon" title="Tinted">
          <TintedGlyph />
        </span>
      </div>
      <p className="ui-glass-tint-note">
        Clear is more transparent and tinted increases opacity, adding contrast to content and controls.
        The middle is the prototype&rsquo;s own glass (double-click the slider to return to it).
      </p>
    </section>,
    document.body,
  )
}
