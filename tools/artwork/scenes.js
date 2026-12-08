/*
 * PHASER AUTO SERVICES — original procedural artwork.
 * Rendered by tools/artwork/render.mjs in headless Chromium.
 * Every scene is drawn from code: no third-party photos are used.
 * Replace with genuine photographs of the workshop when available
 * (see README → "Replacing the artwork").
 */
const RED = '#e10600';

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function grain(ctx, w, h, amount = 18, seed = 7) {
  const r = rng(seed);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * amount;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
}

function vignette(ctx, w, h, strength = 0.85, cx = w / 2, cy = h / 2) {
  const g = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.25, cx, cy, Math.max(w, h) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

/* ------------------------------------------------------------------ */
/* HERO: premium workshop interior in one-point perspective            */
/* ------------------------------------------------------------------ */
function hero(ctx, w, h) {
  const vx = w * 0.64, vy = h * 0.47, f = w * 0.42;
  const camH = 1.55; // camera height above floor (m)
  const ceil = -3.4 + camH; // ceiling y relative to camera (negative = up)
  const floor = camH;
  const P = (x, y, z) => [vx + (f * x) / z, vy + (f * y) / z];
  const quad = (a, b, c, d) => {
    ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...c); ctx.lineTo(...d); ctx.closePath();
  };
  const W = 8.5, Z0 = 1.2, Z1 = 46;

  ctx.fillStyle = '#040405';
  ctx.fillRect(0, 0, w, h);

  // walls
  for (const side of [-1, 1]) {
    quad(P(side * W, ceil - 0.6, Z0), P(side * W, ceil - 0.6, Z1), P(side * W, floor, Z1), P(side * W, floor, Z0));
    const a = P(side * W, 0, Z0), b = P(side * W, 0, Z1);
    const g = ctx.createLinearGradient(a[0], 0, b[0], 0);
    g.addColorStop(0, '#0b0b0d'); g.addColorStop(0.6, '#141418'); g.addColorStop(1, '#1c1c21');
    ctx.fillStyle = g; ctx.fill();
    // panel seams
    ctx.strokeStyle = 'rgba(255,255,255,0.045)'; ctx.lineWidth = 2;
    for (let z = 2; z < Z1; z += 2.4) {
      ctx.beginPath(); ctx.moveTo(...P(side * W, ceil - 0.6, z)); ctx.lineTo(...P(side * W, floor, z)); ctx.stroke();
    }
  }
  // ceiling
  quad(P(-W, ceil, Z0), P(W, ceil, Z0), P(W, ceil, Z1), P(-W, ceil, Z1));
  let g = ctx.createLinearGradient(0, 0, 0, vy);
  g.addColorStop(0, '#060607'); g.addColorStop(1, '#16161a');
  ctx.fillStyle = g; ctx.fill();
  // floor (glossy epoxy)
  quad(P(-W, floor, Z0), P(W, floor, Z0), P(W, floor, Z1), P(-W, floor, Z1));
  g = ctx.createLinearGradient(0, vy, 0, h);
  g.addColorStop(0, '#1d1d22'); g.addColorStop(0.35, '#121215'); g.addColorStop(1, '#070708');
  ctx.fillStyle = g; ctx.fill();

  // back wall with roller door
  const bw = [P(-W, ceil - 0.6, Z1), P(W, ceil - 0.6, Z1), P(W, floor, Z1), P(-W, floor, Z1)];
  quad(...bw); ctx.fillStyle = '#1a1a1f'; ctx.fill();
  const d0 = P(-3.2, -1.9 + camH - 0.6, Z1), d1 = P(3.2, floor, Z1);
  ctx.fillStyle = '#25252b'; ctx.fillRect(d0[0], d0[1], d1[0] - d0[0], d1[1] - d0[1]);
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1.2;
  for (let y = d0[1]; y < d1[1]; y += 4.5) { ctx.beginPath(); ctx.moveTo(d0[0], y); ctx.lineTo(d1[0], y); ctx.stroke(); }
  // glow behind door
  g = ctx.createRadialGradient(vx, d1[1], 4, vx, d1[1], 160);
  g.addColorStop(0, 'rgba(225,6,0,0.35)'); g.addColorStop(1, 'rgba(225,6,0,0)');
  ctx.fillStyle = g; ctx.fillRect(vx - 200, d0[1] - 60, 400, 260);

  // floor joints
  ctx.save();
  quad(P(-W, floor, Z0), P(W, floor, Z0), P(W, floor, Z1), P(-W, floor, Z1)); ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 2;
  for (let x = -W; x <= W; x += 1.7) { ctx.beginPath(); ctx.moveTo(...P(x, floor, Z0)); ctx.lineTo(...P(x, floor, Z1)); ctx.stroke(); }
  for (let z = 2; z < Z1; z *= 1.32) { ctx.beginPath(); ctx.moveTo(...P(-W, floor, z)); ctx.lineTo(...P(W, floor, z)); ctx.stroke(); }
  // painted bay lines (red) and safety walkway
  ctx.strokeStyle = 'rgba(225,6,0,0.55)'; ctx.lineWidth = 5;
  for (const x of [-5.4, 5.4]) { ctx.beginPath(); ctx.moveTo(...P(x, floor, Z0)); ctx.lineTo(...P(x, floor, Z1)); ctx.stroke(); }
  ctx.restore();

  // ceiling light strips + floor reflections
  const strips = [-5.6, -2.0, 2.0, 5.6];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const x of strips) {
    for (let z = 2.2; z < Z1 - 2; z += 4.2) {
      const z2 = z + 3.1, hw = 0.16;
      // reflection on floor (mirror of ceiling about floor plane)
      const ry = floor + (floor - ceil);
      ctx.save();
      ctx.filter = `blur(${Math.round(4 + 60 / z)}px)`;
      quad(P(x - hw * 3, ry, z), P(x + hw * 3, ry, z), P(x + hw * 3, ry, z2 + 1), P(x - hw * 3, ry, z2 + 1));
      ctx.fillStyle = `rgba(190,200,215,${Math.min(0.09, 0.02 + z / 300)})`; ctx.fill();
      ctx.restore();
      // the light itself with bloom
      ctx.save();
      ctx.shadowColor = 'rgba(210,225,255,0.9)'; ctx.shadowBlur = 40;
      quad(P(x - hw, ceil, z), P(x + hw, ceil, z), P(x + hw, ceil, z2), P(x - hw, ceil, z2));
      ctx.fillStyle = 'rgba(240,244,255,0.95)'; ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();

  // red accent strip along walls
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const side of [-1, 1]) {
    ctx.shadowColor = RED; ctx.shadowBlur = 30;
    ctx.strokeStyle = 'rgba(255,40,30,0.95)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(...P(side * W, 0.25, Z0)); ctx.lineTo(...P(side * W, 0.25, Z1)); ctx.stroke();
    ctx.shadowBlur = 0; ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,60,40,0.35)';
    ctx.beginPath(); ctx.moveTo(...P(side * W, floor + (floor - 0.25), Z0)); ctx.lineTo(...P(side * W, floor + (floor - 0.25), Z1)); ctx.stroke();
  }
  ctx.restore();

  // two-post vehicle lifts (red columns + arms)
  const lift = (x, z) => {
    const top = ceil + 0.5, post = 0.32, depth = 0.4;
    for (const s of [-1, 1]) {
      const px = x + s * 1.75;
      const a = P(px - post / 2, top, z), b = P(px + post / 2, floor, z);
      const lg = ctx.createLinearGradient(a[0], 0, b[0], 0);
      lg.addColorStop(0, '#5a0a08'); lg.addColorStop(0.45, '#c4100a'); lg.addColorStop(0.6, '#ff4a3a'); lg.addColorStop(1, '#4a0605');
      ctx.fillStyle = lg; ctx.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
      // side face
      quad(P(px + post / 2, top, z), P(px + post / 2, top, z + depth), P(px + post / 2, floor, z + depth), P(px + post / 2, floor, z));
      ctx.fillStyle = '#300504'; ctx.fill();
      // arm
      ctx.strokeStyle = '#8e8f96'; ctx.lineWidth = Math.max(2, f * 0.07 / z);
      ctx.beginPath(); ctx.moveTo(...P(px, floor - 0.35, z)); ctx.lineTo(...P(x + s * 0.55, floor - 0.35, z - 0.9)); ctx.stroke();
      // reflection
      ctx.save(); ctx.globalAlpha = 0.18; ctx.filter = 'blur(6px)';
      const ra = P(px - post / 2, floor, z), rb = P(px + post / 2, floor + 1.4, z);
      ctx.fillStyle = '#c4100a'; ctx.fillRect(ra[0], ra[1], rb[0] - ra[0], rb[1] - ra[1]);
      ctx.restore();
    }
    // overhead beam
    const l = P(x - 1.75, top, z), r = P(x + 1.75, top + 0.18, z);
    ctx.fillStyle = '#2a2a30'; ctx.fillRect(l[0], l[1], r[0] - l[0], r[1] - l[1]);
  };
  lift(-4.0, 20); lift(4.0, 20); lift(-4.0, 11); lift(4.0, 11);

  // atmospheric haze
  g = ctx.createRadialGradient(vx, vy, 10, vx, vy, w * 0.5);
  g.addColorStop(0, 'rgba(160,170,190,0.16)'); g.addColorStop(0.4, 'rgba(120,120,140,0.05)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

  // left-side darkening so text reads well
  g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, 'rgba(0,0,0,0.78)'); g.addColorStop(0.42, 'rgba(0,0,0,0.35)'); g.addColorStop(0.7, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  vignette(ctx, w, h, 0.7, vx, vy);
  grain(ctx, w, h, 14, 11);
}

/* ------------------------------------------------------------------ */
/* Car side-profile path (1000 x 360 design units, ground at y = 330)  */
/* ------------------------------------------------------------------ */
function carBody(p) {
  p.moveTo(44, 292);
  p.bezierCurveTo(30, 272, 32, 246, 52, 233);
  p.lineTo(122, 214);
  p.bezierCurveTo(222, 196, 300, 186, 362, 180);
  p.bezierCurveTo(422, 140, 472, 112, 542, 106);
  p.bezierCurveTo(622, 100, 692, 108, 747, 132);
  p.bezierCurveTo(800, 158, 850, 175, 905, 182);
  p.bezierCurveTo(940, 186, 960, 196, 965, 215);
  p.lineTo(968, 262);
  p.bezierCurveTo(968, 280, 960, 292, 945, 294);
  p.lineTo(864, 294);
  p.arc(780, 296, 84, -0.03, Math.PI + 0.03, true);
  p.lineTo(299, 294);
  p.arc(215, 296, 84, -0.03, Math.PI + 0.03, true);
  p.lineTo(62, 294);
  p.closePath();
}
function carDetails(p) {
  // side glass
  p.moveTo(398, 178); p.bezierCurveTo(445, 140, 485, 122, 545, 118);
  p.lineTo(642, 116); p.bezierCurveTo(684, 119, 718, 131, 742, 150); p.lineTo(760, 176); p.closePath();
  // B pillar
  p.moveTo(600, 117); p.lineTo(604, 178);
  // character line
  p.moveTo(70, 240); p.bezierCurveTo(300, 226, 620, 220, 955, 204);
  // door shut lines
  p.moveTo(398, 182); p.lineTo(392, 288);
  p.moveTo(604, 180); p.lineTo(610, 288);
  p.moveTo(760, 180); p.lineTo(745, 240);
  // sill
  p.moveTo(300, 282); p.lineTo(696, 282);
  // mirror
  p.moveTo(402, 176); p.lineTo(420, 165); p.lineTo(440, 168); p.lineTo(430, 180);
}
function wheel(ctx, cx, cy, s, stroke) {
  ctx.beginPath(); ctx.arc(cx, cy, 64, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 44, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a - 0.12) * 12, cy + Math.sin(a - 0.12) * 12);
    ctx.lineTo(cx + Math.cos(a - 0.2) * 42, cy + Math.sin(a - 0.2) * 42);
    ctx.moveTo(cx + Math.cos(a + 0.12) * 12, cy + Math.sin(a + 0.12) * 12);
    ctx.lineTo(cx + Math.cos(a + 0.2) * 42, cy + Math.sin(a + 0.2) * 42);
    ctx.stroke();
  }
  // brake disc + calliper hint
  ctx.save(); ctx.strokeStyle = 'rgba(255,40,30,0.9)';
  ctx.beginPath(); ctx.arc(cx, cy, 30, -2.4, -1.4); ctx.stroke(); ctx.restore();
}

/* ------------------------------------------------------------------ */
/* BLUEPRINT: diagnostics wireframe of a car                            */
/* ------------------------------------------------------------------ */
function blueprint(ctx, w, h) {
  let g = ctx.createRadialGradient(w * 0.55, h * 0.45, 20, w * 0.55, h * 0.45, w * 0.7);
  g.addColorStop(0, '#17171b'); g.addColorStop(1, '#050506');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // grid
  ctx.strokeStyle = 'rgba(255,255,255,0.045)'; ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 40) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, h); ctx.stroke(); }
  for (let y = 0; y < h; y += 40) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(w, y + 0.5); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  for (let x = 0; x < w; x += 200) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, h); ctx.stroke(); }
  for (let y = 0; y < h; y += 200) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(w, y + 0.5); ctx.stroke(); }

  const s = Math.min(w / 1000, h / 360) * 0.78;
  const ox = (w - 1000 * s) / 2, oy = (h - 360 * s) / 2 + 20 * s;
  ctx.save(); ctx.translate(ox, oy); ctx.scale(s, s);

  // ground line + shadow
  g = ctx.createRadialGradient(500, 360, 10, 500, 360, 520);
  g.addColorStop(0, 'rgba(225,6,0,0.18)'); g.addColorStop(1, 'rgba(225,6,0,0)');
  ctx.fillStyle = g; ctx.fillRect(-100, 300, 1200, 120);
  ctx.strokeStyle = 'rgba(200,200,210,0.35)'; ctx.lineWidth = 1.5 / s * 1.2;
  ctx.beginPath(); ctx.moveTo(-60, 361); ctx.lineTo(1060, 361); ctx.stroke();

  // body
  const metal = ctx.createLinearGradient(0, 100, 0, 300);
  metal.addColorStop(0, '#f4f5f8'); metal.addColorStop(0.5, '#9a9ca5'); metal.addColorStop(1, '#5d5f66');
  ctx.save();
  ctx.shadowColor = 'rgba(220,225,235,0.55)'; ctx.shadowBlur = 18;
  ctx.strokeStyle = metal; ctx.lineWidth = 3.2; ctx.lineJoin = 'round';
  ctx.beginPath(); carBody(ctx); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(200,202,210,0.65)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); carDetails(ctx); ctx.stroke();
  // lights
  ctx.save(); ctx.shadowColor = '#fff'; ctx.shadowBlur = 16; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(60, 232); ctx.lineTo(118, 218); ctx.stroke(); ctx.restore();
  ctx.save(); ctx.shadowColor = RED; ctx.shadowBlur = 18; ctx.strokeStyle = '#ff2a1f'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(925, 190); ctx.lineTo(962, 205); ctx.stroke(); ctx.restore();
  // wheels
  ctx.strokeStyle = 'rgba(215,217,224,0.8)'; ctx.lineWidth = 1.8;
  wheel(ctx, 215, 296, 1); wheel(ctx, 780, 296, 1);

  // internals: engine block, suspension, exhaust (dashed wireframe)
  ctx.setLineDash([6, 6]); ctx.strokeStyle = 'rgba(180,182,190,0.4)'; ctx.lineWidth = 1.2;
  ctx.strokeRect(120, 200, 190, 70);
  ctx.beginPath(); ctx.moveTo(310, 255); ctx.lineTo(720, 265); ctx.lineTo(930, 270); ctx.stroke();
  ctx.setLineDash([]);
  // coil springs
  const coil = (x) => {
    ctx.strokeStyle = 'rgba(255,60,45,0.85)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const t = i / 60, y = 200 + t * 70, xx = x + Math.sin(t * Math.PI * 12) * 11;
      i ? ctx.lineTo(xx, y) : ctx.moveTo(xx, y);
    }
    ctx.stroke();
  };
  coil(215); coil(780);

  // diagnostic nodes + callouts
  const nodes = [[215, 232], [780, 232], [215, 296], [780, 296], [262, 236], [520, 262], [600, 150]];
  for (const [x, y] of nodes) {
    ctx.save(); ctx.shadowColor = RED; ctx.shadowBlur = 14;
    ctx.fillStyle = '#ff2a1f'; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.strokeStyle = 'rgba(255,42,31,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(220,220,228,0.45)'; ctx.lineWidth = 1;
  const call = (x, y, x2, y2, x3) => { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.lineTo(x3, y2); ctx.stroke();
    ctx.fillStyle = 'rgba(220,220,228,0.35)'; for (let i = 0; i < 3; i++) ctx.fillRect(Math.min(x2, x3) + 6, y2 + 6 + i * 7, 40 + ((i * 17) % 30), 2.5); };
  call(262, 236, 200, 120, 90); call(600, 150, 640, 40, 760); call(780, 232, 870, 120, 980);

  // dimension lines
  ctx.strokeStyle = 'rgba(200,200,210,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(215, 395); ctx.lineTo(780, 395);
  ctx.moveTo(215, 385); ctx.lineTo(215, 405); ctx.moveTo(780, 385); ctx.lineTo(780, 405); ctx.stroke();
  ctx.restore();

  // scanning beam
  const sx = w * 0.6;
  g = ctx.createLinearGradient(sx - 160, 0, sx + 6, 0);
  g.addColorStop(0, 'rgba(225,6,0,0)'); g.addColorStop(1, 'rgba(225,6,0,0.22)');
  ctx.fillStyle = g; ctx.fillRect(sx - 160, 0, 166, h);
  ctx.save(); ctx.shadowColor = RED; ctx.shadowBlur = 24; ctx.fillStyle = '#ff2a1f'; ctx.fillRect(sx, 0, 3, h); ctx.restore();

  vignette(ctx, w, h, 0.75);
  grain(ctx, w, h, 10, 3);
}

/* ------------------------------------------------------------------ */
/* SHADOW BOARD: spanners & sockets in cut foam (red underlayer)        */
/* ------------------------------------------------------------------ */
function spannerMask(len, size) {
  const c = document.createElement('canvas');
  const pad = 40;
  const R1 = size * 1.25, R2 = size * 1.35;
  c.width = R2 * 2 + pad * 2; c.height = len + R1 + R2 + pad * 2;
  const x = c.width / 2, top = pad + R1, bot = pad + R1 + len;
  const k = c.getContext('2d');
  k.fillStyle = '#fff';
  // handle (tapered)
  k.beginPath();
  k.moveTo(x - size * 0.42, top); k.lineTo(x + size * 0.42, top);
  k.lineTo(x + size * 0.36, bot); k.lineTo(x - size * 0.36, bot); k.closePath(); k.fill();
  k.beginPath(); k.arc(x, top, R1, 0, Math.PI * 2); k.fill();
  k.beginPath(); k.arc(x, bot, R2, 0, Math.PI * 2); k.fill();
  k.globalCompositeOperation = 'destination-out';
  // 12-point ring
  k.beginPath();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, r = i % 2 ? R1 * 0.6 : R1 * 0.68;
    i ? k.lineTo(x + Math.cos(a) * r, top + Math.sin(a) * r) : k.moveTo(x + Math.cos(a) * r, top + Math.sin(a) * r);
  }
  k.closePath(); k.fill();
  // open jaw (15° offset)
  k.save(); k.translate(x, bot); k.rotate(0.26);
  k.fillRect(-R2 * 0.48, 0, R2 * 0.96, R2 * 1.4);
  k.beginPath(); k.arc(0, 0, R2 * 0.48, 0, Math.PI * 2); k.fill();
  k.restore();
  return c;
}
function tinted(mask, fill) {
  const c = document.createElement('canvas'); c.width = mask.width; c.height = mask.height;
  const k = c.getContext('2d');
  k.drawImage(mask, 0, 0);
  k.globalCompositeOperation = 'source-in';
  k.fillStyle = typeof fill === 'function' ? fill(k, c) : fill;
  k.fillRect(0, 0, c.width, c.height);
  return c;
}
function dilate(mask, r, color) {
  const c = document.createElement('canvas'); c.width = mask.width; c.height = mask.height;
  const k = c.getContext('2d');
  const t = tinted(mask, color);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; k.drawImage(t, Math.cos(a) * r, Math.sin(a) * r); }
  k.drawImage(t, 0, 0);
  return c;
}
function chrome(k, c) {
  const m = c.width / 2, half = Math.min(c.width / 2, 70);
  const g = k.createLinearGradient(m - half, 0, m + half, 0);
  g.addColorStop(0, '#4b4d54'); g.addColorStop(0.32, '#d9dbe2'); g.addColorStop(0.45, '#ffffff');
  g.addColorStop(0.55, '#a5a8b1'); g.addColorStop(0.78, '#6c6f78'); g.addColorStop(1, '#2f3035');
  return g;
}
function shadowboard(ctx, w, h) {
  ctx.fillStyle = '#121214'; ctx.fillRect(0, 0, w, h);
  grain(ctx, w, h, 22, 5);
  const items = [];
  const sizes = [34, 39, 44, 49, 54, 59];
  sizes.forEach((sz, i) => items.push({ mask: spannerMask(250 + sz * 5, sz), x: 190 + i * 245, y: 70 + (i % 2) * 36, rot: -0.1 }));
  for (const it of items) {
    const cut = dilate(it.mask, 9, '#7d0402');
    ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.rot);
    // cutout (red layer) with inner shadow
    ctx.drawImage(cut, -cut.width / 2, 0);
    ctx.save(); ctx.globalAlpha = 0.6; ctx.filter = 'blur(6px)';
    ctx.drawImage(tinted(it.mask, '#000'), -it.mask.width / 2 + 8, 10); ctx.restore();
    // spanner with chrome finish
    ctx.drawImage(tinted(it.mask, chrome), -it.mask.width / 2, 0);
    // pressed I-beam groove + specular edge along the handle
    const mx = 0, t0 = it.mask.height * 0.3, t1 = it.mask.height * 0.68;
    ctx.strokeStyle = 'rgba(40,42,48,0.55)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(mx, t0); ctx.lineTo(mx, t1); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(mx + 4, t0); ctx.lineTo(mx + 4, t1); ctx.stroke();
    ctx.restore();
  }
  // sockets row
  for (let i = 0; i < 7; i++) {
    const r = 36 + i * 5, x = 160 + i * 205, y = h - 150;
    ctx.save();
    ctx.fillStyle = '#7d0402'; ctx.beginPath(); ctx.arc(x, y, r + 9, 0, Math.PI * 2); ctx.fill();
    ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 16; ctx.shadowOffsetX = 6; ctx.shadowOffsetY = 8;
    const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.5, 2, x, y, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#c5c8cf'); g.addColorStop(0.8, '#5f626a'); g.addColorStop(1, '#2c2d32');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#101012'; ctx.beginPath();
    for (let j = 0; j < 6; j++) { const a = (j / 6) * Math.PI * 2 + 0.3; const xx = x + Math.cos(a) * r * 0.55, yy = y + Math.sin(a) * r * 0.55; j ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, r * 0.82, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  // key light
  const g = ctx.createRadialGradient(w * 0.3, h * 0.2, 10, w * 0.3, h * 0.2, w * 0.9);
  g.addColorStop(0, 'rgba(255,255,255,0.08)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  vignette(ctx, w, h, 0.8, w * 0.4, h * 0.4);
}

/* ------------------------------------------------------------------ */
/* SPEED STREAKS: abstract banner background                            */
/* ------------------------------------------------------------------ */
function streaks(ctx, w, h, seed = 9) {
  const r = rng(seed);
  let g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#070708'); g.addColorStop(1, '#141418');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // carbon weave
  const cs = 14;
  for (let y = 0; y < h; y += cs) for (let x = 0; x < w; x += cs) {
    const odd = ((x / cs) + (y / cs)) % 2;
    const lg = ctx.createLinearGradient(x, y, odd ? x + cs : x, odd ? y : y + cs);
    lg.addColorStop(0, 'rgba(255,255,255,0.035)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = lg; ctx.fillRect(x, y, cs - 1, cs - 1);
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 70; i++) {
    const y = h * (0.15 + r() * 0.75), x = r() * w * 0.9, len = w * (0.15 + r() * 0.5), th = 1 + r() * 3.5;
    const red = r() < 0.38;
    const lg = ctx.createLinearGradient(x, 0, x + len, 0);
    lg.addColorStop(0, 'rgba(0,0,0,0)');
    lg.addColorStop(0.8, red ? 'rgba(255,30,20,0.75)' : 'rgba(225,228,236,0.45)');
    lg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lg; ctx.fillRect(x, y, len, th);
  }
  ctx.restore();
  // gauge arc on the right
  const cx = w * 0.84, cy = h * 0.95, R = h * 0.82;
  ctx.lineCap = 'butt';
  ctx.strokeStyle = 'rgba(170,172,180,0.25)'; ctx.lineWidth = h * 0.05;
  ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI * 1.02, Math.PI * 1.98); ctx.stroke();
  for (let i = 0; i < 9; i++) {
    const a0 = Math.PI * (1.08 + i * 0.1), a1 = a0 + 0.07;
    ctx.strokeStyle = i > 5 ? 'rgba(225,6,0,0.85)' : 'rgba(225,6,0,0.35)'; ctx.lineWidth = h * 0.07;
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.86, a0, a1); ctx.stroke();
  }
  ctx.save(); ctx.shadowColor = RED; ctx.shadowBlur = 30; ctx.strokeStyle = '#ff2a1f'; ctx.lineWidth = h * 0.012; ctx.lineCap = 'round';
  const na = Math.PI * 1.75; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(na) * R * 0.95, cy + Math.sin(na) * R * 0.95); ctx.stroke(); ctx.restore();
  vignette(ctx, w, h, 0.65);
  grain(ctx, w, h, 12, seed);
}

/* ------------------------------------------------------------------ */
/* OG image (social share)                                              */
/* ------------------------------------------------------------------ */
async function og(ctx, w, h) {
  streaks(ctx, w, h, 21);
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(0.6, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0.1)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const logo = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = '../../src/assets/img/logo/phaser-logo-960.png'; });
  const lw = 560, lh = lw * logo.height / logo.width;
  ctx.drawImage(logo, 50, 40, lw, lh);
  await document.fonts.load('700 40px Oswald');
  ctx.fillStyle = '#fff'; ctx.font = '600 46px Oswald'; ctx.textBaseline = 'top';
  const lines = ['PROFESSIONAL', 'AUTOMOTIVE CARE.', 'QUALITY YOU', 'CAN TRUST.'];
  lines.forEach((l, i) => { ctx.fillStyle = i >= 2 ? '#ff2a1f' : '#fff'; ctx.fillText(l, 660, 90 + i * 62); });
  ctx.fillStyle = '#c9cbd2'; ctx.font = '500 26px Oswald';
  ctx.fillText('SERVICING · REPAIRS · DIAGNOSTICS', 660, 370);
  ctx.fillText('SASOLBURG, SOUTH AFRICA', 660, 408);
  ctx.fillStyle = RED; ctx.fillRect(0, h - 70, w, 70);
  ctx.fillStyle = '#fff'; ctx.font = '600 28px Oswald';
  ctx.fillText('PROFESSIONAL SERVICE  |  HONEST ADVICE  |  QUALITY WORKMANSHIP', 50, h - 52);
}

/* ------------------------------------------------------------------ */
/* Favicon / app icon                                                    */
/* ------------------------------------------------------------------ */
function icon(ctx, w, h) {
  const s = w / 512;
  ctx.scale(s, s);
  ctx.fillStyle = '#0a0a0b';
  ctx.beginPath(); ctx.roundRect(0, 0, 512, 512, 96); ctx.fill();
  const cx = 256, cy = 310, R = 190;
  const mg = ctx.createLinearGradient(0, 100, 0, 400);
  mg.addColorStop(0, '#f2f3f6'); mg.addColorStop(1, '#7c7f88');
  ctx.strokeStyle = mg; ctx.lineWidth = 34; ctx.lineCap = 'butt';
  ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const a0 = Math.PI * (1.02 + i * 0.2), a1 = a0 + 0.15;
    ctx.strokeStyle = '#e10600'; ctx.lineWidth = 46;
    ctx.beginPath(); ctx.arc(cx, cy, R - 62, a0, a1); ctx.stroke();
  }
  ctx.strokeStyle = '#ff2a1f'; ctx.lineWidth = 26; ctx.lineCap = 'round';
  const a = Math.PI * 1.72;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * 205, cy + Math.sin(a) * 205); ctx.stroke();
  ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.fill();
}

window.SCENES = { hero, blueprint, shadowboard, streaks, og, icon };
