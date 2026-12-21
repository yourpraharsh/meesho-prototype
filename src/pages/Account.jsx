import { useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { useWishlist } from '../context/WishlistContext'
import { getPriceDrops } from '../utils/retained'
import { daysLeftLabel, getMonthlyOrders } from '../components/review/monthlyOrders'
import stampIcon from '../assets/review-sot/check-on.svg'
import CartBadge, { cartAriaLabel } from '../components/cart/CartBadge'
import SearchSheet from '../components/search/SearchSheet'
import { HeartFilledIcon } from '../components/ProductCard'
import { useRailActions } from '../context/RailContext'
import { WishlistDrawer } from './Home'
import { LgCart, LgSearch, skinIcon } from '../components/ios/LiquidIcons'
/* Visual Library icons (yjtiUIeUX7iqKQG2NOYbHZ); Pay Later, Loans and Share recoloured */
import notificationIcon from '../assets/account/notification.svg'
import phoneIcon from '../assets/account/phone.svg'
import payLaterIcon from '../assets/account/pay-later.svg'
import loansIcon from '../assets/account/loans.svg'
import upiIcon from '../assets/account/upi.svg'
import cardIcon from '../assets/account/card.svg'
import languageIcon from '../assets/account/language.svg'
import shareIcon from '../assets/account/share-jamun.svg'
import './Account.css'

const AVATAR = 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=160'

const BackIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" width="24" height="24" aria-hidden>
    <path className="glass-chevron" d="M15 18L9 12L15 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <path className="glass-arrow" d="M10 17L5 12L9.99996 7M5 12H19" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
  </svg>
)
const SearchIconSot = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.8-3.8" strokeLinecap="round" />
  </svg>
)
const CartIconSot = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
    <circle cx="9" cy="21" r="1" />
    <circle cx="20" cy="21" r="1" />
    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
/* iOS: the Liquid Glass icon set */
const SearchIcon = skinIcon(LgSearch, SearchIconSot)
const CartIcon = skinIcon(LgCart, CartIconSot)
const ChevronIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
    <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
/* no library icon for these two: a two-tone flame (Creator Club) and gift (Refer & Earn) */
const FlameIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <path d="M12.6 2.2c.4 2.6-.8 4.2-2.3 5.7C8.5 9.7 6 11.6 6 15.2 6 18.9 8.7 22 12 22s6-2.8 6-6.6c0-2.7-1.3-4.4-2.4-5.6-.2 1.3-.8 2.3-1.8 2.8.4-3.8-.6-8-1.2-10.4Z" fill="#F15A3A" />
    <path d="M12.3 12.4c.1 1.5-.6 2.3-1.3 3-.8.8-1.6 1.6-1.6 3 0 1.8 1.2 3.2 2.7 3.2s2.7-1.3 2.7-3.1c0-1.9-1.2-3.4-2.5-6.1Z" fill="#FFB640" />
  </svg>
)
const GiftIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <rect x="3" y="11" width="18" height="11" rx="2" fill="#90B1FB" />
    <rect x="2" y="7.5" width="20" height="4.5" rx="1.5" fill="#3A66CF" />
    <rect x="10.6" y="7.5" width="2.8" height="14.5" fill="#3A66CF" />
    <path d="M12 7.5C10.7 4.6 8.9 3.2 7.6 3.6c-1.2.4-1.2 2.3.4 3.1.9.5 2.4.8 4 .8Zm0 0c1.3-2.9 3.1-4.3 4.4-3.9 1.2.4 1.2 2.3-.4 3.1-.9.5-2.4.8-4 .8Z" fill="none" stroke="#3A66CF" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
)

const SLOT_LABELS = ['Welcome', 'Order 2', 'Order 3', 'Order 4']

/** Retained: this month's order card. Slot 1 is the welcome stamp, one more per order; the
 *  last empty slot shows the reward gift. */
function MonthlyOrdersCard({ monthly }) {
  const { done, goal, left, unlocked, daysLeft, reward } = monthly
  return (
    <section className="acc-monthly" aria-label="Your monthly orders">
      <div className="acc-monthly-head">
        <h2 className="acc-monthly-title">Your monthly orders</h2>
        <span className="acc-monthly-count">
          {done} of {goal}
        </span>
      </div>
      <p className="acc-monthly-sub">{daysLeftLabel(daysLeft)} · New card every month</p>
      <ol className="acc-monthly-slots">
        {Array.from({ length: goal }, (_, i) => {
          const filled = i < done
          return (
            <li key={i} className={`acc-monthly-slot${filled ? ' acc-monthly-slot--filled' : ''}`}>
              <span className="acc-monthly-stamp" aria-hidden>
                {filled ? <img src={stampIcon} alt="" /> : i === goal - 1 ? <GiftIcon /> : null}
              </span>
              <span className="acc-monthly-slot-label">{SLOT_LABELS[i] ?? `Order ${i + 1}`}</span>
            </li>
          )
        })}
      </ol>
      <div className={`acc-monthly-reward${unlocked ? ' acc-monthly-reward--unlocked' : ''}`}>
        <span className="acc-monthly-reward-icon" aria-hidden>
          <GiftIcon />
        </span>
        <span className="acc-monthly-reward-text">
          <span className="acc-monthly-reward-lead">
            {unlocked ? 'Reward unlocked!' : `${left} more ${left === 1 ? 'order unlocks' : 'orders unlock'}`}
          </span>
          {reward}
        </span>
      </div>
    </section>
  )
}

/**
 * Account (opens from the profile picture on Home) — Meesho's Account screen: Creator Club
 * banner, notifications switch, profile row, Help Centre · Refer & Earn, then My Payments
 * and My Activity lists. Only the cart, search, back and Wishlisted Products do anything;
 * the rest are visual (prototype).
 */
export default function Account() {
  const navigate = useNavigate()
  const location = useLocation()
  const returnTo = location.state?.returnTo ?? '/'
  const { count: cartCount } = useCart()
  const { wishlistIds } = useWishlist()
  /* retained only (both are null / [] for a new shopper) */
  const [monthly] = useState(getMonthlyOrders)
  const priceDrops = getPriceDrops(wishlistIds).length
  const [notify, setNotify] = useState(false)
  const [wishlistOpen, setWishlistOpen] = useState(false)
  const sheetRef = useRef(null)

  const goBack = () => navigate(returnTo)
  const goToCart = () => navigate('/cart', { state: { returnTo: location.pathname } })
  const openSearch = () => sheetRef.current?.open('')

  /* iPhone Duo with the rail: back, search and cart live in the rail */
  useRailActions([
    { id: 'back', icon: 'back', label: 'Back', onClick: goBack },
    { id: 'search', icon: 'search', label: 'Search', onClick: openSearch },
    { id: 'cart', icon: 'cart', label: 'Cart', badge: cartCount, onClick: goToCart },
  ])

  const payments = [
    { id: 'pay-later', icon: payLaterIcon, label: 'Meesho Pay Later', tag: 'Pay Later', tagTone: 'jamun' },
    { id: 'loans', icon: loansIcon, label: 'Meesho Loans', tag: 'New', tagTone: 'blue' },
    { id: 'bank', icon: upiIcon, label: 'My Bank & UPI Details' },
    { id: 'refund', icon: cardIcon, label: 'Payment & Refund' },
  ]
  const activity = [
    { id: 'language', icon: languageIcon, label: 'Change language' },
    {
      id: 'wishlist',
      heart: true,
      label: 'Wishlisted Products',
      note: priceDrops > 0 ? `${priceDrops} price ${priceDrops === 1 ? 'drop' : 'drops'}` : null,
      onClick: () => setWishlistOpen(true),
    },
    { id: 'shared', icon: shareIcon, iconTint: true, label: 'My Shared Products' },
  ]
  const row = (item) => (
    <li key={item.id}>
      <button type="button" className="acc-row" onClick={item.onClick}>
        <span className={`acc-row-icon${item.iconTint ? ' acc-row-icon--tint' : ''}`} aria-hidden>
          {item.heart ? <HeartFilledIcon /> : <img src={item.icon} alt="" />}
        </span>
        <span className="acc-row-label">
          {item.label}
          {item.note && <span className="acc-row-note"> · {item.note}</span>}
        </span>
        {item.tag &&<span className={`acc-tag acc-tag--${item.tagTone}`}>{item.tag}</span>}
      </button>
    </li>
  )

  return (
    <div className="acc">
      <header className="acc-header">
        <button type="button" className="acc-back" aria-label="Back" onClick={goBack}>
          <BackIcon />
        </button>
        <h1 className="acc-title">Account</h1>
        <div className="acc-actions">
          <button type="button" aria-label="Search" onClick={openSearch}>
            <SearchIcon />
          </button>
          <button type="button" className="cart-badge-host" aria-label={cartAriaLabel(cartCount)} onClick={goToCart}>
            <CartIcon />
            <CartBadge count={cartCount} />
          </button>
        </div>
      </header>

      <section className="acc-creator" aria-label="Meesho Creator Club">
        <span className="acc-creator-icon"><FlameIcon /></span>
        <span className="acc-creator-label">Meesho Creator Club</span>
        <button type="button" className="acc-creator-open">Open</button>
      </section>

      <div className="acc-notify">
        <img className="acc-notify-icon" src={notificationIcon} alt="" />
        <div className="acc-notify-text">
          <span className="acc-notify-title">Enable Notifications</span>
          <span className="acc-notify-sub">Do not miss out on the latest offers, price drops and order tracking updates.</span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={notify}
          aria-label="Enable notifications"
          className={`acc-switch${notify ? ' acc-switch--on' : ''}`}
          onClick={() => setNotify((v) => !v)}
        >
          <span className="acc-switch-knob" />
        </button>
      </div>

      <button type="button" className="acc-profile">
        <img className="acc-profile-avatar" src={AVATAR} alt="" />
        <span className="acc-profile-name">Meesho User</span>
        <span className="acc-profile-chevron"><ChevronIcon /></span>
      </button>

      <div className="acc-tiles">
        <button type="button" className="acc-tile">
          <img className="acc-tile-icon" src={phoneIcon} alt="" />
          Help Centre
        </button>
        <button type="button" className="acc-tile">
          <span className="acc-tile-icon"><GiftIcon /></span>
          Refer &amp; Earn
        </button>
      </div>

      {monthly && <MonthlyOrdersCard monthly={monthly} />}

      <section className="acc-group">
        <h2 className="acc-group-title">My Payments</h2>
        <ul className="acc-list">{payments.map(row)}</ul>
      </section>

      <section className="acc-group">
        <h2 className="acc-group-title">My Activity</h2>
        <ul className="acc-list">{activity.map(row)}</ul>
      </section>

      <SearchSheet ref={sheetRef} onSubmit={(term) => navigate(`/search?q=${encodeURIComponent(term)}`)} />
      {wishlistOpen && <WishlistDrawer returnTo={location.pathname} onClose={() => setWishlistOpen(false)} />}
    </div>
  )
}
