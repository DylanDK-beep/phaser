#!/usr/bin/env node
/**
 * End-to-end checks in a real browser (Chromium via Playwright).
 *
 *   npm run build && npm run test:e2e
 *
 * Playwright is a development tool only and is NOT a site dependency.
 * It is resolved from the project or a global install (NODE_PATH).
 * Install locally with:  npm i -D playwright && npx playwright install chromium
 */
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let playwright;
try {
  playwright = require('playwright');
} catch {
  console.error('Playwright is not installed. Run: npm i -D playwright && npx playwright install chromium');
  process.exit(1);
}
const { chromium, devices } = playwright;

const PORT = 8765;
const BASE = `http://127.0.0.1:${PORT}`;
const WA = 'https://wa.me/27825577283';
const PAGES = ['/', '/services/', '/about/', '/contact/', '/book/', '/privacy-policy/', '/terms/', '/popia/', '/cookie-policy/', '/paia/'];

const server = spawn(process.execPath, [fileURLToPath(new URL('../../scripts/serve.mjs', import.meta.url))], {
  env: { ...process.env, PORT: String(PORT) },
  stdio: 'ignore',
});
await new Promise((r) => setTimeout(r, 600));

let failures = 0;
const results = [];
async function check(name, fn) {
  try {
    await fn();
    results.push(`  ✓ ${name}`);
  } catch (e) {
    failures++;
    results.push(`  ✗ ${name}\n      ${String(e.message).split('\n').join('\n      ')}`);
  }
}

function todaySA() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Johannesburg' }).format(new Date());
}
function addDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

const browser = await chromium.launch();

async function newPage(ctxOpts = {}) {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', ...ctxOpts });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('requestfailed', (r) => { if (!r.url().startsWith(WA)) errors.push(`request failed: ${r.url()}`); });
  // Never actually contact WhatsApp/Google from tests.
  await ctx.route(/^https:\/\/(wa\.me|www\.google\.com)\//, (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>stub</title>' }),
  );
  return { ctx, page, errors };
}

/* ------------------------------------------------------------------ */
await check('every page: 200, security headers, metadata, single h1, alt text, no console errors', async () => {
  const { ctx, page, errors } = await newPage();
  const titles = new Set();
  const descs = new Set();
  for (const path of PAGES) {
    const res = await page.goto(BASE + path, { waitUntil: 'networkidle' });
    assert.equal(res.status(), 200, path);
    const h = res.headers();
    for (const k of ['content-security-policy', 'x-content-type-options', 'x-frame-options', 'referrer-policy', 'permissions-policy'])
      assert.ok(h[k], `${path}: missing ${k}`);
    const info = await page.evaluate(() => ({
      lang: document.documentElement.lang,
      title: document.title,
      desc: document.querySelector('meta[name="description"]')?.content,
      og: document.querySelector('meta[property="og:title"]')?.content,
      h1: document.querySelectorAll('h1').length,
      imgsNoAlt: [...document.images].filter((i) => !i.hasAttribute('alt')).map((i) => i.src),
      jsonld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent)),
      headings: [...document.querySelectorAll('h1,h2,h3,h4')].map((h) => Number(h.tagName[1])),
    }));
    assert.equal(info.lang, 'en-ZA');
    assert.ok(info.title && info.desc && info.og, `${path}: title/description/og`);
    assert.equal(info.h1, 1, `${path}: expected exactly one h1`);
    assert.deepEqual(info.imgsNoAlt, [], `${path}: images without alt`);
    assert.equal(info.jsonld[0]['@graph'][0]['@type'], 'AutoRepair');
    assert.equal(info.jsonld[0]['@graph'][0].telephone, '+27825577283');
    assert.equal(info.headings[0], 1, `${path}: first heading must be h1`);
    titles.add(info.title);
    descs.add(info.desc);
    // Load every lazy image and verify none are broken
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 30)); }
    });
    await page.waitForLoadState('networkidle');
    const broken = await page.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.currentSrc || i.src));
    assert.deepEqual(broken, [], `${path}: broken images`);
  }
  assert.equal(titles.size, PAGES.length, 'titles must be unique');
  assert.equal(descs.size, PAGES.length, 'descriptions must be unique');
  assert.deepEqual(errors, []);
  await ctx.close();
});

await check('404 page for unknown URLs (noindex)', async () => {
  const { ctx, page } = await newPage();
  const res = await page.goto(BASE + '/does-not-exist/');
  assert.equal(res.status(), 404);
  assert.equal(await page.getAttribute('meta[name="robots"]', 'content'), 'noindex, follow');
  await ctx.close();
});

await check('all internal links resolve; phone, WhatsApp and Maps links are correct', async () => {
  const { ctx, page } = await newPage();
  const seen = new Set();
  for (const path of PAGES) {
    await page.goto(BASE + path);
    const links = await page.$$eval('a[href]', (as) => as.map((a) => ({ href: a.getAttribute('href'), abs: a.href, target: a.target, rel: a.rel })));
    for (const l of links) {
      assert.notEqual(l.href, '#', `${path}: placeholder link`);
      if (l.href.startsWith('tel:')) assert.equal(l.href, 'tel:+27825577283');
      if (l.abs.includes('wa.me')) {
        assert.ok(l.abs.startsWith(WA + '?text='), `${path}: bad WhatsApp link ${l.abs}`);
        assert.match(l.rel, /noopener/);
      }
      if (l.abs.includes('google.com/maps')) {
        assert.ok(l.abs.includes('Jupiter'), 'maps link must contain the address');
        assert.match(l.rel, /noopener/);
      }
      if (l.target === '_blank') assert.match(l.rel, /noopener/, `${path}: target=_blank without noopener: ${l.href}`);
      if (l.abs.startsWith(BASE)) seen.add(l.abs.split('#')[0]);
    }
  }
  for (const url of seen) {
    const res = await page.request.get(url);
    assert.equal(res.status(), 200, `broken internal link ${url}`);
  }
  await ctx.close();
});

await check('mobile navigation opens, closes with Escape, and links work', async () => {
  const { ctx, page, errors } = await newPage({ ...devices['Pixel 7'] });
  await page.goto(BASE + '/');
  const toggle = page.locator('[data-nav-toggle]');
  assert.equal(await page.locator('#site-nav').isVisible(), false);
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
  assert.equal(await page.locator('#site-nav').isVisible(), true);
  await page.keyboard.press('Escape');
  assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
  await toggle.click();
  await page.locator('#site-nav a', { hasText: 'Services' }).click();
  await page.waitForURL(BASE + '/services/');
  assert.equal(await page.locator('.mobile-bar').isVisible(), true);
  assert.deepEqual(errors, []);
  await ctx.close();
});

await check('every "Book" button leads to the booking form', async () => {
  const { ctx, page } = await newPage();
  for (const path of ['/', '/services/', '/contact/', '/about/']) {
    await page.goto(BASE + path);
    const hrefs = await page.$$eval('a', (as) => as.filter((a) => /book/i.test(a.textContent)).map((a) => a.getAttribute('href')));
    assert.ok(hrefs.length >= 2, `${path}: expected booking buttons`);
    for (const h of hrefs) assert.match(h, /^\/(book\/(\?service=[\w-]+)?#booking-form|services\/#service-[\w-]+)$/, `${path}: ${h}`);
  }
  // header + footer booking buttons
  await page.goto(BASE + '/');
  assert.ok(await page.locator('.site-header a[href="/book/#booking-form"]').count());
  assert.ok(await page.locator('.site-footer a[href="/book/#booking-form"]').count());
  await ctx.close();
});

await check('service cards pre-select the service in the booking form', async () => {
  const { ctx, page } = await newPage();
  const expected = {
    'vehicle-servicing': 'Vehicle Servicing',
    'suspension-repairs': 'Suspension Repairs & Replacements',
    'advanced-diagnostics': 'Advanced Diagnostics & Fault Finding',
    'clutch-kit-replacements': 'Clutch Kit Replacements',
    'general-mechanical-repairs': 'General Mechanical Repairs & Maintenance',
    'full-vehicle-diagnostics': 'Full Vehicle Diagnostics',
    '101-point-safety-check': '101-Point Safety Check',
  };
  for (const [slug, label] of Object.entries(expected)) {
    await page.goto(BASE + '/services/');
    await page.locator(`#service-${slug} a.svc-card__cta`).click();
    await page.waitForURL(`${BASE}/book/?service=${slug}#booking-form`);
    await page.waitForFunction((s) => document.getElementById('service').value === s, slug);
    const selected = await page.$eval('#service', (s) => s.options[s.selectedIndex].text);
    assert.equal(selected, label);
    assert.ok((await page.textContent('#service-preselected')).includes(label));
  }
  // unknown values are ignored
  await page.goto(BASE + '/book/?service=<script>#booking-form');
  await page.waitForTimeout(200);
  assert.equal(await page.$eval('#service', (s) => s.value), '');
  await ctx.close();
});

await check('booking form: required-field validation and error summary', async () => {
  const { ctx, page, errors } = await newPage();
  await page.goto(BASE + '/book/');
  let opened = 0;
  page.on('popup', () => opened++);
  await page.click('button[type="submit"]');
  await page.waitForSelector('#booking-errors:not([hidden])');
  const items = await page.$$eval('#booking-errors li', (li) => li.length);
  assert.equal(items, 9, 'nine required fields/consent errors');
  for (const id of ['fullName', 'phone', 'make', 'model', 'year', 'service', 'date', 'time', 'consent'])
    assert.equal(await page.getAttribute(`#${id}`, 'aria-invalid'), 'true', id);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'booking-errors');
  // clicking a summary link focuses the field
  await page.click('#booking-errors a[href="#phone"]');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'phone');
  // errors clear as the user fixes fields
  await page.fill('#fullName', 'Jane Doe');
  assert.equal(await page.getAttribute('#fullName', 'aria-invalid'), null);
  assert.equal(opened, 0, 'WhatsApp must not open for an invalid form');
  assert.deepEqual(errors, []);
  await ctx.close();
});

await check('booking form: past dates blocked (min = today in South Africa)', async () => {
  const { ctx, page } = await newPage();
  await page.goto(BASE + '/book/');
  const today = todaySA();
  assert.equal(await page.getAttribute('#date', 'min'), today);
  assert.equal(await page.getAttribute('#date', 'max'), addDays(today, 365));
  await page.fill('#date', addDays(today, -1));
  await page.click('button[type="submit"]');
  assert.match(await page.textContent('#err-date'), /past/);
  await ctx.close();
});

async function fillValid(page, overrides = {}) {
  const v = {
    fullName: "Zoë O'Neill-Mbeki",
    phone: '082 123 4567',
    email: 'zoe@example.co.za',
    make: 'Mercedes-Benz',
    model: 'C200 (W205)',
    year: '2016',
    registration: 'abc 123 fs',
    date: addDays(todaySA(), 3),
    time: '09:30',
    message: 'Clunk at 60km/h & a "rattle" — 100% repeatable? #urgent\nSecond line',
    ...overrides,
  };
  const { service = 'suspension-repairs', ...fields } = v;
  for (const [k, val] of Object.entries(fields)) await page.fill(`#${k}`, val);
  await page.selectOption('#service', service);
  await page.check('#consent');
  return v;
}

await check('desktop: valid booking opens WhatsApp Web (new tab) with the formatted message', async () => {
  const { ctx, page, errors } = await newPage({ viewport: { width: 1366, height: 900 } });
  await page.goto(BASE + '/book/');
  const v = await fillValid(page);
  const [popup] = await Promise.all([page.waitForEvent('popup'), page.click('button[type="submit"]')]);
  const url = new URL(popup.url());
  assert.equal(url.origin + url.pathname, WA);
  const text = url.searchParams.get('text');
  assert.ok(text.startsWith('Hello PHASER AUTO SERVICES!'));
  assert.ok(text.includes(`Name: ${v.fullName}`));
  assert.ok(text.includes('Contact number: 082 123 4567'));
  assert.ok(text.includes('Email: zoe@example.co.za'));
  assert.ok(text.includes('Make: Mercedes-Benz'));
  assert.ok(text.includes('Model: C200 (W205)'));
  assert.ok(text.includes('Registration: ABC 123 FS'));
  assert.ok(text.includes('Service required: Suspension Repairs & Replacements'));
  assert.ok(text.includes('Preferred time: 09:30'));
  assert.ok(text.includes(v.message));
  assert.ok(text.includes('Please confirm whether this booking date and time are available.'));
  // raw URL must be percent-encoded
  assert.ok(!/[ "&\n]/.test(popup.url().split('?text=')[1]));
  // confirmation message shown, no claim of confirmation
  const result = await page.textContent('#booking-result');
  assert.ok(result.includes('Your booking request is ready in WhatsApp. Please review your details and press Send to submit your request. PHASER AUTO SERVICES will confirm your appointment.'));
  const fallbackHref = await page.getAttribute('#booking-fallback', 'href');
  assert.equal(new URL(fallbackHref).searchParams.get('text'), text);
  assert.equal(await page.textContent('#booking-preview'), text);
  // Opener must be severed (noopener)
  assert.equal(await popup.evaluate(() => window.opener), null);
  // Reset
  await page.click('#booking-reset');
  assert.equal(await page.inputValue('#fullName'), '');
  assert.equal(await page.isVisible('#booking-result'), false);
  assert.deepEqual(errors, []);
  await ctx.close();
});

for (const deviceName of ['iPhone 13', 'Pixel 7']) {
  await check(`${deviceName}: valid booking hands over to WhatsApp in the same tab`, async () => {
    const { ctx, page, errors } = await newPage({ ...devices[deviceName] });
    await page.goto(BASE + '/book/?service=clutch-kit-replacements');
    await fillValid(page, { service: 'clutch-kit-replacements' });
    await Promise.all([page.waitForURL(/^https:\/\/wa\.me\//), page.click('button[type="submit"]')]);
    const url = new URL(page.url());
    assert.equal(url.pathname, '/27825577283');
    assert.ok(url.searchParams.get('text').includes('Service required: Clutch Kit Replacements'));
    assert.deepEqual(errors, []);
    await ctx.close();
  });
}

await check('honeypot: bot submissions do not open WhatsApp', async () => {
  const { ctx, page } = await newPage();
  await page.goto(BASE + '/book/');
  await fillValid(page);
  await page.evaluate(() => { document.getElementById('website').value = 'http://spam.example'; });
  let opened = 0;
  page.on('popup', () => opened++);
  await page.click('button[type="submit"]');
  await page.waitForTimeout(300);
  assert.equal(opened, 0);
  await ctx.close();
});

await check('Google Maps loads only after consent; preference can be withdrawn', async () => {
  const { ctx, page, errors } = await newPage();
  const googleRequests = [];
  page.on('request', (r) => { if (r.url().includes('google.com')) googleRequests.push(r.url()); });
  await page.goto(BASE + '/contact/', { waitUntil: 'networkidle' });
  assert.equal(googleRequests.length, 0, 'no Google requests before consent');
  assert.equal(await page.locator('[data-map] iframe').count(), 0);
  await page.check('[data-map-remember]');
  await page.click('[data-map-load]');
  await page.waitForSelector('[data-map] iframe');
  assert.ok((await page.getAttribute('[data-map] iframe', 'src')).startsWith('https://www.google.com/maps'));
  // remembered → loads automatically on the home page
  await page.goto(BASE + '/');
  await page.waitForSelector('[data-map] iframe');
  // withdraw on cookie page
  await page.goto(BASE + '/cookie-policy/');
  assert.equal((await page.textContent('[data-pref-status]')).trim(), 'Always load');
  await page.click('[data-pref-revoke]');
  assert.equal((await page.textContent('[data-pref-status]')).trim(), 'Ask each time');
  await page.goto(BASE + '/contact/');
  await page.waitForTimeout(200);
  assert.equal(await page.locator('[data-map] iframe').count(), 0);
  // no cookies set by the site itself
  const cookies = (await ctx.cookies()).filter((c) => c.domain.includes('127.0.0.1'));
  assert.deepEqual(cookies, []);
  assert.deepEqual(errors, []);
  await ctx.close();
});

await check('keyboard: skip link moves focus to main content', async () => {
  const { ctx, page } = await newPage();
  await page.goto(BASE + '/');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.className), 'skip-link');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => location.hash), '#main');
  await ctx.close();
});

await check('no horizontal overflow on small screens', async () => {
  const { ctx, page } = await newPage({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });
  for (const path of PAGES) {
    await page.goto(BASE + path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(overflow <= 0, `${path}: horizontal overflow ${overflow}px`);
  }
  await ctx.close();
});

await browser.close();
server.kill();
console.log(results.join('\n'));
console.log(failures ? `\n${failures} check(s) failed` : '\nAll end-to-end checks passed');
process.exit(failures ? 1 : 0);
