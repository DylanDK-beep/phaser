#!/usr/bin/env node
/**
 * PHASER AUTO SERVICES — static site build (no third-party dependencies).
 *
 *   node scripts/build.mjs            → builds ./dist
 *   SITE_URL=https://www.example.co.za node scripts/build.mjs
 *
 * Templating (deliberately tiny):
 *   <!--page {json} -->       page front matter (first line of each page)
 *   {{> partial}}             include src/partials/partial.html
 *   {{site.x.y}} {{page.x}}   values (HTML-escaped)
 *   {{icon:name[:class]}}     inline SVG icon
 *   {{nav:/path/}}            aria-current on the active nav link
 *   {{picture:name|k=v|...}}  responsive <picture> (AVIF/WebP/JPEG)
 *   {{services:variant}}      generated service markup
 *   {{asset:/path}}           cache-busted asset URL
 */
import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderIcon } from '../src/data/icons.mjs';
import { CSP, headersFile, htaccessFile } from './security-headers.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(root, 'src');
const OUT = join(root, 'dist');
const PUBLIC = join(root, 'public');

const site = JSON.parse(await readFile(join(SRC, 'data/site.json'), 'utf8'));
const services = JSON.parse(await readFile(join(SRC, 'data/services.json'), 'utf8'));

/* ---------------------------------------------------------------- */
/* Site URL (needed for canonical URLs, Open Graph and the sitemap)  */
/* ---------------------------------------------------------------- */
function resolveSiteUrl() {
  const candidates = [
    process.env.SITE_URL,
    process.env.URL, // Netlify (production URL)
    process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`,
  ];
  for (const c of candidates) {
    if (!c) continue;
    try {
      const u = new URL(c);
      if (!/^https?:$/.test(u.protocol)) continue;
      return u.origin + u.pathname.replace(/\/+$/, ''); // keeps a sub-path, e.g. GitHub Pages /phaser
    } catch {
      /* ignore invalid */
    }
  }
  return '';
}
const SITE_URL = resolveSiteUrl();
// Sub-folder the site is served from (e.g. "/phaser" on GitHub Pages); "" at a domain root.
const BASE_PATH = (process.env.BASE_PATH ?? (SITE_URL ? new URL(SITE_URL).pathname : '')).replace(/\/+$/, '');
if (BASE_PATH && !/^\/[\w.-]+(\/[\w.-]+)*$/.test(BASE_PATH)) throw new Error(`Invalid BASE_PATH: ${BASE_PATH}`);

/** Prefix root-relative URLs ("/x") in href/src/srcset with BASE_PATH. */
function withBase(html) {
  if (!BASE_PATH) return html;
  return html
    .replace(/(\s(?:href|src)=")\/(?!\/)/g, `$1${BASE_PATH}/`)
    .replace(/(\ssrcset=")([^"]*)"/g, (_, a, v) => `${a}${v.replace(/(^|,\s*)\/(?!\/)/g, `$1${BASE_PATH}/`)}"`);
}
if (!SITE_URL) {
  console.warn(
    '\n⚠  SITE_URL is not set. Canonical URLs, absolute Open Graph URLs and sitemap.xml are omitted.\n' +
      '   Set SITE_URL to your live domain (e.g. SITE_URL=https://www.yourdomain.co.za) for production builds.\n',
  );
}

/* ---------------------------------------------------------------- */
/* Derived values                                                    */
/* ---------------------------------------------------------------- */
const a = site.address;
const enc = encodeURIComponent;
Object.assign(site, {
  phoneHref: `tel:${site.phoneE164}`,
  whatsappUrl: `https://wa.me/${site.whatsappNumber}?text=${enc(site.whatsappEnquiryText)}`,
  mapsDirectionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${enc(site.mapsQuery)}`,
  mapsSearchUrl: `https://www.google.com/maps/search/?api=1&query=${enc(site.mapsQuery)}`,
  mapsEmbedUrl: `https://www.google.com/maps?q=${enc(site.mapsQuery)}&output=embed`,
  addressOneLine: `${a.street}, ${a.area}, ${a.city}, ${a.country}`,
  year: String(new Date().getFullYear()),
  // CSP for a <meta> tag (hosts that cannot send headers, e.g. GitHub Pages). frame-ancestors is
  // ignored in <meta>, and upgrade-insecure-requests would break plain-HTTP local previews.
  cspMeta: CSP.split('; ').filter((d) => !/^(frame-ancestors|upgrade-insecure-requests)/.test(d)).join('; '),
  url: SITE_URL,
});

/* ---------------------------------------------------------------- */
/* Helpers                                                           */
/* ---------------------------------------------------------------- */
const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const get = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

const hashCache = new Map();
async function assetUrl(p) {
  if (!hashCache.has(p)) {
    const buf = await readFile(join(SRC, p));
    hashCache.set(p, createHash('sha256').update(buf).digest('hex').slice(0, 10));
  }
  return `${p}?v=${hashCache.get(p)}`;
}

/* Responsive images: name → [widths], fallback JPEG width, intrinsic size */
const IMAGES = {
  hero: { widths: [768, 1280, 1920, 2560], jpg: 1280, w: 2560, h: 1440 },
  blueprint: { widths: [800, 1400, 2000], jpg: 1400, w: 2400, h: 1100 },
  shadowboard: { widths: [640, 1000, 1400], jpg: 1000, w: 1600, h: 1200 },
  streaks: { widths: [1200, 2000], jpg: 1200, w: 2400, h: 900 },
};
function picture(spec) {
  const [name, ...parts] = spec.split('|');
  const opts = {};
  for (const p of parts) {
    const i = p.indexOf('=');
    if (i === -1) opts[p.trim()] = true;
    else opts[p.slice(0, i).trim()] = p.slice(i + 1).trim();
  }
  const img = IMAGES[name];
  if (!img) throw new Error(`Unknown picture: ${name}`);
  const srcset = (ext) => img.widths.map((w) => `/assets/img/${name}-${w}.${ext} ${w}w`).join(', ');
  const sizes = esc(opts.sizes || '100vw');
  const eager = opts.eager === true;
  return (
    `<picture>` +
    `<source type="image/avif" srcset="${srcset('avif')}" sizes="${sizes}">` +
    `<source type="image/webp" srcset="${srcset('webp')}" sizes="${sizes}">` +
    `<img src="/assets/img/${name}-${img.jpg}.jpg" width="${img.w}" height="${img.h}" alt="${esc(opts.alt || '')}"` +
    `${opts.class ? ` class="${esc(opts.class)}"` : ''}` +
    (eager ? ' fetchpriority="high" decoding="async"' : ' loading="lazy" decoding="async"') +
    `></picture>`
  );
}

const bookHref = (slug) => `/book/?service=${enc(slug)}#booking-form`;

const serviceBlocks = {
  'home-cards': () =>
    services
      .map(
        (s) => `
        <li class="svc-mini reveal">
          <span class="svc-mini__icon">${renderIcon(s.icon)}</span>
          <h3 class="svc-mini__title">${esc(s.title)}</h3>
          <p class="svc-mini__text">${esc(s.short)}</p>
          <div class="svc-mini__links">
            <a class="link-arrow" href="/services/#service-${s.slug}">Details<span class="visually-hidden"> about ${esc(s.title)}</span> ${renderIcon('arrow')}</a>
            <a class="link-arrow link-arrow--red" href="${bookHref(s.slug)}">Book<span class="visually-hidden"> ${esc(s.title)}</span> ${renderIcon('arrow')}</a>
          </div>
        </li>`,
      )
      .join(''),
  'detail-cards': () =>
    services
      .map(
        (s, i) => `
        <article class="svc-card reveal" id="service-${s.slug}" aria-labelledby="service-${s.slug}-title">
          <div class="svc-card__head">
            <span class="svc-card__num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
            <span class="svc-card__icon">${renderIcon(s.icon)}</span>
          </div>
          <h2 class="svc-card__title" id="service-${s.slug}-title">${esc(s.title)}</h2>
          <p class="svc-card__text">${esc(s.description)}</p>
          <ul class="checklist">
            ${s.points.map((p) => `<li>${renderIcon('check')}<span>${esc(p)}</span></li>`).join('')}
          </ul>
          <a class="btn btn--primary btn--block svc-card__cta" href="${bookHref(s.slug)}">
            ${renderIcon('calendar')} Book this service<span class="visually-hidden">: ${esc(s.title)}</span>
          </a>
        </article>`,
      )
      .join(''),
  'footer-links': () =>
    services.map((s) => `<li><a href="/services/#service-${s.slug}">${esc(s.title)}</a></li>`).join(''),
  options: () =>
    services.map((s) => `<option value="${s.slug}">${esc(s.title)}</option>`).join('') +
    '<option value="other">Other</option>',
};

/* ---------------------------------------------------------------- */
/* Structured data                                                   */
/* ---------------------------------------------------------------- */
function jsonLd(page) {
  const graph = [];
  const business = {
    '@type': 'AutoRepair',
    name: site.name,
    description:
      'Professional vehicle servicing, mechanical repairs and advanced diagnostics in Sasolburg, South Africa.',
    telephone: site.phoneE164,
    address: {
      '@type': 'PostalAddress',
      streetAddress: `${a.street}, ${a.area}`,
      addressLocality: a.city,
      addressRegion: a.region,
      addressCountry: a.countryCode,
    },
    areaServed: { '@type': 'City', name: 'Sasolburg' },
    hasMap: site.mapsSearchUrl,
    slogan: site.tagline,
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Automotive services',
      itemListElement: services.map((s) => ({
        '@type': 'Offer',
        itemOffered: { '@type': 'Service', name: s.title, description: s.short },
      })),
    },
  };
  if (SITE_URL) {
    Object.assign(business, {
      '@id': `${SITE_URL}/#business`,
      url: `${SITE_URL}/`,
      logo: `${SITE_URL}/assets/img/logo/phaser-logo-960.png`,
      image: `${SITE_URL}/og-image.jpg`,
    });
  }
  graph.push(business);
  if (page.path !== '/' && page.breadcrumb && SITE_URL) {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: page.breadcrumb, item: `${SITE_URL}${page.path}` },
      ],
    });
  }
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
  // Prevent "</script>" break-out inside the JSON-LD block.
  return json.replace(/</g, '\\u003c');
}

/* ---------------------------------------------------------------- */
/* Rendering                                                         */
/* ---------------------------------------------------------------- */
const partials = {};
for (const f of await walk(join(SRC, 'partials'))) {
  partials[relative(join(SRC, 'partials'), f).replace(/\.html$/, '').split(sep).join('/')] = await readFile(f, 'utf8');
}
const layout = await readFile(join(SRC, 'layouts/base.html'), 'utf8');

async function render(tpl, page) {
  let out = tpl;
  for (let i = 0; i < 6 && out.includes('{{>'); i++) {
    out = out.replace(/\{\{>\s*([\w/-]+)\s*\}\}/g, (_, n) => {
      if (!(n in partials)) throw new Error(`Missing partial: ${n}`);
      return partials[n];
    });
  }
  const assetTokens = [...out.matchAll(/\{\{asset:([^}]+)\}\}/g)];
  for (const m of assetTokens) out = out.replace(m[0], await assetUrl(m[1].trim()));
  out = out
    .replace(/\{\{icon:([\w-]+)(?::([\w -]+))?\}\}/g, (_, n, c) => renderIcon(n, c))
    .replace(/\{\{nav:([^}]+)\}\}/g, (_, p) => (page.path === p.trim() ? ' aria-current="page"' : ''))
    .replace(/\{\{picture:([^}]+)\}\}/g, (_, spec) => picture(spec))
    .replace(/\{\{services:([\w-]+)\}\}/g, (_, v) => {
      if (!serviceBlocks[v]) throw new Error(`Unknown services block: ${v}`);
      return serviceBlocks[v]();
    })
    .replace(/\{\{jsonld\}\}/g, () => jsonLd(page))
    .replace(/\{\{(site|page)\.([\w.]+)\}\}/g, (m, scope, key) => {
      const v = get(scope === 'site' ? site : page, key);
      if (v === undefined) throw new Error(`Undefined template value ${m} in ${page.path}`);
      return esc(v);
    })
    .replace(/\{\{raw:(site|page)\.([\w.]+)\}\}/g, (m, scope, key) => String(get(scope === 'site' ? site : page, key) ?? ''));
  const left = out.match(/\{\{[^}]*\}\}/);
  if (left) throw new Error(`Unresolved template token ${left[0]} in ${page.path}`);
  return out;
}

/* ---------------------------------------------------------------- */
/* Build                                                             */
/* ---------------------------------------------------------------- */
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });

const pageFiles = (await walk(join(SRC, 'pages'))).filter((f) => f.endsWith('.html'));
const built = [];
for (const file of pageFiles) {
  const raw = await readFile(file, 'utf8');
  const m = raw.match(/^<!--page\s+([\s\S]*?)-->\s*/);
  if (!m) throw new Error(`Missing <!--page {...} --> front matter in ${file}`);
  const page = JSON.parse(m[1]);
  page.fullTitle = page.path === '/' ? page.title : `${page.title} | ${site.name}`;
  page.canonical = SITE_URL ? `${SITE_URL}${page.path}` : '';
  page.ogImage = SITE_URL ? `${SITE_URL}/og-image.jpg` : '/og-image.jpg';
  page.robots = page.noindex ? 'noindex, follow' : 'index, follow';
  page.bodyClass = page.bodyClass || '';
  page.content = raw.slice(m[0].length);
  let html = await render(layout.replace('{{content}}', page.content), page);
  if (!SITE_URL) html = html.replace(/\s*<link rel="canonical" href="">|\s*<meta property="og:url" content="">/g, '');
  html = withBase(html);
  const rel = relative(join(SRC, 'pages'), file);
  const outFile = join(OUT, rel);
  await mkdir(dirname(outFile), { recursive: true });
  await writeFile(outFile, html);
  built.push({ page, outFile });
}

// Static assets and public files
await cp(join(SRC, 'assets'), join(OUT, 'assets'), { recursive: true });
// Conservative CSS minification (comments + whitespace only).
for (const f of (await walk(join(OUT, 'assets/css'))).filter((f) => f.endsWith('.css'))) {
  const css = await readFile(f, 'utf8');
  await writeFile(
    f,
    css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\s+/g, ' ')
      .replace(/\s*([{};,>])\s*/g, '$1')
      .replace(/;}/g, '}')
      .trim(),
  );
}
await cp(PUBLIC, OUT, { recursive: true });
await writeFile(join(OUT, '_headers'), headersFile());
await writeFile(join(OUT, '.htaccess'), htaccessFile());

// robots.txt + sitemap.xml
const indexable = built.filter((b) => !b.page.noindex).map((b) => b.page);
let robots = 'User-agent: *\nAllow: /\n';
if (SITE_URL) {
  const today = new Date().toISOString().slice(0, 10);
  const urls = indexable
    .sort((x, y) => (x.priority ?? 0.5) < (y.priority ?? 0.5) ? 1 : -1)
    .map(
      (p) =>
        `  <url><loc>${SITE_URL}${p.path}</loc><lastmod>${today}</lastmod><priority>${(p.priority ?? 0.5).toFixed(1)}</priority></url>`,
    )
    .join('\n');
  await writeFile(
    join(OUT, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
  );
  robots += `\nSitemap: ${SITE_URL}/sitemap.xml\n`;
}
await writeFile(join(OUT, 'robots.txt'), robots);

/* ---------------------------------------------------------------- */
/* Post-build checks: every internal link / asset must exist          */
/* ---------------------------------------------------------------- */
async function exists(p) {
  try {
    return (await stat(p)).isFile();
  } catch {
    return false;
  }
}
const problems = [];
const ids = new Map();
for (const { outFile } of built) {
  const html = await readFile(outFile, 'utf8');
  ids.set(outFile, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((x) => x[1])));
}
for (const { outFile, page } of built) {
  const html = await readFile(outFile, 'utf8');
  const refs = [...html.matchAll(/\s(?:href|src|srcset)="([^"]+)"/g)].flatMap((x) =>
    x[1].split(',').map((s) => s.trim().split(/\s+/)[0]),
  );
  for (const ref of refs) {
    if (!ref || /^(https?:|tel:|mailto:|data:)/.test(ref)) continue;
    if (ref === '#') {
      problems.push(`${page.path}: placeholder link "#"`);
      continue;
    }
    if (BASE_PATH && ref.startsWith('/') && !ref.startsWith(BASE_PATH + '/')) {
      problems.push(`${page.path}: link outside base path → ${ref}`);
      continue;
    }
    const [pathPart, hash] = (BASE_PATH ? ref.replace(BASE_PATH, '') : ref).split('#');
    const clean = pathPart.split('?')[0];
    let target = outFile;
    if (clean) {
      target = join(OUT, clean.endsWith('/') ? `${clean}index.html` : clean);
      if (!(await exists(target))) {
        problems.push(`${page.path}: broken link → ${ref}`);
        continue;
      }
    }
    if (hash && ids.has(target) && !ids.get(target).has(hash)) problems.push(`${page.path}: missing anchor → ${ref}`);
  }
}
if (problems.length) {
  console.error('Build checks failed:\n  ' + problems.join('\n  '));
  process.exit(1);
}
console.log(`✓ Built ${built.length} pages into dist/${SITE_URL ? ` for ${SITE_URL}` : ''}${BASE_PATH ? ` (base path ${BASE_PATH})` : ''}`);
