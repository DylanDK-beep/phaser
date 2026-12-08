/**
 * PHASER AUTO SERVICES — booking form controller (browser only).
 * Validates the form, builds the WhatsApp message and opens WhatsApp Click to Chat.
 * No data is stored, logged or sent to any server by this script.
 */
import {
  LIMITS,
  MAX_DAYS_AHEAD,
  SERVICES,
  addDaysISO,
  prepareBooking,
  serviceLabel,
  todayISO,
} from './booking-core.js';

const form = document.getElementById('booking-form');

if (form) init(form);

function init(form) {
  const $ = (sel) => form.querySelector(sel);
  const summary = document.getElementById('booking-errors');
  const summaryList = summary.querySelector('ul');
  const result = document.getElementById('booking-result');
  const preview = document.getElementById('booking-preview');
  const fallback = document.getElementById('booking-fallback');
  const fallbackDefault = fallback.getAttribute('href');
  const copyBtn = document.getElementById('booking-copy');
  const copyStatus = document.getElementById('booking-copy-status');
  const resetBtn = document.getElementById('booking-reset');
  const submitBtn = $('[type="submit"]');
  const preselectNote = document.getElementById('service-preselected');
  const fieldNames = ['fullName', 'phone', 'email', 'make', 'model', 'year', 'registration', 'service', 'date', 'time', 'message', 'consent'];
  let attempted = false;
  let lastSubmit = 0;
  let lastMessage = '';

  // Date limits: today (South African time) up to 12 months ahead.
  const dateInput = $('#date');
  const today = todayISO();
  dateInput.min = today;
  dateInput.max = addDaysISO(today, MAX_DAYS_AHEAD);

  // Preselect service from ?service=slug (only known values are accepted).
  const requested = new URLSearchParams(window.location.search).get('service');
  if (requested && SERVICES.some((s) => s.value === requested)) {
    $('#service').value = requested;
    if (preselectNote) {
      preselectNote.textContent = `Selected service: ${serviceLabel(requested)}. You can change it below.`;
      preselectNote.hidden = false;
    }
  }

  // Character counter for the message
  const msg = $('#message');
  const counter = document.getElementById('message-count');
  const updateCount = () => {
    counter.textContent = `${msg.value.length} / ${LIMITS.message}`;
  };
  msg.addEventListener('input', updateCount);
  updateCount();

  // Registration: upper-case as the user types (cosmetic)
  const reg = $('#registration');
  reg.addEventListener('input', () => {
    const pos = reg.selectionStart;
    reg.value = reg.value.toUpperCase();
    try { reg.setSelectionRange(pos, pos); } catch { /* not supported on some inputs */ }
  });

  const read = () => {
    const fd = new FormData(form);
    const raw = Object.fromEntries(fd.entries());
    raw.consent = $('#consent').checked;
    return raw;
  };

  function showFieldErrors(errors) {
    for (const name of fieldNames) {
      const input = form.elements[name];
      const slot = document.getElementById(`err-${name}`);
      if (!input || !slot) continue;
      const message = errors[name] || '';
      slot.textContent = message;
      if (message) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
  }

  function showSummary(errors) {
    const entries = Object.entries(errors);
    summaryList.replaceChildren(
      ...entries.map(([name, message]) => {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = `#${name}`;
        a.textContent = message; // textContent: never interpreted as HTML
        a.addEventListener('click', (ev) => {
          ev.preventDefault();
          const el = form.elements[name];
          el?.focus();
          el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        });
        li.append(a);
        return li;
      }),
    );
    summary.hidden = entries.length === 0;
  }

  // Live re-validation once the user has tried to submit
  form.addEventListener('input', () => {
    if (!attempted) return;
    const { errors = {} } = prepareBooking(read());
    showFieldErrors(errors);
    if (!Object.keys(errors).length) summary.hidden = true;
  });
  form.addEventListener('change', () => form.dispatchEvent(new Event('input')));

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    attempted = true;
    const raw = read();

    // Honeypot: bots fill hidden fields. Silently ignore.
    if (raw.website) return;

    // Simple client-side throttle against accidental double-taps.
    const now = Date.now();
    if (now - lastSubmit < 3000) return;

    const res = prepareBooking(raw);
    showFieldErrors(res.ok ? {} : res.errors);
    if (!res.ok) {
      result.hidden = true;
      showSummary(res.errors);
      summary.focus();
      return;
    }
    lastSubmit = now;
    summary.hidden = true;
    lastMessage = res.message;

    preview.textContent = res.message;
    fallback.href = res.url;
    copyStatus.textContent = '';
    result.hidden = false;
    submitBtn.disabled = true;
    setTimeout(() => { submitBtn.disabled = false; }, 3000);

    openWhatsApp(res.url);
    result.focus();
  });

  copyBtn?.addEventListener('click', async () => {
    if (!lastMessage) return;
    try {
      await navigator.clipboard.writeText(lastMessage);
      copyStatus.textContent = 'Message copied. You can paste it into WhatsApp.';
    } catch {
      copyStatus.textContent = 'Copying is not available in this browser. Please select the message text above and copy it manually.';
    }
  });

  resetBtn?.addEventListener('click', () => {
    form.reset();
    attempted = false;
    lastMessage = '';
    showFieldErrors({});
    summary.hidden = true;
    result.hidden = true;
    preview.textContent = '';
    fallback.setAttribute('href', fallbackDefault); // drop the personal details from the link
    updateCount();
    if (preselectNote) preselectNote.hidden = true;
    form.elements.fullName.focus();
  });
}

function isMobileDevice() {
  const ua = navigator.userAgent || '';
  return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua));
}

/**
 * Mobile: same-tab navigation hands over to the WhatsApp app (back returns here).
 * Desktop: new tab → WhatsApp Web / WhatsApp Desktop prompt; this page stays open.
 */
function openWhatsApp(url) {
  if (isMobileDevice()) {
    window.location.href = url;
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
