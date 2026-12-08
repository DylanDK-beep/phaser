import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  WHATSAPP_NUMBER,
  addDaysISO,
  buildMessage,
  buildWhatsAppUrl,
  cleanLine,
  cleanMultiline,
  formatDate,
  normalise,
  normalisePhone,
  prepareBooking,
  todayISO,
  validate,
} from '../src/assets/js/booking-core.js';

// Fixed "now": 8 Dec 2026, 10:00 in South Africa (08:00 UTC)
const NOW = new Date('2026-12-08T08:00:00Z');
const opts = { now: NOW };

const valid = () => ({
  fullName: 'Thabo Mokoena',
  phone: '082 123 4567',
  email: '',
  make: 'Toyota',
  model: 'Corolla',
  year: '2018',
  registration: 'abc 123 fs',
  service: 'vehicle-servicing',
  date: '2026-12-10',
  time: '09:30',
  message: 'Service is due.',
  consent: true,
  website: '',
});

test('WhatsApp number is 082 557 7283 in international format', () => {
  assert.equal(WHATSAPP_NUMBER, '27825577283');
});

test('a complete booking is valid and produces a wa.me URL', () => {
  const r = prepareBooking(valid(), opts);
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  assert.ok(r.url.startsWith('https://wa.me/27825577283?text='));
  assert.equal(decodeURIComponent(r.url.split('?text=')[1]), r.message);
});

test('message follows the agreed format', () => {
  const r = prepareBooking(valid(), opts);
  const m = r.message;
  assert.ok(m.startsWith('Hello PHASER AUTO SERVICES!\n\nI would like to request a vehicle service booking.'));
  for (const line of [
    'Name: Thabo Mokoena',
    'Contact number: 082 123 4567',
    'Make: Toyota',
    'Model: Corolla',
    'Year: 2018',
    'Registration: ABC 123 FS',
    'Service required: Vehicle Servicing',
    'Preferred date: Thursday, 10 December 2026',
    'Preferred time: 09:30',
    'Additional information:\nService is due.',
    'Please confirm whether this booking date and time are available.',
  ]) assert.ok(m.includes(line), `missing: ${line}`);
  assert.ok(m.trimEnd().endsWith('Thank you!'));
  assert.ok(!m.includes('Email:'), 'empty email must be omitted');
});

test('optional fields fall back sensibly', () => {
  const b = { ...valid(), registration: '', message: '', email: 'Owner@Example.co.za' };
  const r = prepareBooking(b, opts);
  assert.equal(r.ok, true);
  assert.ok(r.message.includes('Registration: Not provided'));
  assert.ok(r.message.includes('None provided.'));
  assert.ok(r.message.includes('Email: owner@example.co.za'));
});

test('required fields are enforced', () => {
  const e = validate(normalise({}), opts);
  for (const f of ['fullName', 'phone', 'make', 'model', 'year', 'service', 'date', 'time', 'consent'])
    assert.ok(e[f], `expected error for ${f}`);
  assert.equal(e.email, undefined);
  assert.equal(e.registration, undefined);
});

test('past dates are rejected, today and future accepted, >12 months rejected', () => {
  assert.ok(validate(normalise({ ...valid(), date: '2026-12-07' }), opts).date);
  assert.equal(validate(normalise({ ...valid(), date: '2026-12-08' }), opts).date, undefined);
  assert.equal(validate(normalise({ ...valid(), date: '2027-06-01' }), opts).date, undefined);
  assert.ok(validate(normalise({ ...valid(), date: '2028-01-01' }), opts).date);
  assert.ok(validate(normalise({ ...valid(), date: '2026-02-30' }), opts).date, 'impossible date');
  assert.ok(validate(normalise({ ...valid(), date: '10/12/2026' }), opts).date, 'wrong format');
});

test('"today" uses South African time, not the device time zone', () => {
  // 23:30 UTC on 7 Dec is already 01:30 on 8 Dec in South Africa
  assert.equal(todayISO(new Date('2026-12-07T23:30:00Z')), '2026-12-08');
  assert.equal(addDaysISO('2026-12-31', 1), '2027-01-01');
  assert.equal(formatDate('2027-01-01'), 'Friday, 1 January 2027');
});

test('time and year validation', () => {
  assert.ok(validate(normalise({ ...valid(), time: '25:00' }), opts).time);
  assert.ok(validate(normalise({ ...valid(), time: '9am' }), opts).time);
  assert.ok(validate(normalise({ ...valid(), year: '1899' }), opts).year);
  assert.ok(validate(normalise({ ...valid(), year: '2028' }), opts).year);
  assert.equal(validate(normalise({ ...valid(), year: '2027' }), opts).year, undefined);
});

test('phone numbers', () => {
  assert.equal(normalisePhone('082 557 7283'), '0825577283');
  assert.equal(normalisePhone('+27 82 557 7283'), '+27825577283');
  assert.equal(normalisePhone('27825577283'), '+27825577283');
  assert.equal(normalisePhone('(082) 557-7283'), '0825577283');
  assert.equal(normalisePhone('+44 20 7946 0958'), '+442079460958');
  assert.equal(normalisePhone('12345'), '');
  assert.equal(normalisePhone('082 557 728x'), '');
});

test('service must be one of the known values; Other requires a description', () => {
  assert.ok(validate(normalise({ ...valid(), service: 'oil-change' }), opts).service);
  assert.ok(validate(normalise({ ...valid(), service: 'other', message: '' }), opts).message);
  const r = prepareBooking({ ...valid(), service: 'other', message: 'Air-con not cold' }, opts);
  assert.equal(r.ok, true);
  assert.ok(r.message.includes('Service required: Other'));
});

test('consent is required', () => {
  assert.ok(validate(normalise({ ...valid(), consent: false }), opts).consent);
});

test('special characters survive encoding round-trip', () => {
  const b = {
    ...valid(),
    fullName: "Zoë O'Neill-Mbeki",
    make: 'Mercedes-Benz',
    model: 'C200 (W205)',
    message: 'Noise & vibration at 120km/h? 50% worse — "clunk" #1\nLine 2: R1 500 + VAT; a=b&c=d',
  };
  const r = prepareBooking(b, opts);
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  const encoded = r.url.split('?text=')[1];
  assert.ok(!/[ &#?"\n]/.test(encoded), 'reserved characters must be percent-encoded');
  assert.equal(decodeURIComponent(encoded), r.message);
  assert.ok(r.message.includes("Name: Zoë O'Neill-Mbeki"));
  assert.ok(r.message.includes('Line 2: R1 500 + VAT; a=b&c=d'));
  // parsing as a real URL gives the exact message back
  assert.equal(new URL(r.url).searchParams.get('text'), r.message);
  assert.equal(new URL(r.url).pathname, '/27825577283');
});

test('names reject markup and digits', () => {
  assert.ok(validate(normalise({ ...valid(), fullName: '<script>alert(1)</script>' }), opts).fullName);
  assert.ok(validate(normalise({ ...valid(), fullName: 'R2D2' }), opts).fullName);
  assert.ok(validate(normalise({ ...valid(), make: '<img src=x>' }), opts).make);
});

test('control and invisible characters are stripped; lengths capped', () => {
  assert.equal(cleanLine('  A\u0000B‮c​  d  '), 'ABc d');
  assert.equal(cleanMultiline('a\r\n\r\n\r\n\r\nb\u0007'), 'a\n\nb');
  assert.equal(cleanLine('x'.repeat(500), 80).length, 80);
  assert.equal(normalise({ message: 'y'.repeat(5000) }).message.length, 1000);
});

test('registration validation', () => {
  assert.ok(validate(normalise({ ...valid(), registration: 'AB$123' }), opts).registration);
  assert.equal(validate(normalise({ ...valid(), registration: 'CA 123-456' }), opts).registration, undefined);
});

test('email validation (optional)', () => {
  assert.ok(validate(normalise({ ...valid(), email: 'not-an-email' }), opts).email);
  assert.equal(validate(normalise({ ...valid(), email: 'me@example.co.za' }), opts).email, undefined);
});

test('buildWhatsAppUrl rejects a malformed number', () => {
  assert.throws(() => buildWhatsAppUrl('hi', '+27 82'));
  assert.equal(buildWhatsAppUrl('a b'), 'https://wa.me/27825577283?text=a%20b');
});

test('buildMessage is deterministic', () => {
  const b = normalise(valid());
  assert.equal(buildMessage(b), buildMessage(b));
});
