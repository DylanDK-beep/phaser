#!/usr/bin/env node
/**
 * Local preview server for ./dist (development / testing only).
 * Applies the same security headers as production and protects against
 * path traversal. For production, deploy ./dist to a static host.
 *
 *   PORT=8080 node scripts/serve.mjs
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cacheRules, securityHeaders } from './security-headers.mjs';

const ROOT = resolve(fileURLToPath(new URL('../dist', import.meta.url)));
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || '127.0.0.1';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

function cacheFor(urlPath) {
  for (const [pattern, value] of cacheRules) {
    if (urlPath.startsWith(pattern.replace('*', ''))) return value;
  }
  return 'no-cache';
}

async function resolveFile(urlPath) {
  let p = decodeURIComponent(urlPath);
  if (p.includes('\0')) return null;
  if (p.endsWith('/')) p += 'index.html';
  const full = normalize(join(ROOT, p));
  if (full !== ROOT && !full.startsWith(ROOT + sep)) return null; // traversal attempt
  if (full.split(sep).some((part) => part.startsWith('.') && part !== '.well-known')) return null; // hidden files
  try {
    const s = await stat(full);
    if (s.isFile()) return full;
    if (s.isDirectory()) return { redirect: urlPath + '/' };
  } catch {
    /* not found */
  }
  return null;
}

const server = createServer(async (req, res) => {
  for (const [k, v] of Object.entries(securityHeaders)) {
    if (k === 'Strict-Transport-Security') continue; // HSTS only makes sense over HTTPS
    res.setHeader(k, v);
  }
  // Local HTTP preview: keep CSP but drop upgrade-insecure-requests (no TLS locally).
  res.setHeader('Content-Security-Policy', securityHeaders['Content-Security-Policy'].replace('; upgrade-insecure-requests', ''));

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain' });
    return res.end('Method Not Allowed');
  }
  let url;
  try {
    url = new URL(req.url, 'http://localhost');
  } catch {
    res.writeHead(400);
    return res.end('Bad Request');
  }
  try {
    const found = await resolveFile(url.pathname);
    if (found?.redirect) {
      res.writeHead(301, { Location: found.redirect + url.search });
      return res.end();
    }
    if (!found) {
      const body = await readFile(join(ROOT, '404.html'));
      res.writeHead(404, { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-cache' });
      return res.end(req.method === 'HEAD' ? undefined : body);
    }
    const body = await readFile(found);
    res.writeHead(200, {
      'Content-Type': TYPES[extname(found)] || 'application/octet-stream',
      'Cache-Control': cacheFor(url.pathname),
      'Content-Length': body.length,
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch {
    // Never leak stack traces or file paths.
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('Internal Server Error');
  }
});

server.listen(PORT, HOST, () => console.log(`Serving dist/ at http://${HOST}:${PORT}`));
