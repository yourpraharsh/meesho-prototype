/**
 * Main CTAs are never disabled (PM, 22 Dec): a tap on one whose choice is still missing (no
 * size, no payment instrument, an incomplete address) points at that choice instead — it is
 * brought into view, shakes once and its heading turns red for a moment. Colour and motion
 * only (styles in index.css), so nothing on the page changes size.
 */
const NUDGE_MS = 1200

function replay(el, className) {
  if (!el) return
  el.classList.remove(className)
  void el.offsetWidth /* restart the animation on a second tap */
  el.classList.add(className)
  clearTimeout(el.__ctaNudgeTimer)
  el.__ctaNudgeTimer = setTimeout(() => el.classList.remove(className), NUDGE_MS)
}

export function nudgeMissingChoice(target, heading) {
  if (!target) return
  target.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' })
  replay(target, 'cta-nudge')
  replay(heading, 'cta-nudge-heading')
}
