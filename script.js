const toggle = document.querySelector('.menu-toggle');
const links = document.getElementById('primary-links');
const narrow = matchMedia('(max-width: 40rem)');
const nav = document.querySelector('nav');

function syncAnchorOffset() {
  // Navigation can wrap at larger text sizes; preserve space above anchor targets.
  const height = nav.getBoundingClientRect().height;
  if (Number.isFinite(height) && height > 0) {
    document.documentElement.style.setProperty('--nav-height', `${Math.ceil(height)}px`);
  }
}

function setOpen(open) {
  toggle.setAttribute('aria-expanded', String(open));
  links.hidden = narrow.matches && !open;
  // Measure before the native anchor jump, not just on the next resize callback.
  syncAnchorOffset();
}

function syncLayout() {
  const active = document.activeElement;
  toggle.hidden = !narrow.matches;
  setOpen(!narrow.matches);
  // Keep keyboard focus visible when responsive layout hides an active control.
  if (narrow.matches && links.contains(active)) toggle.focus({ preventScroll: true });
  else if (!narrow.matches && active === toggle) links.querySelector('a')?.focus({ preventScroll: true });
}

toggle.addEventListener('click', () => {
  const opening = toggle.getAttribute('aria-expanded') !== 'true';
  // Pointer activation may not focus the button (for example, on Safari).
  // If a link still owns focus, do not leave it in the newly hidden disclosure.
  const restoreFocus = !opening && narrow.matches && links.contains(document.activeElement);
  setOpen(opening);
  if (restoreFocus) toggle.focus({ preventScroll: true });
});
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || !narrow.matches) return;
  // Optional disclosure shortcuts augment ordinary Tab navigation.
  if (event.target === toggle && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
    const items = Array.from(links.querySelectorAll('a[href]'));
    const item = event.key === 'ArrowDown' ? items[0] : items.at(-1);
    if (!item) return;
    event.preventDefault();
    setOpen(true);
    item.focus();
    return;
  }
  if (!links.hidden && links.contains(event.target) &&
      ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
    const items = Array.from(links.querySelectorAll('a[href]'));
    const index = items.indexOf(event.target);
    if (index < 0) return;
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 :
      (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    event.preventDefault();
    items[next].focus();
    return;
  }
  if (event.key !== 'Escape' || links.hidden) return;
  const target = event.target ?? document.activeElement;
  // Pointer activation can open a disclosure without moving keyboard focus.
  // Dismiss it, but do not suppress Escape or steal focus from another control.
  const fromDisclosure = target === toggle || links.contains(target);
  if (fromDisclosure) event.preventDefault();
  setOpen(false);
  if (fromDisclosure) toggle.focus({ preventScroll: true });
});
function hasNativeGesture(event) {
  return event.defaultPrevented || (event.button != null && event.button !== 0) ||
    event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
}

function getAnchorTarget(event) {
  if (hasNativeGesture(event)) return null;
  const anchor = event.target.closest?.('a[href]');
  if (!anchor) return null;
  const href = anchor.getAttribute('href');
  const browsingTarget = anchor.getAttribute('target');
  if (!href?.startsWith('#') || href.length < 2 || anchor.hasAttribute('download') || (browsingTarget && browsingTarget.toLowerCase() !== '_self')) return null;
  let id;
  try { id = decodeURIComponent(href.slice(1)); } catch { return null; }
  const target = document.getElementById(id);
  return target?.focus ? target : null;
}

links.addEventListener('click', event => {
  const target = getAnchorTarget(event);
  // Do not collapse the menu for an anchor that does not actually resolve.
  if (!target) return;
  if (narrow.matches) setOpen(false);
  // Move keyboard focus to selected content at either viewport size.
  target.focus({ preventScroll: true });
});
document.addEventListener('click', event => {
  if (toggle.contains(event.target) || links.contains(event.target) || hasNativeGesture(event)) return;
  const target = getAnchorTarget(event);
  const closing = narrow.matches && !links.hidden;
  const focusedInside = closing && links.contains(document.activeElement);
  if (closing) setOpen(false);
  // The brand and skip link also navigate in-page, including when the
  // disclosure is already closed or navigation is on a wide screen.
  if (target) target.focus({ preventScroll: true });
  else if (focusedInside) toggle.focus({ preventScroll: true });
});
// A non-modal disclosure should close when Tab moves focus elsewhere.
document.addEventListener('focusin', event => {
  if (!narrow.matches || links.hidden || toggle.contains(event.target) || links.contains(event.target)) return;
  setOpen(false);
});
narrow.addEventListener('change', syncLayout);
syncLayout();
if (typeof ResizeObserver === 'function') {
  new ResizeObserver(syncAnchorOffset).observe(nav);
} else {
  window.addEventListener('resize', syncAnchorOffset);
}

function syncCurrentSection() {
  let current = window.location.hash || '#page1';
  try { current = decodeURIComponent(current); } catch { current = null; }
  for (const anchor of links.querySelectorAll('a[href]')) {
    let href = anchor.getAttribute('href');
    try { href = decodeURIComponent(href); } catch { href = null; }
    if (href !== null && current !== null && href === current && href.startsWith('#') && document.getElementById(href.slice(1))) anchor.setAttribute('aria-current', 'location');
    else anchor.removeAttribute('aria-current');
  }
}
window.addEventListener('hashchange', () => {
  syncCurrentSection();
  if (!narrow.matches || links.hidden) return;
  const focusedInside = links.contains(document.activeElement);
  setOpen(false);
  if (focusedInside) toggle.focus({ preventScroll: true });
});
syncCurrentSection();
