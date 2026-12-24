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
  if (narrow.matches && event.target.closest('a')) {
    setOpen(false);
    toggle.focus({ preventScroll: true });
  }
});
document.addEventListener('click', event => {
  if (!narrow.matches || links.hidden || toggle.contains(event.target) || links.contains(event.target)) return;
  const focusedInside = links.contains(document.activeElement);
  setOpen(false);
  if (focusedInside) toggle.focus({ preventScroll: true });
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
window.addEventListener('hashchange', syncCurrentSection);
syncCurrentSection();
