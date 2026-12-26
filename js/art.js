/* 水墨の描画：紙・筆線・人物。すべてコードで描くので画像ファイルは不要 */
'use strict';
let PAL = PALETTES[0], palIdx = 0;
const hexA = (h, a) => `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`;

/* 筆線：点列を滑らかにつなぎ、入り抜きのある太さで塗る */
const PROF = {
  taper: u => Math.pow(Math.sin(Math.PI * clamp(u, .02, .98)), .6),
  out: u => Math.pow(1 - u, .55) * Math.min(1, .35 + u * 8),
  in: u => Math.pow(u, .6),
  flat: u => Math.min(1, u * 9 + .4, (1 - u) * 9 + .4),
};
function brush(c, pts, w, prof = 'taper', col, rough = .1) {
  const f = PROF[prof], L = [], R = [], n = pts.length;
  const P = i => pts[clamp(i, 0, n - 1)];
  const seg = Math.max(4, Math.ceil(26 / n));
  let px, py;
  for (let i = 0; i < n - 1; i++) for (let j = 0; j <= (i === n - 2 ? seg : seg - 1); j++) {
    const t = j / seg, a = P(i - 1), b = P(i), d = P(i + 1), e = P(i + 2), t2 = t * t, t3 = t2 * t;
    const g = k => .5 * (2 * b[k] + (d[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t2 + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t3);
    const h = k => .5 * ((d[k] - a[k]) + 2 * (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t + 3 * (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t2);
    px = g(0); py = g(1); let tx = h(0), ty = h(1); const m = Math.hypot(tx, ty) || 1; tx /= m; ty /= m;
    const ww = w * .5 * f((i + t) / (n - 1)) * (1 + (Math.random() - .5) * rough * 2);
    L.push([px - ty * ww, py + tx * ww]); R.push([px + ty * ww, py - tx * ww]);
  }
  if (col) c.fillStyle = col;
  c.beginPath(); L.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]));
  for (let i = R.length - 1; i >= 0; i--) c.lineTo(R[i][0], R[i][1]);
  c.closePath(); c.fill();
}
function blob(c, x, y, r, rough = .2, sy = 1) {
  const n = 14; c.beginPath(); const rs = [];
  for (let i = 0; i < n; i++) rs.push(r * (1 + (Math.random() - .5) * 2 * rough));
  for (let i = 0; i <= n; i++) {
    const a = i / n * TAU, b = (i + 1) / n * TAU, r1 = rs[i % n], r2 = rs[(i + 1) % n];
    const x1 = x + Math.cos(a) * r1, y1 = y + Math.sin(a) * r1 * sy, x2 = x + Math.cos(b) * r2, y2 = y + Math.sin(b) * r2 * sy;
    i ? c.quadraticCurveTo(x1, y1, (x1 + x2) / 2, (y1 + y2) / 2) : c.moveTo((x1 + x2) / 2, (y1 + y2) / 2);
  }
  c.fill();
}
const poly = (c, pts) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); };
const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };

/* ---------- 背景 ---------- */
function paintPaper(cv, w, h, idx, seed = 1) {
  const P = PALETTES[idx], c = cv.getContext('2d'); cv.width = w; cv.height = h;
  const old = Math.random; let s = seed * 7919 + idx * 104729 + 1;
  Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  try {
    const u = Math.min(w, h) / 600;
    c.fillStyle = P.paper; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
      const x = rnd(w), y = rnd(h), r = rnd(120, 340) * u, g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, hexA(P.deep, .42)); g.addColorStop(1, hexA(P.deep, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    c.lineWidth = Math.max(.6, .7 * u);
    for (let i = 0; i < 620; i++) {
      const x = rnd(w), y = rnd(h), a = rnd(TAU), l = rnd(4, 26) * u;
      c.strokeStyle = i % 2 ? hexA(P.ink, .045) : 'rgba(255,255,255,.12)';
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + .5) * l * 1.6, y + Math.sin(a + .5) * l * 1.6); c.stroke();
    }
    const mist = (yy, a) => { const g = c.createLinearGradient(0, yy - 60 * u, 0, yy + 70 * u); g.addColorStop(0, hexA(P.paper, 0)); g.addColorStop(.6, hexA(P.paper, a)); g.addColorStop(1, hexA(P.paper, 0)); c.fillStyle = g; c.fillRect(0, yy - 60 * u, w, 130 * u); };
    const ridge = (base, amp, a, step = 60) => {
      c.beginPath(); c.moveTo(0, base); let y = base - rnd(amp);
      for (let x = 0; x <= w + step * u; x += step * u) { const ny = base - rnd(amp); c.quadraticCurveTo(x - step * u * .5, y - rnd(amp * .25), x, (y + ny) / 2); y = ny; }
      c.lineTo(w, base); c.closePath();
      const g = c.createLinearGradient(0, base - amp, 0, base); g.addColorStop(0, hexA(P.wash, a)); g.addColorStop(1, hexA(P.wash, 0)); c.fillStyle = g; c.fill();
    };
    const top = h * .3;
    if (idx === 0) {
      for (let k = 0; k < 24; k++) {
        const side = k % 2, x = side ? w - Math.pow(Math.random(), 1.6) * w * .3 : Math.pow(Math.random(), 1.6) * w * .3, a = rnd(.05, .2), bw = rnd(5, 13) * u, lean = rnd(-26, 26) * u;
        c.fillStyle = hexA(P.wash, a);
        for (let y = h * rnd(.6, 1), i = 0; y > 0; y -= 92 * u, i++) { const q = 1 - y / h; brush(c, [[x + lean * q, y], [x + lean * (q + .15), y - 86 * u]], bw, 'flat', null, .04); }
        for (let i = 0; i < 6; i++) { const y = rnd(h * .55), ox = x + rnd(-10, 10) * u, an = rnd(.2, 2.9), l = rnd(26, 58) * u; brush(c, [[ox, y], [ox + Math.cos(an) * l * .5, y + Math.sin(an) * l * .45], [ox + Math.cos(an) * l, y + Math.sin(an) * l]], 8 * u, 'taper', hexA(P.wash, a * 1.15)); }
      }
    } else if (idx === 1) {
      ridge(top, h * .22, .16, 90); mist(top * .8, .6);
      const cx = w * .72, by = top * 1.06, k = u * 1.15; c.fillStyle = hexA(P.wash, .24);
      for (let i = 0; i < 3; i++) { const y = by - i * 48 * k, hw = (92 - i * 20) * k; brush(c, [[cx - hw, y], [cx - hw * .6, y - 13 * k], [cx, y - 23 * k], [cx + hw * .6, y - 13 * k], [cx + hw, y]], 17 * k, 'taper'); c.fillRect(cx - hw * .5, y, hw, 30 * k); }
      brush(c, [[cx, by - 118 * k], [cx, by - 190 * k]], 6 * k, 'out');
      const tx = w * .2; for (const o of [-34, 34]) brush(c, [[tx + o * k, by + 26 * k], [tx + o * .86 * k, by - 84 * k]], 9 * k, 'flat', hexA(P.red, .2));
      brush(c, [[tx - 60 * k, by - 90 * k], [tx, by - 83 * k], [tx + 60 * k, by - 90 * k]], 12 * k, 'flat', hexA(P.red, .2)); brush(c, [[tx - 42 * k, by - 58 * k], [tx + 42 * k, by - 58 * k]], 7 * k, 'flat', hexA(P.red, .18));
    } else if (idx === 2) {
      ridge(top * .8, h * .26, .3, 130); ridge(top * 1.1, h * .2, .2, 90); mist(top, .85);
      for (let i = 0; i < 9; i++) { const x = (i < 5 ? rnd(.22) : rnd(.78, 1)) * w, y = top * rnd(1, 1.35), k = rnd(.6, 1.2) * u; brush(c, [[x, y], [x + 4 * k, y - 80 * k]], 6 * k, 'out', hexA(P.wash, .32)); for (let j = 0; j < 5; j++) brush(c, [[x - (30 - j * 5) * k, y - (12 + j * 14) * k], [x, y - (22 + j * 14) * k], [x + (30 - j * 5) * k, y - (12 + j * 14) * k]], 8 * k, 'taper', hexA(P.wash, .26)); }
      c.fillStyle = 'rgba(255,255,255,.6)'; for (let i = 0; i < 130; i++) dot(c, rnd(w), rnd(h), rnd(.8, 3) * u);
    } else if (idx === 3) {
      c.fillStyle = hexA(P.red, .16); dot(c, w * .26, top * .6, 58 * u);
      const cx = w * .62, by = top * 1.12, k = u * 1.25;
      for (let i = 0; i < 4; i++) { const y = by - i * 42 * k, hw = (108 - i * 21) * k; c.fillStyle = hexA(P.wash, .2); c.fillRect(cx - hw * .62, y - 4 * k, hw * 1.24, 32 * k); brush(c, [[cx - hw, y], [cx - hw * .55, y - 12 * k], [cx, y - 20 * k], [cx + hw * .55, y - 12 * k], [cx + hw, y]], 16 * k, 'taper', hexA(P.wash, .36)); }
      ridge(top * 1.25, h * .09, .18, 70); mist(top * 1.25, .5);
      for (let i = 0; i < 46; i++) { c.fillStyle = hexA(P.red, rnd(.06, .22)); dot(c, rnd(w), rnd(h), rnd(1, 3) * u); }
    } else {
      const r = Math.min(w, h) * .3, cx = w / 2, cy = h / 2;
      for (let j = 0; j < 9; j++) { const p = [], o = rnd(-9, 9) * u; for (let i = 0; i <= 14; i++) { const a = -2 + i / 14 * 5.8; p.push([cx + Math.cos(a) * (r + o), cy + Math.sin(a) * (r + o)]); } brush(c, p, rnd(3, 13) * u, 'out', hexA(P.ink, .05)); }
      c.fillStyle = hexA(P.ink, .4); for (let i = 0; i < 70; i++) dot(c, rnd(w), rnd(h), rnd(.4, 1.3) * u);
    }
    const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .4, w / 2, h / 2, Math.hypot(w, h) * .56);
    g.addColorStop(0, hexA(P.deep, 0)); g.addColorStop(1, hexA(idx === 4 ? '#0a0d18' : P.wash, .26)); c.fillStyle = g; c.fillRect(0, 0, w, h);
  } finally { Math.random = old; }
}

/* 斬った跡：墨の飛沫 */
function splat(c, x, y, r, ang, col) {
  c.fillStyle = col; blob(c, x, y, r, .32, .8);
  for (let i = 0; i < 9; i++) { const a = ang + (Math.random() - .5) * 1.5, d = r * rnd(.9, 4), q = r * rnd(.06, .3); blob(c, x + Math.cos(a) * d, y + Math.sin(a) * d * .8, q, .3); }
  for (let i = 0; i < 3; i++) { const a = ang + (Math.random() - .5) * .8, d = r * rnd(1.5, 3.6); brush(c, [[x, y], [x + Math.cos(a) * d, y + Math.sin(a) * d * .8]], r * rnd(.15, .5), 'out'); }
}

/* ---------- 人物（原点＝足もと） ---------- */
const SPR = new Map(); let sprScale = 2;
const DRAW = {
  player(c, P) {
    const k = P.ink;
    brush(c, [[-6, -14], [-9, -2]], 6, 'flat', k); brush(c, [[6, -14], [9, -1]], 6, 'flat', k);
    const g = c.createLinearGradient(0, -46, 0, -6); g.addColorStop(0, k); g.addColorStop(.6, hexA(k, .93)); g.addColorStop(1, hexA(P.wash, .92)); c.fillStyle = g;
    poly(c, [[-7, -46], [7, -46], [14, -26], [17, -8], [11, -11], [7, -5], [1, -10], [-5, -4], [-10, -10], [-17, -6], [-14, -26]]);
    brush(c, [[-3, -42], [2, -28], [-2, -12]], 1.6, 'taper', hexA(P.paper, .5));
    c.fillStyle = hexA(P.paper, .96); blob(c, 2, -48, 6.5, .06);
    c.fillStyle = k; c.beginPath(); c.moveTo(-23, -48); c.quadraticCurveTo(-9, -57, 1, -67); c.quadraticCurveTo(11, -57, 25, -48); c.quadraticCurveTo(1, -42, -23, -48); c.fill();
    for (const q of [-13, -5, 5, 14]) brush(c, [[1, -65], [q, -49]], 1, 'taper', hexA(P.paper, .35));
  },
  gaki(c, P) {
    const k = P.ink;
    brush(c, [[-5, -12], [-10, -6], [-8, 0]], 5, 'flat', k); brush(c, [[5, -12], [9, -6], [8, 0]], 5, 'flat', k);
    c.fillStyle = k; blob(c, 0, -17, 11, .1); c.fillStyle = hexA(P.wash, .55); blob(c, 2, -15, 6, .12); c.fillStyle = k;
    brush(c, [[7, -24], [16, -20], [21, -11]], 4.5, 'flat', k); brush(c, [[-7, -24], [-14, -18], [-13, -9]], 4.5, 'flat', k);
    blob(c, 5, -33, 9, .1); for (const a of [-2.6, -2.1, -1.6]) brush(c, [[4, -38], [4 + Math.cos(a) * 11, -37 + Math.sin(a) * 9]], 2.5, 'out', k);
    c.fillStyle = P.paper; dot(c, 5, -34, 1.9); dot(c, 10.5, -33.5, 1.9); brush(c, [[4, -28], [8, -27], [12, -29]], 1.8, 'taper');
  },
  onibi(c, P) {
    const col = palIdx === 4 ? '#8fb4e0' : '#3f6f8c';
    c.fillStyle = hexA(col, .16); blob(c, 0, -22, 20, .12); c.fillStyle = hexA(col, .5);
    c.beginPath(); c.moveTo(-3, -50); c.quadraticCurveTo(15, -34, 13, -20); c.arc(0, -19, 13, 0, Math.PI); c.quadraticCurveTo(-14, -34, -3, -50); c.fill();
    c.fillStyle = P.ink; c.beginPath(); c.moveTo(0, -36); c.quadraticCurveTo(8, -26, 7, -18); c.arc(0, -18, 7, 0, Math.PI); c.quadraticCurveTo(-7, -28, 0, -36); c.fill();
    c.fillStyle = P.paper; dot(c, 1, -20, 1.6); dot(c, 5, -20, 1.4);
  },
  foot(c, P, big) {
    const k = P.ink; brush(c, [[-5, -14], [-7, 0]], 6, 'flat', k); brush(c, [[5, -14], [8, 0]], 6, 'flat', k);
    c.fillStyle = k; poly(c, [[-8, -39], [8, -39], [12, -20], [13, -9], [-13, -9], [-12, -20]]);
    for (const y of [-31, -25, -19]) brush(c, [[-9, y], [9, y]], 1.4, 'flat', hexA(P.paper, .4));
    c.fillStyle = hexA(P.paper, .92); blob(c, 2, -43, 5.5, .06); c.fillStyle = k; dot(c, 5, -43, 1);
    c.fillStyle = k; c.beginPath(); c.moveTo(-14, -45); c.quadraticCurveTo(0, -61, 16, -45); c.quadraticCurveTo(1, -48, -14, -45); c.fill();
  },
  yumi(c, P) {
    brush(c, [[-9, -40], [-15, -56]], 3, 'flat', P.wash); brush(c, [[-6, -40], [-10, -58]], 3, 'flat', P.wash);
    DRAW.foot(c, P); brush(c, [[13, -58], [23, -44], [22, -28], [13, -10]], 3.4, 'taper', P.ink); c.strokeStyle = hexA(P.ink, .6); c.lineWidth = .8; c.beginPath(); c.moveTo(13, -57); c.lineTo(13, -11); c.stroke(); brush(c, [[4, -34], [20, -33]], 4, 'flat', P.ink);
  },
  yari(c, P) {
    brush(c, [[-10, -18], [-12, -76]], 2.2, 'flat', P.ink); c.fillStyle = hexA(P.red, .85); poly(c, [[-12, -76], [-27, -73], [-25, -46], [-11, -48]]);
    DRAW.foot(c, P); brush(c, [[-22, -20], [34, -34]], 2.8, 'flat', P.ink); poly(c, [[33, -37], [49, -38], [34, -31]]);
  },
  kasa(c, P) {
    const k = P.ink; brush(c, [[0, -18], [1, -3]], 6, 'flat', k); brush(c, [[-1, -2], [10, -1]], 5, 'taper', k);
    c.fillStyle = hexA(P.wash, .95); c.beginPath(); c.moveTo(0, -64); c.quadraticCurveTo(-8, -38, -23, -18); c.quadraticCurveTo(-15, -13, -11, -18); c.quadraticCurveTo(-5, -12, 0, -17); c.quadraticCurveTo(6, -12, 11, -18); c.quadraticCurveTo(16, -13, 23, -18); c.quadraticCurveTo(8, -38, 0, -64); c.fill();
    for (const x of [-11, 0, 11]) brush(c, [[0, -63], [x * .4, -40], [x, -17]], 1.8, 'flat', k); brush(c, [[0, -60], [0, -71]], 3, 'out', k);
    c.fillStyle = P.paper; blob(c, 4, -34, 7, .05); c.fillStyle = k; dot(c, 6, -34, 3.2); brush(c, [[2, -22], [7, -15], [5, -6]], 5, 'out', P.red);
  },
  oni(c, P, red) {
    const k = P.ink; brush(c, [[-12, -24], [-15, 0]], 14, 'flat', k); brush(c, [[12, -24], [15, 0]], 14, 'flat', k);
    c.fillStyle = k; c.beginPath(); c.moveTo(-26, -58); c.quadraticCurveTo(0, -76, 26, -58); c.quadraticCurveTo(27, -34, 19, -19); c.lineTo(-19, -19); c.quadraticCurveTo(-27, -34, -26, -58); c.fill();
    c.fillStyle = hexA(P.wash, .6); blob(c, 5, -42, 14, .1);
    c.fillStyle = hexA(red ? P.red : P.paper, .5); poly(c, [[-19, -27], [19, -27], [21, -13], [9, -17], [2, -10], [-7, -17], [-21, -12]]);
    brush(c, [[-24, -56], [-34, -40], [-31, -23]], 12, 'flat', k); brush(c, [[22, -56], [35, -46], [38, -33]], 12, 'flat', k);
    if (red) for (let i = 0; i < 11; i++) { const a = -Math.PI + i * .24 - .25; brush(c, [[4, -76], [4 + Math.cos(a) * 17, -77 + Math.sin(a) * 15], [Math.cos(a) * 28 - 4, -70 + Math.sin(a) * 21]], 6, 'out', P.red); }
    c.fillStyle = k; blob(c, 6, -73, 13, .07); brush(c, [[0, -82], [-4, -92], [-2, -100]], 6, 'out', red ? P.paper : k); brush(c, [[11, -83], [16, -92], [16, -100]], 6, 'out', red ? P.paper : k);
    c.fillStyle = P.paper; dot(c, 7, -75, 2.2); dot(c, 14, -74, 2.2); brush(c, [[4, -66], [10, -64], [16, -66]], 2, 'taper'); poly(c, [[6, -65], [8, -70], [9, -65]]); poly(c, [[13, -65], [15, -70], [16, -65]]);
    brush(c, [[36, -30], [50, -66], [58, -84]], 15, 'in', k); c.fillStyle = hexA(P.paper, .75); for (const q of [[47, -62], [52, -70], [51, -79], [57, -78]]) dot(c, q[0], q[1], 1.6);
  },
  shuten(c, P) { DRAW.oni(c, P, true); },
  kappa(c, P) {
    const k = P.ink; brush(c, [[-5, -12], [-10, -5], [-9, 0]], 6, 'flat', k); brush(c, [[5, -12], [10, -5], [11, 0]], 6, 'flat', k);
    c.fillStyle = hexA(P.wash, 1); blob(c, -5, -24, 14, .07); c.fillStyle = k; blob(c, 3, -22, 9.5, .08);
    for (const a of [2.2, 3, 3.9]) brush(c, [[-5, -24], [-5 + Math.cos(a) * 13, -24 + Math.sin(a) * 13]], 1.4, 'flat', k);
    brush(c, [[8, -28], [17, -24], [21, -16]], 5, 'flat', k); c.fillStyle = k; blob(c, 5, -39, 9, .07);
    for (const x of [-4, 0, 11, 14]) brush(c, [[x, -44], [x + (x < 5 ? -4 : 4), -36]], 3, 'out', k);
    c.fillStyle = '#6fa0b0'; c.beginPath(); c.ellipse(5, -47, 7.5, 2.6, 0, 0, TAU); c.fill(); c.fillStyle = P.paper; dot(c, 5, -40, 1.8); dot(c, 11, -39.5, 1.8); c.fillStyle = '#a98a3c'; poly(c, [[9, -37], [20, -34], [9, -31]]);
  },
  wings(c, P, s) {
    for (const d of [-1, 1]) for (let i = 0; i < 6; i++) { const a = -2.6 + i * .3; brush(c, [[d * 5, -38], [d * (6 - Math.cos(a) * 17 * s), -44 + Math.sin(a) * 14 * s], [d * (8 - Math.cos(a) * 34 * s), -34 + Math.sin(a) * 30 * s]], 8 * s, 'taper', i % 2 ? hexA(P.wash, .95) : P.ink); }
  },
  tengu(c, P) {
    const k = P.ink; DRAW.wings(c, P, 1); brush(c, [[-4, -14], [-5, 0]], 4, 'flat', k); brush(c, [[4, -14], [6, 0]], 4, 'flat', k);
    c.fillStyle = k; poly(c, [[-7, -40], [7, -40], [11, -10], [3, -13], [-4, -8], [-11, -11]]); blob(c, 2, -45, 8, .06); c.fillStyle = '#a98a3c'; poly(c, [[7, -49], [22, -43], [7, -41]]); c.fillStyle = P.paper; dot(c, 5, -47, 1.9);
    c.fillStyle = k; poly(c, [[-2, -52], [6, -52], [2, -58]]); brush(c, [[10, -30], [30, -36]], 2.4, 'taper', k);
  },
  daitengu(c, P) {
    const k = P.ink; DRAW.wings(c, P, 1.55); brush(c, [[-6, -16], [-7, 0]], 6, 'flat', k); brush(c, [[6, -16], [8, 0]], 6, 'flat', k);
    c.fillStyle = hexA(P.paper, .96); poly(c, [[-12, -50], [12, -50], [18, -26], [18, -9], [6, -14], [-4, -8], [-18, -10], [-18, -26]]);
    brush(c, [[-11, -50], [-16, -28], [-17, -9]], 3.4, 'flat', k); brush(c, [[11, -50], [16, -28], [17, -9]], 3.4, 'flat', k); brush(c, [[-9, -48], [3, -32], [10, -48]], 3.2, 'flat', k); brush(c, [[-15, -27], [15, -27]], 5, 'flat', k);
    for (const y of [-41, -34]) { c.fillStyle = P.red; dot(c, -5, y, 2.4); dot(c, 7, y, 2.4); }
    for (let i = 0; i < 8; i++) { const a = -3.3 + i * .36; brush(c, [[2, -60], [2 + Math.cos(a) * 21, -60 + Math.sin(a) * 19]], 6, 'out', hexA(P.wash, .95)); }
    c.fillStyle = P.red; blob(c, 3, -59, 10, .05); brush(c, [[9, -59], [20, -61], [31, -63]], 6, 'out', P.red); c.fillStyle = P.paper; dot(c, 3, -62, 2.2); dot(c, 10, -62, 2.2); c.fillStyle = k; dot(c, 3.6, -62, 1); dot(c, 10.6, -62, 1); brush(c, [[-1, -66], [5, -65]], 2.6, 'taper', k);
    poly(c, [[-3, -69], [9, -69], [3, -78]]); brush(c, [[17, -34], [28, -46]], 4, 'flat', k); for (let i = 0; i < 5; i++) { const a = -1.6 + i * .34; brush(c, [[28, -46], [28 + Math.cos(a) * 26, -46 + Math.sin(a) * 26]], 9, 'in', hexA(P.wash, .95)); }
  },
  onmyo(c, P) {
    const k = P.ink; c.fillStyle = hexA(P.paper, .97); poly(c, [[-9, -44], [9, -44], [17, -22], [20, 0], [-20, 0], [-17, -22]]);
    brush(c, [[-8, -44], [-16, -22], [-20, 0]], 2.8, 'flat', k); brush(c, [[8, -44], [16, -22], [20, 0]], 2.8, 'flat', k); brush(c, [[-20, -1], [0, 1], [20, -1]], 3, 'flat', k); brush(c, [[-8, -43], [2, -30], [1, 0]], 1.6, 'flat', k);
    c.fillStyle = hexA(P.wash, .75); poly(c, [[7, -38], [27, -34], [25, -19], [10, -24]]); c.fillStyle = hexA(P.paper, .98); blob(c, 2, -49, 7, .05); c.fillStyle = k; blob(c, 0, -55, 7, .06, .6);
    brush(c, [[1, -56], [0, -70], [-7, -78]], 9, 'out', k); dot(c, 3, -49, 1); dot(c, 7, -49, 1);
    c.fillStyle = P.paper; c.fillRect(24, -46, 8, 15); c.strokeStyle = k; c.lineWidth = 1; c.strokeRect(24, -46, 8, 15); brush(c, [[28, -44], [28, -34]], 1.8, 'flat', P.red);
  },
  yoroi(c, P) {
    const k = P.ink; brush(c, [[-8, -18], [-11, 0]], 10, 'flat', k); brush(c, [[8, -18], [11, 0]], 10, 'flat', k); c.fillStyle = k; poly(c, [[-14, -52], [14, -52], [17, -28], [20, -13], [-20, -13], [-17, -28]]);
    for (const y of [-45, -38, -31, -24, -17]) brush(c, [[-14, y], [14, y]], 1.6, 'flat', hexA(P.red, .75));
    c.fillStyle = k; poly(c, [[-14, -53], [-27, -47], [-28, -29], [-16, -32]]); poly(c, [[14, -53], [27, -47], [28, -29], [16, -32]]); for (const y of [-42, -36]) { brush(c, [[-27, y], [-16, y - 2]], 1.4, 'flat', hexA(P.paper, .5)); brush(c, [[16, y - 2], [27, y]], 1.4, 'flat', hexA(P.paper, .5)); }
    c.fillStyle = k; blob(c, 1, -59, 9, .05); poly(c, [[-14, -55], [-9, -67], [11, -67], [16, -55], [9, -58], [-7, -58]]); c.fillStyle = P.paper; dot(c, 3, -59, 1.5); dot(c, 8, -59, 1.5);
    brush(c, [[2, -67], [-7, -73], [-12, -84]], 4, 'out', '#a98a3c'); brush(c, [[2, -67], [11, -73], [16, -84]], 4, 'out', '#a98a3c');
    c.fillStyle = P.wash; poly(c, [[21, -48], [35, -45], [35, -12], [21, -8]]); brush(c, [[28, -45], [28, -11]], 2, 'flat', k);
  },
  kumo(c, P, big) {
    const k = P.ink; for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { const f = -9 + i * 6; brush(c, [[d * 5, -13], [d * (17 + i * 2), -30 + i * 3], [d * (21 + Math.abs(i - 1.5) * 5), f * .5 - 1]], 3.6, 'out', k); }
    c.fillStyle = k; blob(c, -4, -17, 13, .1, .85); c.fillStyle = hexA(P.red, .8); poly(c, [[-9, -25], [-1, -25], [-5, -18]]); poly(c, [[-5, -18], [-9, -11], [-1, -11]]); c.fillStyle = k; blob(c, 10, -14, 7, .08); c.fillStyle = P.paper; dot(c, 11, -16, 1.4); dot(c, 14.5, -14.5, 1.4); dot(c, 8, -17.5, 1);
  },
  jorogumo(c, P) {
    const k = P.ink; for (const d of [-1, 1]) for (let i = 0; i < 4; i++) brush(c, [[d * 9, -24], [d * (32 + i * 6), -60 + i * 9], [d * (43 + i * 4), -34 + i * 9], [d * (47 - i * 5), -7 + i * 4]], 6.5, 'out', k);
    c.fillStyle = k; blob(c, -8, -23, 21, .07, .8); for (const [x, y] of [[-17, -29], [-7, -34], [-14, -18], [-3, -20]]) brush(c, [[x - 4, y], [x + 4, y + 2]], 3, 'taper', '#a98a3c');
    c.fillStyle = hexA(P.paper, .97); poly(c, [[-9, -66], [9, -66], [16, -44], [15, -22], [-13, -22], [-14, -44]]); brush(c, [[-8, -66], [-14, -44], [-13, -22]], 2.6, 'flat', k); brush(c, [[8, -66], [15, -44], [15, -22]], 2.6, 'flat', k);
    c.fillStyle = P.red; c.fillRect(-13, -47, 28, 10); brush(c, [[-7, -65], [3, -50], [9, -65]], 2.4, 'flat', k); brush(c, [[-2, -86], [-15, -70], [-14, -42], [-19, -24]], 11, 'out', k); brush(c, [[5, -86], [15, -72], [14, -52]], 7, 'out', k);
    c.fillStyle = hexA(P.paper, .99); blob(c, 3, -75, 8.5, .04); c.fillStyle = k; c.beginPath(); c.ellipse(1, -83, 11, 7, -.1, 0, TAU); c.fill(); blob(c, -2, -92, 6, .06); brush(c, [[-10, -95], [10, -89]], 1.8, 'flat', '#a98a3c'); brush(c, [[1, -76], [4, -75]], 1.4, 'taper', k); brush(c, [[7, -75], [10, -76]], 1.4, 'taper', k); c.fillStyle = P.red; dot(c, 6, -70, 1.6);
  },
  kage(c, P) {
    const k = P.ink; c.fillStyle = hexA(k, .3); blob(c, 0, -28, 21, .24, 1.3); const g = c.createLinearGradient(0, -60, 0, 0); g.addColorStop(0, k); g.addColorStop(.6, hexA(k, .85)); g.addColorStop(1, hexA(k, 0)); c.fillStyle = g;
    poly(c, [[-8, -46], [8, -46], [15, -20], [13, -1], [5, -9], [0, 0], [-7, -8], [-13, -1], [-15, -20]]); c.fillStyle = k; c.beginPath(); c.moveTo(-20, -47); c.quadraticCurveTo(1, -74, 22, -47); c.quadraticCurveTo(1, -40, -20, -47); c.fill(); c.fillStyle = P.red; dot(c, 4, -45, 1.6); dot(c, 10, -45, 1.6); brush(c, [[10, -28], [38, -36]], 3, 'out', k);
  },
  tamamo(c, P) {
    const k = P.ink, gold = '#a87f2c'; for (let i = 0; i < 9; i++) { const a = -Math.PI * .97 + i * Math.PI * .117, l = 61 - Math.abs(i - 4) * 2, x = Math.cos(a), y = Math.sin(a); const pt = [[-4, -25], [-6 + x * l * .5 - y * 8, -25 + y * l * .55], [-6 + x * l, -28 + y * l]]; brush(c, pt, 16, 'taper', k); brush(c, pt, 12, 'taper', i % 2 ? hexA(P.paper, .95) : '#d9b878'); brush(c, [pt[1], pt[2]], 7, 'in', hexA(P.red, .4)); }
    c.fillStyle = hexA(P.paper, .98); poly(c, [[-10, -52], [10, -52], [19, -26], [25, 0], [-23, 0], [-17, -26]]); brush(c, [[-9, -52], [-16, -26], [-23, 0]], 3, 'flat', k); brush(c, [[9, -52], [18, -26], [25, 0]], 3, 'flat', k); brush(c, [[-23, -1], [25, -1]], 3, 'flat', k);
    c.fillStyle = hexA(P.red, .92); poly(c, [[-14, -35], [15, -35], [18, -24], [-17, -24]]); poly(c, [[-3, -24], [7, -24], [12, 0], [-6, 0]]); brush(c, [[-7, -51], [2, -38], [9, -51]], 2.4, 'flat', k);
    brush(c, [[-4, -70], [-14, -54], [-13, -26]], 9, 'out', k); c.fillStyle = hexA(P.paper, .99); blob(c, 3, -60, 9, .04); c.fillStyle = k; c.beginPath(); c.ellipse(1, -67, 11.5, 7, 0, 0, TAU); c.fill(); poly(c, [[-9, -69], [-8, -86], [0, -72]]); poly(c, [[4, -73], [12, -86], [12, -68]]); c.fillStyle = gold; poly(c, [[-7, -72], [-7, -80], [-3, -73]]); poly(c, [[7, -73], [11, -80], [10, -71]]);
    brush(c, [[0, -61], [4, -60]], 1.8, 'taper', P.red); brush(c, [[7, -60], [11, -61]], 1.8, 'taper', P.red); c.fillStyle = P.red; dot(c, 6, -55, 1.4); dot(c, 4, -66, 1.2);
  },
  jibun(c, P) {
    P = { ...P, ink: palIdx === 4 ? '#8c97ba' : P.ink }; DRAW.player(c, P); for (let i = 0; i < 6; i++) { const y = -44 + i * 7; brush(c, [[-15 + i, y], [-26 - rnd(10), y + rnd(-4, 6)]], 4, 'out', hexA(P.ink, .6)); } c.fillStyle = P.red; dot(c, 5, -47, 1.8);
  },
};
function sprite(key) {
  const id = key + palIdx; let s = SPR.get(id); if (s) return s;
  const cv = document.createElement('canvas'), W = 200, H = 150, ox = 100, oy = 125; cv.width = Math.ceil(W * sprScale); cv.height = Math.ceil(H * sprScale);
  const c = cv.getContext('2d'); c.scale(sprScale, sprScale); c.translate(ox, oy); c.lineCap = c.lineJoin = 'round'; DRAW[key](c, PAL);
  s = { cv, W, H, ox, oy }; SPR.set(id, s); return s;
}
function drawSprite(c, key, x, y, o = {}) {
  const s = sprite(key), sc = o.s || 1; c.save(); c.translate(x, y); if (o.rot) c.rotate(o.rot); c.scale(sc * (o.flip ? -1 : 1) * (o.sx || 1), sc * (o.sy || 1)); if (o.a !== undefined) c.globalAlpha *= o.a;
  c.drawImage(s.cv, -s.ox, -s.oy, s.W, s.H); c.restore();
}
