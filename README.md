# PHASER AUTO SERVICES — Website

**Professional Service | Honest Advice | Quality Workmanship**

The website for PHASER AUTO SERVICES, 48 F Jupiter Street, Naledi Industrial Park, Sasolburg: vehicle servicing, mechanical repairs and diagnostics, with a **WhatsApp booking system** for customers.

- Static website: fast, secure, cheap to host, with no server or database to maintain.
- **No runtime dependencies.** The build is a ~300-line Node.js script with zero npm packages.
- Lighthouse (mobile): 100 performance, 100 accessibility, 100 best practices, 100 SEO.

---

## Contents

1. [Pages](#pages)
2. [WhatsApp booking system](#whatsapp-booking-system)
3. [Quick start](#quick-start)
4. [Project structure](#project-structure)
5. [Editing content](#editing-content)
6. [Environment variables](#environment-variables)
7. [Deployment](#deployment)
8. [Security](#security)
9. [Privacy & legal](#privacy--legal)
10. [Testing](#testing)
11. [Owner checklist before going live](#owner-checklist-before-going-live)

---

## Pages

| URL | Page |
| --- | --- |
| `/` | Home: hero, introduction, services overview, why choose us, workmanship, how booking works, contact & map |
| `/services/` | Seven service cards, each with a **Book this service** button that pre-selects the service |
| `/about/` | About PHASER AUTO SERVICES and its values |
| `/contact/` | Call, WhatsApp, directions, consent-based Google map, booking link |
| `/book/` | WhatsApp booking form |
| `/privacy-policy/` | Privacy Policy (POPIA) |
| `/terms/` | Website Terms & Conditions (ECTA / CPA) |
| `/popia/` | POPIA section 18 notice |
| `/cookie-policy/` | Cookie Policy and preferences panel |
| `/paia/` | PAIA information and manual placeholder |
| `/404.html` | Not-found page |

## WhatsApp booking system

The booking form at `/book/` works entirely in the browser:

1. The customer enters their details, vehicle, service, preferred date and time.
2. The form validates every field: required fields, phone format, no past dates (using South African time), a date at most 12 months ahead, a valid service, and consent.
3. A formatted message is built and encoded with `encodeURIComponent()`.
4. WhatsApp opens via Click to Chat: `https://wa.me/27825577283?text=…`
   - **Mobile (Android/iPhone):** same-tab hand-over to the WhatsApp app.
   - **Desktop:** new tab, which opens WhatsApp Web or offers the WhatsApp desktop app.
5. The page shows: *"Your booking request is ready in WhatsApp. Please review your details and press Send to submit your request. PHASER AUTO SERVICES will confirm your appointment."* It also offers a fallback link, a copy-message button and a preview.

**Important:** the customer must press **Send** in WhatsApp. The website does not store bookings and has no live calendar. Every booking is a *request* until the workshop confirms it.

Service cards link to `/book/?service=<slug>#booking-form`, and the form pre-selects that service. Only known values are accepted.

Code: `src/assets/js/booking-core.js` (pure, unit-tested logic) and `src/assets/js/booking.js` (form controller).

**WhatsApp number:** `27825577283` (082 557 7283). It is set in `src/data/site.json` and `src/assets/js/booking-core.js`, and a unit test fails if the two differ.

## Quick start

Requires **Node.js 20+** (22 recommended). There is nothing to install.

```bash
npm run build      # build into ./dist
npm start          # preview at http://127.0.0.1:8080 (same security headers as production)
npm test           # unit + configuration tests (node:test)
npm run test:e2e   # browser tests (needs Playwright, a dev-only tool; see Testing)
```

## Project structure

```
src/
  data/site.json        ← business details (single source of truth)
  data/services.json    ← the seven services (titles, descriptions, icons)
  data/icons.mjs        ← inline SVG icons
  layouts/base.html     ← <head>, metadata, header/footer wrapper
  partials/             ← header, footer, map, contact cards, legal snippets…
  pages/**/index.html   ← one file per page (front matter JSON at the top)
  assets/css/main.css   ← all styles
  assets/js/            ← main.js, booking.js, booking-core.js
  assets/img/           ← optimised AVIF/WebP/JPEG images + logo
  assets/fonts/         ← self-hosted Oswald & Barlow (OFL)
public/                 ← favicons, OG image, web manifest (copied as-is)
scripts/build.mjs       ← static site generator + link checker
scripts/serve.mjs       ← local preview server
scripts/security-headers.mjs ← CSP & security headers (→ _headers, .htaccess)
brand/                  ← original logo files supplied by the business
tools/                  ← logo processing and artwork generators (dev only)
tests/                  ← unit, config and end-to-end tests
```

The build also:
- generates `dist/_headers` (Netlify / Cloudflare Pages) and `dist/.htaccess` (Apache / cPanel),
- generates `sitemap.xml` and `robots.txt`,
- fingerprints CSS/JS URLs for cache-busting and minifies CSS,
- **fails if any internal link, image or anchor is broken**, or if a page has a placeholder `#` link.

## Editing content

- **Phone, address, WhatsApp text:** `src/data/site.json`. If you change the WhatsApp number, update `WHATSAPP_NUMBER` in `src/assets/js/booking-core.js` as well (the tests check this).
- **Services:** `src/data/services.json`. Slugs must match `SERVICES` in `booking-core.js` (the tests check this).
- **Page text:** `src/pages/…/index.html`.
- **Legal placeholders** (legal name, registration number, Information Officer, privacy email, effective date): `placeholders` in `src/data/site.json`.

### Replacing the artwork

The current images are **original illustrations generated in code** (`tools/artwork/`), not photographs. Genuine photographs of the PHASER workshop, team and work would build more trust. To use photos:

1. Put the photos in `tools/artwork/masters/` (e.g. `hero.png`, at least 2560 px wide), using the names from the `sets` list in `tools/artwork/export.py`.
2. Run `python3 tools/artwork/export.py` (needs Pillow) to create the AVIF/WebP/JPEG sizes.
3. Update the alt text in the pages.

Only use photos you own or are licensed to use, and do not use stock photos in a way that suggests they show the PHASER workshop (Consumer Protection Act).

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `SITE_URL` | Recommended for production | Live site URL, e.g. `https://www.your-domain.co.za` (a sub-path such as `https://user.github.io/phaser` is supported; links are prefixed automatically). Used for canonical URLs, absolute Open Graph URLs, JSON-LD `url`/`logo`, and `sitemap.xml`. Netlify's `URL` and Vercel's `VERCEL_PROJECT_PRODUCTION_URL` are detected automatically. Without it, those tags and the sitemap are left out (the build prints a warning). |

The site has **no secrets, API keys or tokens**. See `.env.example`. Never commit `.env` files.

## Deployment

Build command: `npm run build` · Output directory: `dist` · Node 20+.

| Host | Notes |
| --- | --- |
| **Netlify** | `netlify.toml` is included. Headers come from `dist/_headers`. Set `SITE_URL` if you use a custom domain. |
| **Cloudflare Pages** | Build `npm run build`, output `dist`. `dist/_headers` is applied automatically. Set `SITE_URL`. |
| **Vercel** | `vercel.json` is included, with headers kept in sync by a test. Set `SITE_URL` for a custom domain. |
| **Apache / cPanel** (common in SA) | Run `SITE_URL=https://www.your-domain.co.za npm run build` locally and upload the **contents** of `dist/` (including `.htaccess`) to `public_html`. The `.htaccess` file forces HTTPS and sets the security headers (needs `mod_headers` and `mod_rewrite`). |
| **GitHub Pages** (currently used) | `.github/workflows/pages.yml` builds, tests and deploys on every push. Live at `https://dylandk-beep.github.io/phaser/`. Sub-folder paths are handled automatically. GitHub Pages cannot send custom HTTP headers, so a Content-Security-Policy `<meta>` tag is used instead, and `X-Frame-Options`, `Permissions-Policy` etc. are not applied. For a custom domain, add a repository variable `SITE_URL` (Settings → Secrets and variables → Actions → Variables) and set the domain under Settings → Pages. For the full set of headers, use one of the hosts above. |

After deploying:
1. Enable HTTPS (free certificates on all hosts above) and point the domain at the host.
2. Check the headers at <https://securityheaders.com> and the site at <https://pagespeed.web.dev>.
3. Submit `https://your-domain/sitemap.xml` in Google Search Console.
4. Create or claim the **Google Business Profile** for PHASER AUTO SERVICES. This matters most for local "near me" searches in Sasolburg.
5. Once HTTPS is confirmed stable, consider adding `preload` to HSTS and submitting the domain to hstspreload.org. This is optional and hard to undo.

## Security

See [SECURITY.md](SECURITY.md) for the full list of measures and remaining risks. In summary:

- No backend, no database, no login, so there is no SQL injection, no server-side attack surface and no stored customer data.
- Strict Content Security Policy (`script-src 'self'`, no inline scripts or styles, `frame-ancestors 'none'`), HSTS, nosniff, `X-Frame-Options`, Referrer-Policy, Permissions-Policy, COOP and CORP.
- All user input is normalised, length-capped and validated. It is never inserted as HTML (DOM `textContent` only).
- Zero npm dependencies: `npm audit` → 0 vulnerabilities.

## Privacy & legal

- No cookies, analytics or trackers. Google Maps loads only after the visitor clicks **Load Google Map**, and that consent can be remembered or withdrawn on the Cookie Policy page.
- A consent checkbox and a clear notice on the booking form explain that details are shared with PHASER AUTO SERVICES via WhatsApp only when the customer presses Send.
- Legal pages are drafts for review. See [docs/LEGAL-AND-BUSINESS-CHECKLIST.md](docs/LEGAL-AND-BUSINESS-CHECKLIST.md).

## Testing

```bash
npm test                 # 24 unit/config tests: validation, dates, encoding, special characters,
                         # WhatsApp URL, service list sync, header sync, CSP, no secrets, no inline JS/CSS
npm run build && npm run test:e2e
                         # 15 browser checks: every page, headers, metadata, links, mobile nav,
                         # booking validation, service pre-selection, WhatsApp hand-over on
                         # desktop / iPhone / Android, honeypot, map consent, a11y basics, overflow
```

The end-to-end tests use Playwright, a development tool only (`npm i -D playwright && npx playwright install chromium`). They never contact WhatsApp or Google: those requests are stubbed.

## Owner checklist before going live

- [ ] Confirm the legal entity name and registration number (or remove), the Information Officer, a privacy email address and the policy effective date (`src/data/site.json` → `placeholders`).
- [ ] Have the legal pages reviewed by a qualified South African legal professional.
- [ ] Complete and publish the PAIA manual (`/paia/`).
- [ ] Register the Information Officer with the Information Regulator.
- [ ] Confirm the operating hours if you want them shown (currently: "please call or WhatsApp to confirm").
- [ ] Replace the illustrations with genuine workshop photographs (optional, recommended).
- [ ] Set `SITE_URL` and deploy over HTTPS.
- [ ] Send a real test booking from an Android phone, an iPhone and a desktop, and confirm it arrives on 082 557 7283.
