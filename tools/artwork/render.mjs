/**
 * Renders the procedural artwork in tools/artwork/scenes.js to PNG masters,
 * then tools/artwork/export.py writes the responsive AVIF/WebP/JPEG files.
 *
 *   node tools/artwork/render.mjs && python3 tools/artwork/export.py
 *
 * Needs Playwright with Chromium (development only; not a site dependency).
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

// Resolve Playwright from the project or from a global install (NODE_PATH).
const { chromium } = createRequire(import.meta.url)('playwright');

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'masters');
mkdirSync(out, { recursive: true });

const jobs = [
  ['hero', 2560, 1440],
  ['blueprint', 2400, 1100],
  ['shadowboard', 1600, 1200],
  ['streaks', 2400, 900],
  ['og', 1200, 630],
  ['icon', 512, 512],
];

const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
const page = await browser.newPage();
page.on('console', (m) => console.log('[page]', m.text()));
page.on('pageerror', (e) => { console.error(e); process.exitCode = 1; });
await page.goto(pathToFileURL(join(here, 'index.html')).href);
for (const [name, w, h] of jobs) {
  const data = await page.evaluate(async ([name, w, h]) => {
    const c = document.getElementById('c');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    await window.SCENES[name](ctx, w, h);
    return c.toDataURL('image/png');
  }, [name, w, h]);
  writeFileSync(join(out, `${name}.png`), Buffer.from(data.split(',')[1], 'base64'));
  console.log('rendered', name);
}
await browser.close();
