import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { SERVICES, WHATSAPP_NUMBER } from '../src/assets/js/booking-core.js';
import { securityHeaders, CSP } from '../scripts/security-headers.mjs';

const root = new URL('..', import.meta.url).pathname;
const site = JSON.parse(readFileSync(join(root, 'src/data/site.json'), 'utf8'));
const services = JSON.parse(readFileSync(join(root, 'src/data/services.json'), 'utf8'));

test('site WhatsApp number matches booking core and the displayed phone number', () => {
  assert.equal(site.whatsappNumber, WHATSAPP_NUMBER);
  assert.equal(site.phoneE164, '+' + WHATSAPP_NUMBER);
  assert.equal('27' + site.phoneDisplay.replace(/\s/g, '').slice(1), WHATSAPP_NUMBER);
});

test('services list (pages) matches booking dropdown values exactly', () => {
  const coreNoOther = SERVICES.filter((s) => s.value !== 'other');
  assert.equal(services.length, 7);
  assert.deepEqual(services.map((s) => s.slug), coreNoOther.map((s) => s.value));
  assert.deepEqual(services.map((s) => s.title), coreNoOther.map((s) => s.label));
  assert.equal(SERVICES.at(-1).label, 'Other');
});

test('vercel.json headers stay in sync with scripts/security-headers.mjs', () => {
  const vercel = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
  const all = vercel.headers.find((h) => h.source === '/(.*)');
  const map = Object.fromEntries(all.headers.map((h) => [h.key, h.value]));
  assert.deepEqual(map, securityHeaders);
});

test('CSP is strict: no unsafe-inline / unsafe-eval / wildcards', () => {
  assert.ok(!/unsafe-inline|unsafe-eval|\*/.test(CSP));
  assert.match(CSP, /frame-ancestors 'none'/);
  assert.match(CSP, /object-src 'none'/);
});

function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (['node_modules', '.git', 'dist', 'masters'].includes(f)) return [];
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

test('no secrets or credentials committed in source files', () => {
  const pattern = /(api[_-]?key|secret|password|passwd|token|BEGIN (RSA|OPENSSH|PRIVATE) KEY|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35})\s*[:=]\s*['"][^'"]{8,}/i;
  const offenders = walk(root)
    .filter((f) => /\.(m?js|json|html|css|md|toml|ya?ml|env)$/.test(f))
    .filter((f) => pattern.test(readFileSync(f, 'utf8')));
  assert.deepEqual(offenders, []);
});

test('pages do not use inline scripts, inline event handlers or inline styles (CSP)', () => {
  const htmlFiles = walk(join(root, 'src')).filter((f) => f.endsWith('.html'));
  for (const f of htmlFiles) {
    const html = readFileSync(f, 'utf8');
    assert.ok(!/\son[a-z]+=/i.test(html), `inline handler in ${f}`);
    assert.ok(!/\sstyle=/i.test(html), `inline style in ${f}`);
    const scripts = [...html.matchAll(/<script\b([^>]*)>/g)].map((m) => m[1]);
    for (const attrs of scripts) assert.ok(/src=|application\/ld\+json/.test(attrs), `inline script in ${f}`);
  }
});
