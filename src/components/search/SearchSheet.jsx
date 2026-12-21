import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import SoftKeyboard from './SoftKeyboard'
import { getSuggestions, normalize, POPULAR_SEARCHES } from '../../utils/search'
import { useUiTheme } from '../../utils/uiTheme'
import { LgCamera, LgMic, LgSearch, skinIcon } from '../ios/LiquidIcons'
import './SearchSheet.css'

const SearchIconSot = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
)
const BackIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" width="24" height="24" aria-hidden>
    <path className="glass-chevron" d="M15 18L9 12L15 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <path className="glass-arrow" d="M10 17L5 12L9.99996 7M5 12H19" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
  </svg>
)
const CloseIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" width="24" height="24" aria-hidden>
    <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
)
/* the same mic and camera as the Home search pill */
const MicIconSot = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M12 2a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>
)
/* ↖ fill arrow: a drawn line icon, not the ↖ character (which iOS shows as an emoji) */
const FillArrowIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M17 17 7 7"/><path d="M7 15V7h8"/></svg>
)
const CameraIconSot = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>
)

/* iOS: the Liquid Glass icon set; the suggestion rows' search glyph keeps its 20px slot */
const SearchIcon = skinIcon(LgSearch, SearchIconSot, { style: { margin: -2 } })
const MicIcon = skinIcon(LgMic, MicIconSot)
const CameraIcon = skinIcon(LgCamera, CameraIconSot)

/* a desktop preview has no OS keyboard, so it gets the drawn one; phones raise their own */
const wantsSoftKeyboard = () =>
  typeof window !== 'undefined' && Boolean(window.matchMedia?.('(hover: hover) and (pointer: fine)').matches)

/* the typed part stays regular, the completion is bold (as the store app shows it) */
function Highlight({ text, typed }) {
  const q = normalize(typed)
  if (!q || !text.startsWith(q)) return text
  return (
    <>
      {text.slice(0, q.length)}
      <b>{text.slice(q.length)}</b>
    </>
  )
}

/**
 * Full-screen search: the field with the keyboard up, popular searches before anything is
 * typed, autocomplete suggestions as soon as something is. Always mounted (hidden) so
 * `open()` can focus the field inside the tap itself — the only way iOS Safari raises its
 * keyboard. Submitting a term (Enter, the keyboard's search key, a suggestion) closes the
 * sheet and hands the term to `onSubmit`.
 */
const SearchSheet = forwardRef(function SearchSheet({ onSubmit, placeholder }, ref) {
  const [theme] = useUiTheme()
  const isIos = theme === 'ios'
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [softKeyboard] = useState(wantsSoftKeyboard)
  const rootRef = useRef(null)
  const inputRef = useRef(null)
  /* where focus goes back to on close (not a read-only trigger: refocusing it would reopen) */
  const returnFocusRef = useRef(null)

  const close = () => {
    setOpen(false)
    inputRef.current?.blur()
    const back = returnFocusRef.current
    returnFocusRef.current = null
    if (back?.isConnected) back.focus({ preventScroll: true })
  }
  useImperativeHandle(ref, () => ({
    open(initial = '') {
      const active = document.activeElement
      returnFocusRef.current = active && active !== document.body && !active.readOnly ? active : null
      setDraft(initial)
      setOpen(true)
      inputRef.current?.focus({ preventScroll: true })
    },
    close,
  }))

  /* the page underneath must not scroll while the sheet is up: only a list that can scroll
     takes the wheel / drag; anywhere else it stops at the sheet */
  useEffect(() => {
    const el = rootRef.current
    if (!open || !el) return undefined
    const block = (e) => {
      const list = e.target.closest?.('.search-sheet-body')
      if (!list || list.scrollHeight <= list.clientHeight) e.preventDefault()
    }
    el.addEventListener('wheel', block, { passive: false })
    el.addEventListener('touchmove', block, { passive: false })
    return () => {
      el.removeEventListener('wheel', block)
      el.removeEventListener('touchmove', block)
    }
  }, [open])

  const submit = (term) => {
    const q = term.trim()
    if (!q) return
    close()
    onSubmit(q)
  }

  /* voice search from the sheet's mic, as on Home: the words land in the field as they are
     heard, and the search runs on the final phrase */
  const [listening, setListening] = useState(false)
  const recognitionRef = useRef(null)
  const startVoice = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) return
    if (listening) {
      recognitionRef.current?.stop()
      return
    }
    const rec = new SpeechRecognition()
    rec.lang = 'en-IN'
    rec.interimResults = true
    rec.maxAlternatives = 1
    recognitionRef.current = rec
    setListening(true)
    rec.onresult = (e) => {
      let interim = ''
      let final = ''
      for (const result of e.results) {
        if (result.isFinal) final += result[0].transcript
        else interim += result[0].transcript
      }
      setDraft(final || interim)
      if (final) {
        setListening(false)
        submit(final)
      }
    }
    rec.onend = () => setListening(false)
    rec.onerror = () => setListening(false)
    rec.start()
  }
  useEffect(() => () => recognitionRef.current?.stop(), [])

  const suggestions = useMemo(() => getSuggestions(draft), [draft])
  /* symbols alone ("-", "!!") normalise to nothing: keep showing popular searches */
  const typed = normalize(draft).length > 0

  const back = (
    <button type="button" className={isIos ? 'home-search-back' : 'search-sheet-back'} aria-label="Back" tabIndex={open ? 0 : -1} onMouseDown={(e) => e.preventDefault()} onClick={close}>
      <BackIcon />
    </button>
  )

  return (
    <div ref={rootRef} className={`search-sheet${open ? ' search-sheet--open' : ''}`} role="dialog" aria-modal="true" aria-label="Search" aria-hidden={!open}>
      <form
        className="search-sheet-bar"
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          submit(draft)
        }}
      >
        {!isIos && back}
        <div className="home-search search-sheet-field">
          {isIos && back}
          <input
            ref={inputRef}
            className="home-search-input"
            type="search"
            enterKeyHint="search"
            inputMode="search"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            tabIndex={open ? 0 : -1}
            placeholder={placeholder ?? (isIos ? 'Search for ‘Kurtis’' : "Search for 'kurtis'")}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') close()
            }}
            aria-label="Search products"
          />
          {open && draft.length > 0 && (
            <button type="button" className="home-search-icon-btn search-sheet-clear" aria-label="Clear" onMouseDown={(e) => e.preventDefault()} onClick={() => setDraft('')}>
              <CloseIcon />
            </button>
          )}
          {/* mic and camera right of the ×, as in the Home search pill */}
          <button
            type="button"
            className={`home-search-icon-btn${listening ? ' home-search-icon-btn--listening' : ''}`}
            aria-label={listening ? 'Stop listening' : 'Voice search'}
            tabIndex={open ? 0 : -1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={startVoice}
          >
            <MicIcon />
          </button>
          <button type="button" className="home-search-icon-btn" aria-label="Camera search" tabIndex={open ? 0 : -1} onMouseDown={(e) => e.preventDefault()}>
            <CameraIcon />
          </button>
        </div>
      </form>

      {/* closed, the sheet renders no controls at all, so nothing invisible is ever tabbable */}
      <div className="search-sheet-body">
        {!open ? null : typed ? (
          <ul className="search-suggest" aria-label="Suggestions">
            {suggestions.map((s) => (
              <li key={s} className="search-suggest-row">
                <button type="button" className="search-suggest-main" onMouseDown={(e) => e.preventDefault()} onClick={() => submit(s)}>
                  <SearchIcon />
                  <span className="search-suggest-text"><Highlight text={s} typed={draft} /></span>
                </button>
                {/* ↖ puts the suggestion in the field to keep typing (store-app pattern) */}
                <button type="button" className="search-suggest-fill" aria-label={`Edit ${s}`} onMouseDown={(e) => e.preventDefault()} onClick={() => setDraft(`${s} `)}>
                  <FillArrowIcon />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <section className="search-popular">
            <h2 className="search-popular-title">Popular searches</h2>
            <div className="search-popular-chips">
              {POPULAR_SEARCHES.map((p) => (
                <button key={p} type="button" className="search-popular-chip" onMouseDown={(e) => e.preventDefault()} onClick={() => submit(p)}>
                  {p}
                </button>
              ))}
            </div>
          </section>
        )}
      </div>

      {open && softKeyboard && (
        <div className="search-sheet-kb">
          <SoftKeyboard
            skin={isIos ? 'ios' : 'android'}
            onInput={(ch) => setDraft((d) => d + ch)}
            onBackspace={() => setDraft((d) => d.slice(0, -1))}
            onEnter={() => submit(draft)}
          />
        </div>
      )}
    </div>
  )
})

export default SearchSheet
