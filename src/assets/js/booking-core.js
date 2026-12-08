/**
 * PHASER AUTO SERVICES — WhatsApp booking core.
 *
 * Pure functions (no DOM access) so they can be unit-tested in Node:
 * input normalisation, validation, WhatsApp message formatting and the
 * Click-to-Chat URL. Nothing here stores or transmits personal information;
 * the customer sends the message themselves from WhatsApp.
 */

export const WHATSAPP_NUMBER = '27825577283';
export const TIME_ZONE = 'Africa/Johannesburg';
export const MAX_DAYS_AHEAD = 365;

export const SERVICES = Object.freeze([
  { value: 'vehicle-servicing', label: 'Vehicle Servicing' },
  { value: 'suspension-repairs', label: 'Suspension Repairs & Replacements' },
  { value: 'advanced-diagnostics', label: 'Advanced Diagnostics & Fault Finding' },
  { value: 'clutch-kit-replacements', label: 'Clutch Kit Replacements' },
  { value: 'general-mechanical-repairs', label: 'General Mechanical Repairs & Maintenance' },
  { value: 'full-vehicle-diagnostics', label: 'Full Vehicle Diagnostics' },
  { value: '101-point-safety-check', label: '101-Point Safety Check' },
  { value: 'other', label: 'Other' },
]);

export const LIMITS = Object.freeze({
  fullName: 80,
  phone: 20,
  email: 254,
  make: 40,
  model: 40,
  registration: 12,
  message: 1000,
});

export const serviceLabel = (value) => SERVICES.find((s) => s.value === value)?.label ?? '';

/* --------------------------------------------------------------------- */
/* Normalisation                                                          */
/* --------------------------------------------------------------------- */

// C0/C1 control characters (keeps \n and \t for multi-line fields), bidi
// overrides and zero-width characters that could disguise message content.
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F​-‏‪-‮⁠-⁩﻿]/g;

/** Single-line text: strip control chars, collapse whitespace, trim, cap length. */
export function cleanLine(value, max = 200) {
  return String(value ?? '')
    .normalize('NFC')
    .replace(CONTROL, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/** Multi-line text: keep line breaks (max 2 in a row), strip control chars, cap length. */
export function cleanMultiline(value, max = LIMITS.message) {
  return String(value ?? '')
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(CONTROL, '')
    .replace(/[^\S\n]+/g, ' ')
    .split('\n')
    .map((l) => l.trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);
}

/** Normalise all raw form values into a clean booking object. */
export function normalise(raw = {}) {
  return {
    fullName: cleanLine(raw.fullName, LIMITS.fullName),
    phone: cleanLine(raw.phone, LIMITS.phone + 10),
    email: cleanLine(raw.email, LIMITS.email).toLowerCase(),
    make: cleanLine(raw.make, LIMITS.make),
    model: cleanLine(raw.model, LIMITS.model),
    year: cleanLine(raw.year, 4),
    registration: cleanLine(raw.registration, LIMITS.registration + 4).toUpperCase(),
    service: cleanLine(raw.service, 60),
    date: cleanLine(raw.date, 10),
    time: cleanLine(raw.time, 5),
    message: cleanMultiline(raw.message, LIMITS.message),
    consent: raw.consent === true || raw.consent === 'on' || raw.consent === 'true',
    website: cleanLine(raw.website, 200), // honeypot — must stay empty
  };
}

/* --------------------------------------------------------------------- */
/* Dates                                                                  */
/* --------------------------------------------------------------------- */

/** Today's date (YYYY-MM-DD) in South Africa, independent of the device time zone. */
export function todayISO(now = new Date()) {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function addDaysISO(iso, days) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function isRealDate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "2026-12-15" → "Tuesday, 15 December 2026" */
export function formatDate(iso) {
  if (!isRealDate(iso)) return iso;
  const [y, m, d] = iso.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${DAYS[dow]}, ${d} ${MONTHS[m - 1]} ${y}`;
}

/* --------------------------------------------------------------------- */
/* Validation                                                             */
/* --------------------------------------------------------------------- */

const NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M}'’ .-]*$/u;
const VEHICLE_RE = /^[\p{L}\p{M}0-9][\p{L}\p{M}0-9 .'’&/()+-]*$/u;
const REG_RE = /^[A-Z0-9][A-Z0-9 -]*$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Returns digits-only phone or '' if invalid. Accepts SA (0XX… / +27…) and international numbers. */
export function normalisePhone(phone) {
  const p = String(phone ?? '').trim();
  if (!/^\+?[\d\s()-]+$/.test(p)) return '';
  const digits = p.replace(/\D/g, '');
  if (p.startsWith('+')) return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : '';
  if (/^0\d{9}$/.test(digits)) return digits; // South African local format
  if (/^27\d{9}$/.test(digits)) return `+${digits}`;
  return '';
}

/**
 * Validate a normalised booking. Returns an object of { field: message };
 * an empty object means the booking is valid.
 */
export function validate(b, { now = new Date() } = {}) {
  const e = {};
  const today = todayISO(now);
  const maxDate = addDaysISO(today, MAX_DAYS_AHEAD);
  const thisYear = Number(today.slice(0, 4));

  if (!b.fullName) e.fullName = 'Please enter your full name.';
  else if (b.fullName.length < 2) e.fullName = 'Your name must be at least 2 characters.';
  else if (!NAME_RE.test(b.fullName)) e.fullName = 'Your name can only contain letters, spaces, hyphens and apostrophes.';

  if (!b.phone) e.phone = 'Please enter your contact number.';
  else if (!normalisePhone(b.phone)) e.phone = 'Please enter a valid phone number, e.g. 082 123 4567 or +27 82 123 4567.';

  if (b.email && (b.email.length > LIMITS.email || !EMAIL_RE.test(b.email))) e.email = 'Please enter a valid email address, or leave this field empty.';

  if (!b.make) e.make = 'Please enter the vehicle make, e.g. Toyota.';
  else if (!VEHICLE_RE.test(b.make)) e.make = 'The vehicle make contains characters that are not allowed.';

  if (!b.model) e.model = 'Please enter the vehicle model, e.g. Corolla.';
  else if (!VEHICLE_RE.test(b.model)) e.model = 'The vehicle model contains characters that are not allowed.';

  if (!b.year) e.year = 'Please enter the vehicle year.';
  else if (!/^\d{4}$/.test(b.year) || Number(b.year) < 1950 || Number(b.year) > thisYear + 1)
    e.year = `Please enter a year between 1950 and ${thisYear + 1}.`;

  if (b.registration && (b.registration.length > LIMITS.registration || !REG_RE.test(b.registration)))
    e.registration = 'Registration numbers may only contain letters, numbers, spaces and hyphens (max 12).';

  if (!b.service) e.service = 'Please select the service you require.';
  else if (!serviceLabel(b.service)) e.service = 'Please select a service from the list.';

  if (!b.date) e.date = 'Please choose your preferred date.';
  else if (!isRealDate(b.date)) e.date = 'Please choose a valid date.';
  else if (b.date < today) e.date = 'The preferred date cannot be in the past.';
  else if (b.date > maxDate) e.date = 'Please choose a date within the next 12 months.';

  if (!b.time) e.time = 'Please choose your preferred time.';
  else if (!TIME_RE.test(b.time)) e.time = 'Please choose a valid time.';

  if (b.service === 'other' && b.message.length < 5)
    e.message = 'Please describe the work you need when selecting “Other”.';

  if (!b.consent) e.consent = 'Please confirm that you agree to share these details with PHASER AUTO SERVICES via WhatsApp.';

  return e;
}

/* --------------------------------------------------------------------- */
/* WhatsApp message                                                        */
/* --------------------------------------------------------------------- */

/** Build the plain-text WhatsApp message from a validated, normalised booking. */
export function buildMessage(b) {
  const lines = [
    'Hello PHASER AUTO SERVICES!',
    '',
    'I would like to request a vehicle service booking.',
    '',
    '*CUSTOMER DETAILS*',
    `Name: ${b.fullName}`,
    `Contact number: ${b.phone}`,
  ];
  if (b.email) lines.push(`Email: ${b.email}`);
  lines.push(
    '',
    '*VEHICLE DETAILS*',
    `Make: ${b.make}`,
    `Model: ${b.model}`,
    `Year: ${b.year}`,
    `Registration: ${b.registration || 'Not provided'}`,
    '',
    '*BOOKING DETAILS*',
    `Service required: ${serviceLabel(b.service)}`,
    `Preferred date: ${formatDate(b.date)}`,
    `Preferred time: ${b.time}`,
    '',
    'Additional information:',
    b.message || 'None provided.',
    '',
    'Please confirm whether this booking date and time are available.',
    '',
    'Thank you!',
  );
  return lines.join('\n');
}

/** WhatsApp Click to Chat URL: https://wa.me/<number>?text=<encoded message> */
export function buildWhatsAppUrl(message, number = WHATSAPP_NUMBER) {
  if (!/^\d{8,15}$/.test(number)) throw new Error('Invalid WhatsApp number');
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

/** Convenience: normalise → validate → message + URL. */
export function prepareBooking(raw, opts) {
  const booking = normalise(raw);
  const errors = validate(booking, opts);
  if (Object.keys(errors).length) return { ok: false, errors, booking };
  const message = buildMessage(booking);
  return { ok: true, booking, message, url: buildWhatsAppUrl(message) };
}
