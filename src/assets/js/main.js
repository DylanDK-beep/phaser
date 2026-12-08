/**
 * PHASER AUTO SERVICES — site-wide behaviour.
 * - Mobile navigation
 * - Consent-based Google Maps loading (nothing from Google loads until the visitor asks)
 * - Map preference controls on the Cookie Policy page
 * - Lazy-loads the booking form controller where needed
 */
document.documentElement.classList.add('js');

const MAP_KEY = 'phaser:maps-consent';
const storage = {
  get(k) { try { return window.localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { window.localStorage.setItem(k, v); } catch { /* storage unavailable */ } },
  remove(k) { try { window.localStorage.removeItem(k); } catch { /* storage unavailable */ } },
};

/* ---------------- Navigation ---------------- */
const toggle = document.querySelector('[data-nav-toggle]');
const nav = document.querySelector('[data-nav]');
if (toggle && nav) {
  const setOpen = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
  };
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      setOpen(false);
      toggle.focus();
    }
  });
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
  window.matchMedia('(min-width: 901px)').addEventListener('change', (e) => { if (e.matches) setOpen(false); });
}

/* ---------------- Google Maps (consent first) ---------------- */
function loadMap(container) {
  const src = container.dataset.mapSrc;
  if (!src || !src.startsWith('https://www.google.com/maps')) return;
  const iframe = document.createElement('iframe');
  iframe.src = src;
  iframe.title = 'Map showing the location of PHASER AUTO SERVICES, Naledi Industrial Park, Sasolburg';
  iframe.loading = 'lazy';
  iframe.referrerPolicy = 'strict-origin-when-cross-origin';
  iframe.setAttribute('allowfullscreen', '');
  container.replaceChildren(iframe);
}

const maps = document.querySelectorAll('[data-map]');
const mapsGranted = storage.get(MAP_KEY) === 'granted';
maps.forEach((container) => {
  if (mapsGranted) { loadMap(container); return; }
  const btn = container.querySelector('[data-map-load]');
  const remember = container.querySelector('[data-map-remember]');
  btn?.addEventListener('click', () => {
    if (remember?.checked) storage.set(MAP_KEY, 'granted');
    loadMap(container);
  });
});

/* ---------------- Preferences panel (Cookie Policy page) ---------------- */
const pref = document.querySelector('[data-pref-maps]');
if (pref) {
  const status = pref.querySelector('[data-pref-status]');
  const allow = pref.querySelector('[data-pref-allow]');
  const revoke = pref.querySelector('[data-pref-revoke]');
  const note = document.querySelector('[data-pref-note]');
  const render = () => {
    const on = storage.get(MAP_KEY) === 'granted';
    status.textContent = on ? 'Always load' : 'Ask each time';
    status.classList.toggle('pref-status--on', on);
    allow.hidden = on;
    revoke.hidden = !on;
  };
  allow.addEventListener('click', () => { storage.set(MAP_KEY, 'granted'); render(); note.textContent = 'Saved: Google Maps will load automatically on this device.'; });
  revoke.addEventListener('click', () => { storage.remove(MAP_KEY); render(); note.textContent = 'Saved: we will ask before loading Google Maps.'; });
  render();
}

/* ---------------- Booking form ---------------- */
if (document.getElementById('booking-form')) {
  import('./booking.js');
}
