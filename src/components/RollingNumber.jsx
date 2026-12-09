import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import './RollingNumber.css'

/* One IntersectionObserver for every rolling number on the page (a feed has hundreds). */
const waiting = new Map()
let observer = null
function whenVisible(el, cb) {
  if (typeof IntersectionObserver === 'undefined') {
    cb()
    return () => {}
  }
  if (!observer) {
    observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          const fn = waiting.get(entry.target)
          waiting.delete(entry.target)
          observer.unobserve(entry.target)
          fn?.()
        })
      },
      { threshold: 0.6 },
    )
  }
  waiting.set(el, cb)
  observer.observe(el)
  return () => {
    waiting.delete(el)
    observer?.unobserve(el)
  }
}

const reducedMotion = () =>
  typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

/**
 * `active` as it should show, but held back (false) on first mount until `ref` is on screen —
 * so a card that opens on the pickup price first shows today's, then rolls to it in view.
 * Once revealed it follows `active` straight away (the Self pickup switch).
 */
export function useRevealOnView(active, ref) {
  const [revealed, setRevealed] = useState(() => !active || reducedMotion())
  useEffect(() => {
    if (revealed || !active) return undefined
    if (!ref.current) {
      setRevealed(true)
      return undefined
    }
    let timer
    const stop = whenVisible(ref.current, () => {
      timer = setTimeout(() => setRevealed(true), 220)
    })
    return () => {
      stop()
      clearTimeout(timer)
    }
  }, [active, revealed, ref])
  return active && revealed
}

/* A change rolls like a real odometer: one requestAnimationFrame loop drives a continuous value
   from the old number to the new one on a single ease-in-out curve (smart-animate feel), and every
   digit is a wheel whose position follows that value — the ones wheel spins through the numbers
   in between, a higher wheel turns over only as the one below it carries (₹562 → 552: the ones
   spin a full turn while the tens slide 6 → 5). No per-step remounts, so it is smooth.
   Numbers off screen just update (a feed has hundreds of them). */
const ROLL_MS = 1600
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const onScreen = (el) => {
  if (!el) return false
  const r = el.getBoundingClientRect()
  return r.bottom > -80 && r.top < (window.innerHeight || 0) + 80
}

/* where wheel k (0 = ones) sits for a continuous value v: 0…10 (10 = the wrap-round 0) */
function wheelPos(v, k) {
  const unit = 10 ** k
  const whole = Math.floor(v / unit)
  if (k === 0) return ((v % 10) + 10) % 10
  /* a higher wheel moves only during the last unit before the wheel below rolls over */
  const below = ((v % unit) + unit) % unit
  const carry = Math.max(0, below - (unit - 1))
  return (((whole % 10) + 10) % 10) + carry
}

const WHEEL_DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0']

/**
 * A number that rolls like an odometer: down when it drops, up when it rises.
 * `from` (read on mount only) starts it at another value and rolls to `value` once it is on
 * screen. A drop glows green while it rolls, then eases back.
 */
export default function RollingNumber({ value, from = null, prefix = '', suffix = '', className = '' }) {
  const ref = useRef(null)
  const valueRef = useRef(value)
  valueRef.current = value
  const pending = useRef(from != null && from !== value && !reducedMotion())
  const [shown, setShown] = useState(() => (pending.current ? from : value))
  const shownRef = useRef(shown)
  /* while rolling: { v (continuous), digits, dir, lh (px) } */
  const [roll, setRoll] = useState(null)
  const raf = useRef(0)

  const rollTo = (target) => {
    cancelAnimationFrame(raf.current)
    const start = Number(shownRef.current)
    const end = Number(target)
    const settle = () => {
      shownRef.current = target
      setShown(target)
      setRoll(null)
    }
    if (!Number.isFinite(start) || !Number.isFinite(end) || start === end || reducedMotion() || !onScreen(ref.current)) {
      settle()
      return
    }
    const lh = parseFloat(getComputedStyle(ref.current).lineHeight) || ref.current.getBoundingClientRect().height || 20
    const digits = Math.max(String(Math.round(Math.abs(start))).length, String(Math.round(Math.abs(end))).length)
    const dir = end < start ? 'down' : 'up'
    const t0 = performance.now()
    const frame = (now) => {
      const p = Math.min(1, (now - t0) / ROLL_MS)
      if (p >= 1) {
        settle()
        return
      }
      setRoll({ v: start + (end - start) * easeInOutCubic(p), digits, dir, lh })
      raf.current = requestAnimationFrame(frame)
    }
    setRoll({ v: start, digits, dir, lh })
    raf.current = requestAnimationFrame(frame)
  }

  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  /* first roll, once the number is on screen */
  useEffect(() => {
    if (!pending.current || !ref.current) return undefined
    let timer
    const stop = whenVisible(ref.current, () => {
      timer = setTimeout(() => {
        pending.current = false
        rollTo(valueRef.current)
      }, 220)
    })
    return () => {
      stop()
      clearTimeout(timer)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  /* later changes (the switch, a card revealing its pickup price) roll from where it is */
  useLayoutEffect(() => {
    if (!pending.current && value !== shownRef.current) rollTo(value)
  }, [value]) // eslint-disable-line react-hooks/exhaustive-deps

  const dropping = roll?.dir === 'down'
  return (
    <span
      ref={ref}
      className={`rolling-num${dropping ? ' rolling-num--drop' : ''}${className ? ` ${className}` : ''}`}
    >
      <span className="rolling-num-sr">{`${prefix}${value}${suffix}`}</span>
      <span className="rolling-num-digits" aria-hidden="true">
        {prefix}
        {roll
          ? Array.from({ length: roll.digits }, (_, i) => {
              const k = roll.digits - 1 - i
              /* a leading wheel that has rolled down to nothing (1000 → 990) fades out */
              const visible = k === 0 || roll.v >= 10 ** k - 1
              return (
                <span
                  key={k}
                  className="rolling-num-wheel"
                  style={{ height: `${roll.lh}px`, opacity: visible ? 1 : 0 }}
                >
                  <span
                    className="rolling-num-strip"
                    style={{ transform: `translate3d(0, ${-wheelPos(roll.v, k) * roll.lh}px, 0)` }}
                  >
                    {WHEEL_DIGITS.map((d, j) => (
                      <span key={j} style={{ height: `${roll.lh}px`, lineHeight: `${roll.lh}px` }}>
                        {d}
                      </span>
                    ))}
                  </span>
                </span>
              )
            })
          : shown}
        {suffix}
      </span>
    </span>
  )
}
