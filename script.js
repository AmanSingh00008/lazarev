const toggle = document.querySelector('.menu-toggle');
const links = document.getElementById('primary-links');
const narrow = matchMedia('(max-width: 40rem)');

function setOpen(open) {
  toggle.setAttribute('aria-expanded', String(open));
  links.hidden = narrow.matches && !open;
}

function syncLayout() {
  toggle.hidden = !narrow.matches;
  setOpen(!narrow.matches);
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
narrow.addEventListener('change', syncLayout);
syncLayout();
