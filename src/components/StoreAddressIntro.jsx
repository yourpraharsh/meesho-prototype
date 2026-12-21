import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { addressIntroDueOnLoad, holdFeedReveal, markOverlaySeen, playStoreDiscountOverlay } from '../utils/feedPrice'
import { publicUrl } from '../utils/publicUrl'
import './StoreAddressIntro.css'

/* beats (ms): the card pops in (0–0.45s) and holds, then morphs into the "Delivering to" strip
   (FLY_MS); the strip takes over with the store and its glow, and a beat later the store-discount
   drop plays (StoreDiscountOverlay) before the prices roll */
const FLY_AT = 1500
const FLY_MS = 720
const OVERLAY_AFTER_LAND = 900
const EASE = 'cubic-bezier(0.65, 0, 0.35, 1)'

/* the review page's demo storefront, for a store without a photo (or one that fails to load) */
const DEMO_STORE_PHOTO = publicUrl('/stores/demo-store.png')

const reducedMotion = () =>
  typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

/**
 * Feed version 'address' (Pickup regulars, Home's first show in a tab): their shop's address comes
 * up as a card, then flies into the "Delivering to" strip (onLand swaps the strip to the store),
 * then the store-discount drop plays and the prices roll.
 */
export default function StoreAddressIntro({ store, onLand }) {
  /* null (nothing) → 'show' (card centred) → 'fly' (morphing into the strip) → 'land' */
  const [phase, setPhase] = useState(null)
  const cardRef = useRef(null)
  const fullRef = useRef(null)
  /* the card's box as it sat centred, taken just before it starts to fly */
  const fromRef = useRef(null)
  const onLandRef = useRef(onLand)
  useEffect(() => {
    onLandRef.current = onLand
  }, [onLand])

  /* due on load: shut the price gate before the first paint (cards hold today's price) */
  useLayoutEffect(() => {
    if (!store || !addressIntroDueOnLoad()) return
    markOverlaySeen()
    if (reducedMotion()) {
      onLandRef.current?.()
      playStoreDiscountOverlay()
      return
    }
    holdFeedReveal(5000)
    setPhase('show')
  }, [store])

  useEffect(() => {
    if (phase !== 'show') return undefined
    const fly = setTimeout(() => {
      /* pin the card where it is (fixed, its own size) before the fly styles take its content out
         of the flow, so the morph starts from the real box */
      const card = cardRef.current
      if (card) {
        const from = card.getBoundingClientRect()
        fromRef.current = from
        if (fullRef.current) fullRef.current.style.width = `${from.width}px`
        Object.assign(card.style, {
          position: 'fixed',
          margin: '0',
          top: `${from.top}px`,
          left: `${from.left}px`,
          width: `${from.width}px`,
          height: `${from.height}px`,
        })
      }
      setPhase('fly')
    }, FLY_AT)
    return () => clearTimeout(fly)
  }, [phase])

  /* the card's box morphs onto the strip's box (where it is right now); off screen, it just fades */
  useLayoutEffect(() => {
    if (phase !== 'fly' || !cardRef.current) return undefined
    const card = cardRef.current
    const from = fromRef.current ?? card.getBoundingClientRect()
    const to = document.querySelector('.home-location')?.getBoundingClientRect()
    const onScreen = to && to.height > 0 && to.bottom > 0 && to.top < window.innerHeight
    let anim
    if (onScreen) {
      anim = card.animate(
        [
          { top: `${from.top}px`, left: `${from.left}px`, width: `${from.width}px`, height: `${from.height}px`, borderRadius: '20px' },
          { top: `${to.top}px`, left: `${to.left}px`, width: `${to.width}px`, height: `${to.height}px`, borderRadius: '0px' },
        ],
        { duration: FLY_MS, easing: EASE, fill: 'forwards' },
      )
    } else {
      anim = card.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(0.92)' }], {
        duration: 320,
        easing: EASE,
        fill: 'forwards',
      })
    }
    anim.onfinish = () => {
      /* keep the landed box when the effect is cleaned up on the next phase */
      anim.commitStyles?.()
      setPhase('land')
    }
    return () => {
      anim.onfinish = null
      anim.cancel()
    }
  }, [phase])

  /* landed: the strip takes over (store + glow); then the store-discount drop */
  useEffect(() => {
    if (phase !== 'land') return undefined
    onLandRef.current?.()
    const next = setTimeout(() => {
      setPhase(null)
      playStoreDiscountOverlay()
    }, OVERLAY_AFTER_LAND)
    return () => clearTimeout(next)
  }, [phase])

  if (!phase || !store) return null
  /* pincode stores carry their kind (Grocery Store…) as `landmark` */
  const meta = [store.landmark, store.walk].filter(Boolean).join(' · ')
  /* the Meesho Store "m" tile, as on the strip it lands on */
  const glyph = { '--store-icon': `url("${publicUrl('/badges/m-store-icon.svg')}")` }
  return (
    <div className={`sai sai--${phase}`} role="status">
      <span className="sai-sr">{`Delivering to ${store.name}`}</span>
      <div className="sai-scrim" aria-hidden="true" />
      <div ref={cardRef} className="sai-card" aria-hidden="true">
        <div ref={fullRef} className="sai-card-full">
          <span className="sai-card-photo">
            <img
              src={store.photo || DEMO_STORE_PHOTO}
              alt=""
              onError={(e) => {
                if (!e.currentTarget.src.endsWith(DEMO_STORE_PHOTO)) e.currentTarget.src = DEMO_STORE_PHOTO
              }}
            />
          </span>
          <span className="sai-card-eyebrow">
            <span className="sai-card-eyebrow-glyph" style={glyph} />
            Delivering to
          </span>
          <span className="sai-card-name">{store.name}</span>
          {meta && <span className="sai-card-meta">{meta}</span>}
        </div>
        {/* what it turns into: the strip's own line */}
        <div className="sai-card-mini">
          <span className="sai-card-mini-glyph" style={glyph} />
          <span className="sai-card-mini-text">
            Delivering to <strong>{store.name}</strong>
          </span>
        </div>
      </div>
    </div>
  )
}
