const toggle = document.querySelector('.menu-toggle');
const links = document.getElementById('primary-links');
const narrow = matchMedia('(max-width: 40rem)');

function setOpen(open) {
  toggle.setAttribute('aria-expanded', String(open));
  links.hidden = narrow.matches && !open;
}

function syncLayout() {
  const active = document.activeElement;
  toggle.hidden = !narrow.matches;
  setOpen(!narrow.matches);
  // Keep keyboard focus visible when responsive layout hides an active control.
  if (narrow.matches && links.contains(active)) toggle.focus({ preventScroll: true });
  else if (!narrow.matches && active === toggle) links.querySelector('a')?.focus({ preventScroll: true });
}

toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !narrow.matches || links.hidden) return;
  setOpen(false);
  toggle.focus();
});
links.addEventListener('click', event => {
  const anchor = event.target.closest('a[href]');
  if (!narrow.matches || !anchor || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const href = anchor.getAttribute('href');
  if (!href?.startsWith('#')) return;
  const target = document.getElementById(href.slice(1));
  setOpen(false);
  // Move keyboard focus to the content the visitor selected, not back to the menu.
  if (target?.focus) target.focus({ preventScroll: true });
  else toggle.focus({ preventScroll: true });
});
document.addEventListener('click', event => {
  if (!narrow.matches || links.hidden || toggle.contains(event.target) || links.contains(event.target)) return;
  const focusedInside = links.contains(document.activeElement);
  setOpen(false);
  if (focusedInside) toggle.focus({ preventScroll: true });
});
// A non-modal disclosure should close when Tab moves focus elsewhere.
document.addEventListener('focusin', event => {
  if (!narrow.matches || links.hidden || toggle.contains(event.target) || links.contains(event.target)) return;
  setOpen(false);
});
narrow.addEventListener('change', syncLayout);
syncLayout();

function syncCurrentSection() {
  const current = window.location.hash || '#page1';
  for (const anchor of links.querySelectorAll('a[href]')) {
    if (anchor.getAttribute('href') === current) anchor.setAttribute('aria-current', 'location');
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
