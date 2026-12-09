import { useEffect, useState } from 'react'
import './SwapText.css'

const OUT_MS = 520

/** Text that changes with a smart-animate swap: the old line slides up and out as the new one
 *  slides up into its place (ease-in-out). Used for Home's "Delivering to …". */
export default function SwapText({ text, className = '' }) {
  const [items, setItems] = useState(() => [{ text, key: 0, state: 'still' }])

  useEffect(() => {
    let timer
    setItems((prev) => {
      const current = prev[prev.length - 1]
      if (current.text === text) return prev
      timer = setTimeout(() => setItems((list) => list.filter((it) => it.state !== 'out')), OUT_MS)
      return [
        { ...current, state: 'out' },
        { text, key: current.key + 1, state: 'in' },
      ]
    })
    return () => clearTimeout(timer)
  }, [text])

  return (
    <span className={`swap-text${className ? ` ${className}` : ''}`}>
      {items.map((it) => (
        <span
          key={it.key}
          className={`swap-text-item swap-text-item--${it.state}`}
          aria-hidden={it.state === 'out' ? true : undefined}
        >
          {it.text}
        </span>
      ))}
    </span>
  )
}
