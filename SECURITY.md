# Security

This document describes the security design of the PHASER AUTO SERVICES website, what was tested, and the risks that remain. **No website is completely secure.** These measures reduce risk; they do not eliminate it.

## Architecture (attack-surface reduction)

| Area | Design | Effect |
| --- | --- | --- |
| Backend | None: static HTML/CSS/JS only | No server code to exploit, no API endpoints, nothing to brute-force |
| Database | None | No SQL injection, no database breach, no stored customer data |
| Authentication | None (not needed) | No credentials to steal or brute-force |
| Bookings | WhatsApp Click to Chat; the customer sends the message themselves | Personal data is not transmitted to or stored on the website |
| Dependencies | Zero runtime and zero build dependencies | No supply-chain risk from npm packages; `npm audit`: 0 vulnerabilities |
| Third parties | Google Maps only on explicit click; no analytics or trackers | No third-party code runs by default |

## Measures implemented

**HTTP security headers** (single source: `scripts/security-headers.mjs`, emitted to `_headers`, `.htaccess`, `vercel.json`, and the local server):

- `Content-Security-Policy`: `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-src https://www.google.com; manifest-src 'self'; form-action 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; upgrade-insecure-requests`. There is no `unsafe-inline` and no `unsafe-eval`, and a test enforces that no inline scripts, event handlers or style attributes exist.
- `Strict-Transport-Security: max-age=31536000; includeSubDomains`
- `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` (clickjacking)
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy` disables camera, microphone, geolocation, payment, USB and sensors
- `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`
- Apache: HTTPS redirect, directory listing disabled, hidden files blocked.

**Input handling (booking form):**

- Every value is normalised: Unicode NFC, control characters, bidi-override and zero-width characters stripped (stops disguised or spoofed message content), whitespace collapsed, and a length cap per field.
- Allow-list validation: name, vehicle and registration patterns, phone format, email format, a 4-digit year in range, a real calendar date not in the past and at most 12 months ahead (South African time zone), and a `HH:MM` time. The service must match a known value.
- The `?service=` URL parameter is only accepted if it matches a known service.
- User input is never inserted as HTML. The error summary, preview and status use `textContent` only (XSS).
- Message text is encoded with `encodeURIComponent()`. The WhatsApp number is validated before the URL is built.
- Spam and automated abuse: a honeypot field, and a 3-second throttle against repeated submits. With no server endpoint there is nothing to rate-limit server-side. A bot can at most open WhatsApp on its own device.
- WhatsApp links use `rel="noopener noreferrer"` and `window.open(…, 'noopener,noreferrer')` (no reverse-tabnabbing).
- After "Start a new booking", the personal data is removed from the page, including the fallback link.

**CSRF / CORS:** there are no state-changing endpoints or cookies, so CSRF does not apply. No CORS headers are sent, so the browser's same-origin defaults apply.

**Secrets:** none exist. `.env*` files are git-ignored, and a unit test scans the source for credential-like strings.

**Error handling:** the local server never reveals stack traces or file paths. Static hosts serve the custom `404.html`.

## Testing performed

- Unit tests (24) covering validation, encoding, special characters, control-character stripping, date and time-zone logic, CSP strictness, header sync, secret scan, and no inline JS/CSS.
- End-to-end browser tests (15) covering security headers on every page, `noopener` on every external link, honeypot, map consent (no Google requests before consent), no cookies set.
- Path-traversal attempts against the preview server (`/../`, `%2e%2e`, hidden files) return 404.
- axe-core: 0 accessibility violations. Lighthouse Best Practices: 100. `npm audit`: 0 vulnerabilities.

## Remaining risks and limitations

1. **Hosting configuration.** Headers only apply if the host honours `_headers`, `.htaccess` or `vercel.json`. GitHub Pages cannot set them. Verify after deployment with securityheaders.com.
2. **Account security** of the hosting provider, the domain registrar, GitHub and the WhatsApp account is outside the website. Use strong unique passwords and two-factor authentication on all of them. Compromise of any of these is the most likely real-world risk.
3. **WhatsApp and Google** are third parties. Their availability, security and data handling are governed by their own terms.
4. **Fake or prank booking requests** cannot be fully prevented: anyone can send a WhatsApp message. The workshop confirms every booking manually, which limits the impact.
5. **Client-side validation** can be bypassed by a determined user. This only affects the message they send from their own WhatsApp and gives no access to anything else.
6. **Customer data on the business's phone.** Booking messages live in WhatsApp on the business phone. Protect that device (passcode, updates, backups, limited access) in line with POPIA.
7. **HSTS preload** is not enabled by default because it is hard to reverse. Consider it once HTTPS is stable on the final domain.
8. **Dependency updates:** there are none now. If dependencies are added later, run `npm audit` regularly.

## Reporting a vulnerability

Please contact PHASER AUTO SERVICES on 082 557 7283. Do not publicly disclose an issue before it has been addressed.
