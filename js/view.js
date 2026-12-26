/* 画面への描画 */
'use strict';
const cv = document.getElementById('c'), cx = cv.getContext('2d');
const HUD_FONT = '"Hiragino Mincho ProN","Yu Mincho","YuMincho","Noto Serif JP","Noto Serif CJK JP","BIZ UDPMincho",serif';
const View = {
  cw: 0, ch: 0, dpr: 1, s: 1, ox: 0, oy: 0, portrait: false, bg: document.createElement('canvas'), dec: document.createElement('canvas'), ds: 1, ins: { t: 0, r: 0, b: 0, l: 0 }, btn: {},
  rebuild(force) {
    const cw = innerWidth, ch = innerHeight, dpr = Math.min(2, devicePixelRatio || 1); if (!force && cw === this.cw && ch === this.ch && dpr === this.dpr) return;
    const q = getComputedStyle(document.getElementById('safe')); this.ins = { t: parseFloat(q.paddingTop) || 0, r: parseFloat(q.paddingRight) || 0, b: parseFloat(q.paddingBottom) || 0, l: parseFloat(q.paddingLeft) || 0 };
    Object.assign(this, { cw, ch, dpr, portrait: ch > cw }); cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    const I = this.ins, top = I.t + (this.portrait ? 74 : 34), bot = I.b + (this.portrait ? clamp(ch * .19, 118, 210) : 6), aw = cw - I.l - I.r, ah = ch - top - bot, asp = clamp(aw / ah, .5, 2.4), oW = W, oH = H;
    H = Math.sqrt(510000 / asp); W = H * asp; this.s = Math.min(aw / W, ah / H); this.ox = I.l + (aw - W * this.s) / 2; this.oy = top + (ah - H * this.s) / 2;
    const fx = W / oW, fy = H / oH; if (fx !== 1 || fy !== 1) { const mv = o => { o.x *= fx; o.y *= fy; }; if (G.p) { mv(G.p); G.p.scarf.forEach(mv); } for (const l of [G.foes, G.shots, G.haz, G.zones, G.fx, G.nums, G.spawns]) l.forEach(mv); }
    sprScale = clamp(this.s * dpr * 1.25, 1, 3); SPR.clear(); paintPaper(this.bg, cv.width, cv.height, palIdx, 3); G.bgReady = true;
    const ns = this.s * Math.min(dpr, 1.5), old = this.dec, n = document.createElement('canvas'); n.width = Math.ceil(W * ns); n.height = Math.ceil(H * ns); if (old.width > 1 && G.decals) n.getContext('2d').drawImage(old, 0, 0, n.width, n.height); this.dec = n; this.ds = ns;
    const L = S.opt.lefty, big = Math.min(cw, ch) > 600 ? 1.25 : 1, X = v => L ? I.l + v : cw - I.r - v, bY = ch - I.b; this.big = big;
    this.btn = { atk: { x: X(66 * big), y: bY - 66 * big, r: 44 * big, t: '斬' }, dash: { x: X(156 * big), y: bY - 50 * big, r: 31 * big, t: '避' }, art: { x: X(this.portrait ? 142 * big : 72 * big), y: bY - (this.portrait ? 124 : 156) * big, r: 31 * big, t: '術' } };
    this.stick0 = { x: L ? cw - I.r - 92 * big : I.l + 92 * big, y: bY - 84 * big };
  },
  clearDecals() { G.decals = true; this.dec.getContext('2d').clearRect(0, 0, this.dec.width, this.dec.height); },
  fadeDecals() { const c = this.dec.getContext('2d'); c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(0, 0, this.dec.width, this.dec.height); c.restore(); },
  stain(x, y, r, a, big) { const c = this.dec.getContext('2d'); c.save(); c.scale(this.ds, this.ds); splat(c, x, y, r * (big ? 1.8 : 1), a, hexA(PAL.ink, big ? .3 : .2)); if (Math.random() < .3 || big) splat(c, x + rnd(-10, 10), y, r * .3, a, hexA(PAL.red, .28)); c.restore(); },
  painting(win) {
    const w = 1000, h = Math.round(1000 * H / W), pad = 46, o = document.createElement('canvas'); o.width = w + pad * 2; o.height = h + pad * 2 + 74; const c = o.getContext('2d'), r = G.run;
    c.fillStyle = '#2b2622'; c.fillRect(0, 0, o.width, o.height); const t = document.createElement('canvas'); paintPaper(t, w, h, palIdx, 3); c.drawImage(t, pad, pad); c.save(); c.globalAlpha = 1; c.drawImage(this.dec, pad, pad, w, h); c.restore();
    c.save(); c.translate(pad + w / 2, pad + h * .62); c.scale(2.6, 2.6); drawSprite(c, 'player', 0, 0); brush(c, [[-3, -43], [-22, -40], [-40, -46], [-60, -38]], 6, 'out', PAL.red); c.restore();
    c.fillStyle = PAL.red; c.fillRect(pad + w - 92, pad + h - 92, 58, 58); c.fillStyle = PAL.paper; c.font = `600 25px ${HUD_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('墨', pad + w - 63, pad + h - 77); c.fillText('斬', pad + w - 63, pad + h - 49);
    c.fillStyle = '#e9dfc9'; c.textAlign = 'left'; c.font = `26px ${HUD_FONT}`; c.fillText(`${win ? '完' : '未完'}　${WEAPONS[r.weapon].n}　${r.kills}体　${mmss(r.time)}`, pad, h + pad * 2 + 18); return o;
  },
};
const blue = () => palIdx === 4 ? '#8fb4e0' : '#285f8c';

function hazPath(c, h, k = 1) {
  c.beginPath(); switch (h.sh) {
    case 'circle': c.arc(h.x, h.y, h.r * k, 0, TAU); break; case 'cone': c.moveTo(h.x, h.y); c.arc(h.x, h.y, h.r * k, h.a - h.w / 2, h.a + h.w / 2); c.closePath(); break;
    case 'line': { const ca = Math.cos(h.a), sa = Math.sin(h.a), l = h.len * k, w = h.hw; c.moveTo(h.x - sa * w, h.y + ca * w); c.lineTo(h.x + ca * l - sa * w, h.y + sa * l + ca * w); c.lineTo(h.x + ca * l + sa * w, h.y + sa * l - ca * w); c.lineTo(h.x + sa * w, h.y - ca * w); c.closePath(); break; }
  }
}
function drawHaz(c, h) {
  const col = h.soft ? PAL.wash : h.block ? blue() : PAL.red, u = clamp(h.t / h.T, 0, 1), on = h.t >= h.T; c.save(); c.lineJoin = 'round';
  if (h.sh === 'ring') { if (on) { c.strokeStyle = hexA(col, .75); c.lineWidth = 9; c.beginPath(); c.arc(h.x, h.y, Math.max(1, h.cr || 0), 0, TAU); c.stroke(); c.strokeStyle = hexA(PAL.ink, .5); c.lineWidth = 3; c.beginPath(); c.arc(h.x, h.y, Math.max(1, (h.cr || 0) - 9), 0, TAU); c.stroke(); } else { c.strokeStyle = hexA(col, .6); c.lineWidth = 3; c.beginPath(); c.arc(h.x, h.y, 30 * u + 5, 0, TAU); c.stroke(); } }
  else if (h.sh === 'safe') { c.fillStyle = hexA(col, on ? .4 : .08 + u * .14); c.beginPath(); c.rect(0, 0, W, H); c.arc(h.x, h.y, h.r, 0, TAU, true); c.fill(); c.strokeStyle = hexA(PAL.ink, .8); c.lineWidth = 3; c.beginPath(); c.arc(h.x, h.y, h.r, 0, TAU); c.stroke(); c.beginPath(); c.arc(h.x, h.y, h.r + (1 - u) * 160, 0, TAU); c.lineWidth = 1.5; c.stroke(); }
  else {
    hazPath(c, h); c.fillStyle = hexA(col, on ? .4 : .1); c.fill(); c.strokeStyle = hexA(col, u > .72 ? .95 : .55); c.lineWidth = u > .72 ? 3.2 : 1.6; if (h.block) c.setLineDash([9, 6]); c.stroke(); c.setLineDash([]); if (!on) { hazPath(c, h, u); c.fillStyle = hexA(col, .17); c.fill(); }
    if (h.whirl && on) for (let i = 0; i < 4; i++) { c.strokeStyle = hexA(PAL.ink, .6); c.lineWidth = 3; const y = h.y - i * 17, r = h.r * (.45 + i * .17); c.beginPath(); c.ellipse(h.x, y, r, r * .32, 0, G.t * 7 + i, G.t * 7 + i + 4.4); c.stroke(); }
  } c.restore();
}
function drawArc(c, f) {
  const u = f.t / f.T; if (u < 0) return; const sw = Math.min(1, u * 2.8), al = 1 - Math.pow(u, 2), d = f.rev ? -1 : 1; c.save(); c.translate(f.x, f.y); c.scale(1, .86); c.rotate(f.a); c.globalAlpha = al * (f.pale ? .35 : .88); c.fillStyle = PAL.ink;
  if (f.thrust) { const L = f.r * sw; c.beginPath(); c.moveTo(12, -3); c.quadraticCurveTo(L * .6, -11 * (1 - u), L + 8, 0); c.quadraticCurveTo(L * .6, 11 * (1 - u), 12, 3); c.fill(); }
  else {
    const n = 22, w = f.w, a0 = -w / 2 * d, thick = f.r * (f.big ? .36 : .27) * (1 - u * .55); c.beginPath(); for (let i = 0; i <= n; i++) { const q = i / n * sw, a = a0 + w * q * d; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * f.r, Math.sin(a) * f.r); } for (let i = n; i >= 0; i--) { const q = i / n * sw, a = a0 + w * q * d, r = f.r - thick * Math.pow(Math.sin(Math.PI * Math.min(1, i / n * .97 + .03)), .8) * (.35 + .65 * i / n); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill();
    c.strokeStyle = PAL.ink; for (let i = 1; i < 4; i++) { c.globalAlpha = al * .32; c.lineWidth = 1.5; c.beginPath(); const r = f.r - thick - i * 5, e = a0 + w * sw * d; c.arc(0, 0, Math.max(2, r), a0 + d * w * sw * .3, e, d < 0); c.stroke(); }
  } c.restore();
}
function drawFx(c, f) {
  const u = clamp(f.t / f.T, 0, 1); c.save(); switch (f.k) {
    case 'ink': c.globalAlpha = 1 - u; c.fillStyle = PAL.ink; dot(c, f.x, f.y, f.r * (1 - u * .4)); break;
    case 'ring': c.globalAlpha = (1 - u) * .8; c.strokeStyle = f.c; c.lineWidth = (f.fat ? 11 : 4) * (1 - u) + 1; c.beginPath(); c.arc(f.x, f.y, lerp(f.r0, f.r1, 1 - Math.pow(1 - u, 3)), 0, TAU); c.stroke(); break;
    case 'arc': drawArc(c, f); break;
    case 'cut': { c.translate(f.x, f.y); c.rotate(f.a); c.globalAlpha = 1 - u * u; const w = f.w * (1 - u), L = f.len * Math.min(1, u * 5 + .3); c.fillStyle = PAL.ink; c.beginPath(); c.moveTo(-10, 0); c.quadraticCurveTo(L * .4, -w, L, 0); c.quadraticCurveTo(L * .5, w * .6, -10, 0); c.fill(); c.fillStyle = PAL.paper; c.beginPath(); c.moveTo(10, 0); c.quadraticCurveTo(L * .4, -w * .3, L * .9, 0); c.quadraticCurveTo(L * .5, w * .1, 10, 0); c.fill(); break; }
    case 'bolt': { c.globalAlpha = (1 - u) * .85; c.strokeStyle = SCHOOLS.bolt.c; c.lineWidth = 4 * (1 - u) + 1; c.beginPath(); c.moveTo(f.x, f.y); const n = 6; for (let i = 1; i < n; i++) { const q = i / n, o = Math.sin(f.s + i * 7.3) * 15; c.lineTo(lerp(f.x, f.x2, q) + o, lerp(f.y, f.y2, q) + o * .4); } c.lineTo(f.x2, f.y2); c.stroke(); break; }
    case 'parry': { c.translate(f.x, f.y); c.rotate(f.a); c.globalAlpha = 1 - u; c.strokeStyle = blue(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = 10 + u * 34; c.lineWidth = 3 * (1 - u) + .5; c.beginPath(); c.moveTo(Math.cos(a) * r * .55, Math.sin(a) * r * .55); c.lineTo(Math.cos(a) * r * (i % 2 ? 1 : 1.5), Math.sin(a) * r * (i % 2 ? 1 : 1.5)); c.stroke(); } break; }
    case 'ghost': drawSprite(c, 'player', f.x, f.y, { flip: f.flip, a: (1 - u) * .22 }); break;
    case 'dissolve': drawSprite(c, f.sp, f.x, f.y, { flip: f.flip, a: 1 - u, s: f.s, sx: 1 + u * .5, sy: 1 - u * .55 }); break;
    case 'link': c.globalAlpha = .7; c.strokeStyle = SCHOOLS.wind.c; c.lineWidth = 2; c.setLineDash([5, 6]); c.beginPath(); c.moveTo(f.a.x, f.a.y - 30); c.lineTo(f.b.x, f.b.y - 20); c.stroke(); break;
    case 'dragon': { c.translate(f.x, f.y); c.rotate(f.a); c.globalAlpha = Math.min(1, (1 - u) * 1.6) * .92; const hd = u * 1700, pts = []; for (let i = 0; i <= 12; i++) { const x = hd - 560 + i * 47; pts.push([x, Math.sin(x * .017) * 36]); } brush(c, pts, 74, 'in', PAL.ink, 0); brush(c, pts.map(p => [p[0], p[1] - 6]), 13, 'in', hexA(PAL.paper, .6), 0); const p = pts[12]; c.fillStyle = PAL.ink; dot(c, p[0], p[1], 38); for (const s of [-1, 1]) { brush(c, [[p[0] - 6, p[1] + s * 24], [p[0] - 46, p[1] + s * 50], [p[0] - 82, p[1] + s * 48]], 12, 'out', PAL.ink, 0); brush(c, [[p[0] + 26, p[1] + s * 14], [p[0] + 32, p[1] + s * 48], [p[0] - 24, p[1] + s * 74]], 5, 'out', PAL.red, 0); c.fillStyle = PAL.red; dot(c, p[0] + 14, p[1] + s * 14, 4); } break; }
  } c.restore();
}
function drawZone(c, z) {
  const a = Math.min(1, z.t * 1.5, (z.T - z.t) * 5 + .2); c.save(); c.globalAlpha = a;
  if (z.k === 'web') { c.strokeStyle = hexA(PAL.ink, .38); c.lineWidth = 1.3; for (let i = 0; i < 8; i++) { const q = i / 8 * TAU; c.beginPath(); c.moveTo(z.x, z.y); c.lineTo(z.x + Math.cos(q) * z.r, z.y + Math.sin(q) * z.r); c.stroke(); } for (const k of [.35, .65, .95]) { c.beginPath(); for (let i = 0; i <= 8; i++) { const q = i / 8 * TAU, q2 = (i - .5) / 8 * TAU; i ? c.quadraticCurveTo(z.x + Math.cos(q2) * z.r * k * .8, z.y + Math.sin(q2) * z.r * k * .8, z.x + Math.cos(q) * z.r * k, z.y + Math.sin(q) * z.r * k) : c.moveTo(z.x + z.r * k, z.y); } c.stroke(); } }
  else { const col = z.k === 'water' ? '#4d8798' : z.k === 'ice' ? SCHOOLS.frost.c : SCHOOLS.fire.c, g = c.createRadialGradient(z.x, z.y, z.r * .1, z.x, z.y, z.r); g.addColorStop(0, hexA(col, .34)); g.addColorStop(.8, hexA(col, .2)); g.addColorStop(1, hexA(col, 0)); c.fillStyle = g; dot(c, z.x, z.y, z.r); if (z.k === 'fire') { c.fillStyle = hexA(col, .6); for (let i = 0; i < 3; i++) { const h = 11 + Math.sin(G.t * 3 + i * 2 + z.x) * 4, x = z.x + (i - 1) * 11; c.beginPath(); c.moveTo(x - 4, z.y); c.quadraticCurveTo(x - 4, z.y - h * .6, x, z.y - h); c.quadraticCurveTo(x + 4, z.y - h * .6, x + 4, z.y); c.fill(); } } else { c.strokeStyle = hexA(col, .5); c.lineWidth = 1.5; c.beginPath(); c.arc(z.x, z.y, z.r * .8, 0, TAU); c.stroke(); } }
  c.restore();
}
function drawShot(c, s) {
  const a = Math.atan2(s.vy, s.vx); c.save(); c.translate(s.x, s.y); const col = s.mine ? ({ fire: SCHOOLS.fire.c, ice: SCHOOLS.frost.c, wind: SCHOOLS.wind.c }[s.k] || '#9a7a20') : blue();
  if (s.k === 'arrow') { c.rotate(a); brush(c, [[-26, 0], [10, 0]], 3, 'flat', s.mine ? col : PAL.ink, 0); c.fillStyle = col; poly(c, [[8, -5], [20, 0], [8, 5]]); }
  else if (s.k === 'paper') { c.rotate(a + Math.sin(s.life * 7) * .3); c.fillStyle = '#f6f0e0'; c.fillRect(-9, -6, 18, 12); c.strokeStyle = col; c.lineWidth = 2; c.strokeRect(-9, -6, 18, 12); }
  else if (s.k === 'wind' || s.k === 'wave') { c.rotate(a); c.fillStyle = hexA(col, .85); c.beginPath(); c.arc(-s.r * .6, 0, s.r * 1.5, -1.15, 1.15); c.quadraticCurveTo(s.r * .5, 0, 0, -s.r * 1.36); c.fill(); }
  else { c.rotate(a); c.fillStyle = hexA(col, .3); c.beginPath(); c.moveTo(-s.r * 3.4, 0); c.quadraticCurveTo(-s.r, -s.r * 1.7, 0, -s.r * 1.4); c.arc(0, 0, s.r * 1.4, -Math.PI / 2, Math.PI / 2); c.quadraticCurveTo(-s.r, s.r * 1.7, -s.r * 3.4, 0); c.fill(); c.fillStyle = s.mine ? col : PAL.ink; dot(c, 0, 0, s.r); c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, s.r + 2, 0, TAU); c.stroke(); }
  c.restore();
}
function drawFoe(c, e) {
  const hop = e.hop > 0 ? Math.sin(clamp(e.hop / (e.boss ? 1 : .42), 0, 1) * Math.PI) * (e.boss ? 260 : 60) : 0, fl = ['onibi', 'tengu', 'daitengu', 'tamamo'].includes(e.type) ? 7 + Math.sin(G.t * 2 + e.walk) * 4 : 0, bob = Math.abs(Math.sin(e.walk * 2)) * 3;
  c.fillStyle = hexA(palIdx === 4 ? '#000000' : PAL.ink, .17); c.beginPath(); c.ellipse(e.x, e.y, e.r * 1.25, e.r * .42, 0, 0, TAU); c.fill();
  if (e.elite) { c.strokeStyle = hexA(PAL.red, .65); c.lineWidth = 2.5; c.beginPath(); c.ellipse(e.x, e.y, e.r * 1.7, e.r * .62, 0, 0, TAU); c.stroke(); }
  const o = { flip: e.flip, s: e.s, a: e.inv > 0 && !e.boss ? .12 : e.type === 'jibun' && e.inv > 0 ? .15 : 1, sx: 1, sy: 1, rot: 0 };
  if (e.stun > 0) { o.rot = Math.sin(G.t * 5) * .07; o.sy = .92; } else if (e.raise > 0) o.sy = 1.07; else if (e.mv) o.rot = (e.mv.x > 0 ? .16 : -.16); else o.rot = Math.sin(e.walk * 2) * .035; if (e.spin > 0) o.sx = Math.cos(G.t * 22); if (e.flash > 0) { o.sx *= 1.07; o.sy *= .95; } if (e.born < .3 && !e.boss) { o.a = e.born / .3; o.sy = .5 + e.born / .6; }
  const y = e.y - hop - fl - bob; drawSprite(c, e.type, e.x, y, o); const top = y - ({ oni: 104, shuten: 106, jorogumo: 104, tamamo: 100, daitengu: 82, yoroi: 86, yari: 80, kasa: 74 }[e.type] || 70) * e.s;
  if (e.frz > 0) { c.fillStyle = hexA(SCHOOLS.frost.c, .32); c.strokeStyle = SCHOOLS.frost.c; c.lineWidth = 1.5; c.beginPath(); const r = e.r * 1.7; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .5; c[i ? 'lineTo' : 'moveTo'](e.x + Math.cos(a) * r, y - e.r * 1.5 + Math.sin(a) * r * 1.4); } c.closePath(); c.fill(); c.stroke(); }
  if (e.burn > 0) { c.fillStyle = hexA(SCHOOLS.fire.c, .75); for (let i = 0; i < 3; i++) { const u = (G.t * .9 + i / 3) % 1; dot(c, e.x + Math.sin(i * 5 + G.t * 2) * e.r, y - 12 - u * 40, 4 * (1 - u)); } }
  if (!e.boss) { if (e.hp < e.max || e.elite) { const w = e.r * 2.3; c.fillStyle = hexA(PAL.ink, .22); c.fillRect(e.x - w / 2, top, w, 4); c.fillStyle = PAL.red; c.fillRect(e.x - w / 2, top, w * Math.max(0, e.hp / e.max), 4); if (e.pos > 0) { c.fillStyle = '#9a7a20'; c.fillRect(e.x - w / 2, top + 5, w * Math.min(1, e.pos / e.post), 2.5); } } if (e.elite) { c.fillStyle = PAL.red; c.font = `600 15px ${HUD_FONT}`; c.textAlign = 'center'; c.fillText(e.elite, e.x, top - 6); } }
  const hz = G.haz.find(h => h.own === e && h.t < h.T && !h.soft && !h.free); if (hz && !hz.block) { c.fillStyle = PAL.red; c.font = `700 ${e.boss ? 30 : 24}px ${HUD_FONT}`; c.textAlign = 'center'; c.fillText('危', e.x, top - 9); } else if (hz && hz.T - hz.t < .24 || e.warn > 0) { c.fillStyle = blue(); poly(c, [[e.x, top - 25], [e.x + 6, top - 15], [e.x, top - 5], [e.x - 6, top - 15]]); }
}
function drawPlayer(c) {
  const p = G.p; if (G.dying > 0) { drawSprite(c, 'player', p.x, p.y, { flip: p.flip, a: clamp(G.dying - .4, 0, 1), sy: clamp(G.dying / 1.7, .3, 1) }); return; }
  c.fillStyle = hexA(palIdx === 4 ? '#000000' : PAL.ink, .22); c.beginPath(); c.ellipse(p.x, p.y, 17, 6, 0, 0, TAU); c.fill();
  c.strokeStyle = hexA(PAL.red, .55); c.lineWidth = 2; c.beginPath(); c.ellipse(p.x, p.y, 21, 8, 0, 0, TAU); c.stroke();
  const al = p.oboro > 0 ? .5 : p.inv > 0 && !p.dash && p.hurt <= 0 && G.roomHits ? .72 : 1, q = p.scarf.map(s => [s.x, s.y]), behind = Math.sin(p.face) >= -.2; c.save(); c.globalAlpha = al; brush(c, q, 9, 'out', PAL.red, 0); c.restore();
  const ang = p.atk ? p.atk.dir + (p.atk.t / p.atk.T - .4) * p.atk.s.a * (p.atk.i % 2 ? -1 : 1) : p.charge > .05 ? p.face + Math.PI * .85 : p.flip ? 2.55 : .6;
  const sword = () => { const L = { katana: 38, twin: 28, yari: 62, kusari: 30, odachi: 55 }[G.run.weapon], hx = p.x + Math.cos(ang) * 9, hy = p.y - 27 + Math.sin(ang) * 6; const one = (a, x, y) => { const ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L * .85; c.strokeStyle = PAL.ink; c.lineWidth = G.run.weapon === 'yari' ? 2.4 : 3.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + ex) / 2 + Math.sin(a) * 4, (y + ey) / 2 - Math.cos(a) * 4, ex, ey); c.stroke(); if (G.run.weapon !== 'yari') { c.strokeStyle = PAL.paper; c.lineWidth = 1.1; c.beginPath(); c.moveTo(lerp(x, ex, .3), lerp(y, ey, .3)); c.quadraticCurveTo((x + ex) / 2 + Math.sin(a) * 4, (y + ey) / 2 - Math.cos(a) * 4, ex, ey); c.stroke(); } else { c.fillStyle = PAL.ink; c.save(); c.translate(ex, ey); c.rotate(a); poly(c, [[-5, -10], [0, -3], [15, 0], [0, 3], [-5, 10], [-2, 0]]); c.restore(); } }; one(ang, hx, hy); if (G.run.weapon === 'twin') one(ang + (p.flip ? -.7 : .7), hx, hy); };
  const mv = Math.hypot(In.mx, In.my) > .2 && !p.dash, st = { flip: p.flip, a: al, rot: p.dash > 0 || p.iaiT > 0 ? (Math.cos(p.face) > 0 ? .34 : -.34) : mv ? Math.sin(p.walk * 1.4) * .05 + In.mx * .07 : 0, sy: p.charge > .05 ? .93 : mv ? 1 + Math.sin(p.walk * 2.8) * .025 : 1 + Math.sin(G.t * 1.8) * .012 };
  if (!behind) sword(); drawSprite(c, 'player', p.x, p.y, st); if (behind) sword();
  if (p.charge > .12) { c.strokeStyle = p.chargeReady ? PAL.red : hexA(PAL.ink, .6); c.lineWidth = p.chargeReady ? 4 : 3; c.beginPath(); c.arc(p.x, p.y - 24, 38, -Math.PI / 2, -Math.PI / 2 + TAU * p.chargeF); c.stroke(); }
  if (p.shield > 0) { c.strokeStyle = SCHOOLS.moon.c; c.lineWidth = 2; for (let i = 0; i < p.shield; i++) { c.beginPath(); c.arc(p.x, p.y - 26, 33 + i * 4, G.t * .8 + i, G.t * .8 + i + 4.6); c.stroke(); } }
}
function text(c, t, x, y, sz, col, al = 'left', w = 400) { c.font = `${w} ${sz}px ${HUD_FONT}`; c.textAlign = al; c.fillStyle = col; c.fillText(t, x, y); }
function drawHud(c) {
  const p = G.p, r = G.run, V = View, I = V.ins, x = I.l + 14, y = I.t + 10, k = V.big > 1 ? 1.25 : 1, w = Math.min(230 * k, V.cw * .46), k1 = PAL.ink; c.textBaseline = 'alphabetic';
  c.fillStyle = hexA(k1, .16); c.fillRect(x, y, w, 13 * k); const hp = clamp(r.hp / r.maxhp, 0, 1); G.hpv = lerp(G.hpv ?? hp, hp, .08); c.fillStyle = hexA(PAL.red, .35); c.fillRect(x, y, w * G.hpv, 13 * k); c.fillStyle = PAL.red; c.fillRect(x, y, w * hp, 13 * k); c.strokeStyle = hexA(k1, .7); c.lineWidth = 1.2; c.strokeRect(x, y, w, 13 * k);
  text(c, `${Math.max(0, r.hp)}／${r.maxhp}`, x + w - 5, y + 11 * k, 12 * k, hp > .85 ? '#fff' : k1, 'right', 600);
  c.fillStyle = hexA(k1, .13); c.fillRect(x, y + 17 * k, w * .7, 6 * k); c.fillStyle = p.ki >= 100 ? '#a8821f' : hexA(k1, .72); c.fillRect(x, y + 17 * k, w * .7 * p.ki / 100, 6 * k);
  text(c, `銭 ${r.money}`, x + w, y + 27 * k, 12 * k, k1, 'right');
  if (G.boss && !G.boss.dead) { const e = G.boss, bw = Math.min(400 * k, V.cw * (V.portrait ? .86 : .36)), bx = V.portrait ? (V.cw - bw) / 2 : Math.max(x + w + 20, V.cw / 2 - bw / 2 + 20), by = V.portrait ? y + 46 * k : y + 2; c.fillStyle = hexA(k1, .18); c.fillRect(bx, by, bw, 9 * k); c.fillStyle = k1; c.fillRect(bx, by, bw * Math.max(0, e.hp / e.max), 9 * k); c.fillStyle = hexA(PAL.red, .9); c.fillRect(bx + bw / 2 - 1, by - 2, 2, 9 * k + 4); const q = Math.min(1, e.pos / e.post); c.fillStyle = '#a8821f'; c.fillRect(bx + bw / 2 - bw / 2 * q, by + 11 * k, bw * q, 4 * k); text(c, BOSSES[e.type].n, bx, by + 27 * k, 13 * k, k1, 'left', 600); }
  else { const lab = G.tut ? '稽古' : r.mode === 'endless' ? `無間 ${r.depth + 1}` : `${CHAPTERS[r.ch].n}　${KAN[r.room + 1]}`; text(c, lab, V.portrait ? x : V.cw / 2, V.portrait ? y + 45 * k : y + 14, 14 * k, hexA(k1, .85), V.portrait ? 'left' : 'center'); }
  if (p.chain >= 5) { const X = V.cw - I.r - 16, Y = I.t + (V.portrait ? 98 : 82); text(c, p.chain, X - 22, Y, 30 * k, k1, 'right', 600); text(c, '連', X, Y, 16 * k, PAL.red, 'right', 600); }
  for (const id in V.btn) { const b = V.btn[id], dn = In.press === id, ready = id !== 'art' || p.ki >= 100, no = id === 'dash' && !p.dashes; c.globalAlpha = no ? .4 : 1; c.fillStyle = hexA(id === 'art' && ready ? PAL.red : PAL.ink, dn ? .42 : id === 'art' && ready ? .62 : .12); dot(c, b.x, b.y, b.r); c.strokeStyle = hexA(id === 'art' && ready ? PAL.red : PAL.ink, .6); c.lineWidth = 2; c.beginPath(); c.arc(b.x, b.y, b.r, 0, TAU); c.stroke(); if (id === 'art') { c.lineWidth = 4; c.beginPath(); c.arc(b.x, b.y, b.r + 4, -Math.PI / 2, -Math.PI / 2 + TAU * p.ki / 100); c.stroke(); } if (id === 'dash') for (let i = 0; i < p.maxDash; i++) { c.fillStyle = i < p.dashes ? PAL.ink : hexA(PAL.ink, .22); dot(c, b.x + (i - (p.maxDash - 1) / 2) * 10, b.y + b.r * .72, 3); } c.textBaseline = 'middle'; text(c, b.t, b.x, b.y + (id === 'dash' ? -3 : 1), b.r * .82, id === 'art' && ready ? '#fff' : PAL.ink, 'center', 600); c.textBaseline = 'alphabetic'; c.globalAlpha = 1; }
  if (In.touch !== false) { const s = In.stick, b = s || V.stick0, R = 50 * V.big; c.strokeStyle = hexA(PAL.ink, s ? .5 : .2); c.lineWidth = 2; c.beginPath(); c.arc(b.x, b.y, R, 0, TAU); c.stroke(); c.fillStyle = hexA(PAL.ink, s ? .4 : .13); dot(c, b.x + In.mx * R * (s ? 1 : 0), b.y + In.my * R * (s ? 1 : 0), 21 * V.big); }
  const B = G.banner; if (B) { const a = clamp(B.t * 2.2, 0, 1), cyy = V.oy + H * V.s * .3; c.globalAlpha = a; if (B.a) text(c, B.a, V.cw / 2, cyy, Math.min(54, V.cw * .12), PAL.ink, 'center', 600); if (B.b) text(c, B.b, V.cw / 2, cyy + 32, 17, PAL.red, 'center', 600); if (B.c) text(c, B.c, V.cw / 2, cyy + 62, 15, PAL.ink, 'center'); c.globalAlpha = 1; }
  if (r.hp / r.maxhp < .28 && r.hp > 0) { const g = c.createRadialGradient(V.cw / 2, V.ch / 2, Math.min(V.cw, V.ch) * .45, V.cw / 2, V.ch / 2, Math.hypot(V.cw, V.ch) * .55); g.addColorStop(0, hexA(PAL.red, 0)); g.addColorStop(1, hexA(PAL.red, .26)); c.fillStyle = g; c.fillRect(0, 0, V.cw, V.ch); }
}
function render() {
  const V = View, c = cx; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(V.bg, 0, 0); c.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
  if (!G.p || G.mode === 'title') { if (G.mode === 'title') Title.draw(c); return; }
  c.save(); c.translate(V.ox, V.oy); c.scale(V.s, V.s); c.drawImage(V.dec, 0, 0, W, H); c.strokeStyle = hexA(PAL.ink, .22); c.lineWidth = 2; c.strokeRect(5, 5, W - 10, H - 10); c.lineWidth = 1; c.strokeRect(10, 10, W - 20, H - 20);
  for (const z of G.zones) drawZone(c, z); for (const h of G.haz) drawHaz(c, h);
  for (const s of G.spawns) { const u = 1 - s.t / s.T; c.fillStyle = hexA(PAL.ink, .12 + u * .4); c.beginPath(); c.ellipse(s.x, s.y, 6 + u * 20, 3 + u * 8, 0, 0, TAU); c.fill(); }
  const l = [...G.foes, G.p].sort((a, b) => a.y - b.y); for (const e of l) e === G.p ? drawPlayer(c) : drawFoe(c, e);
  for (const s of G.shots) drawShot(c, s); for (const f of G.fx) drawFx(c, f); c.lineJoin = 'round';
  for (const n of G.nums) { const u = n.t / .85, sz = n.big ? 27 : n.crit ? 24 : n.me ? 21 : 16; c.globalAlpha = 1 - u * u; c.font = `${n.crit || n.me ? 700 : 600} ${sz}px ${HUD_FONT}`; c.textAlign = 'center'; c.strokeStyle = hexA(PAL.paper, .85); c.lineWidth = 3.5; const y = n.y - (1 - Math.pow(1 - u, 2)) * 24; c.strokeText(n.v, n.x, y); c.fillStyle = n.me || n.crit ? PAL.red : n.c || PAL.ink; c.fillText(n.v, n.x, y); } c.globalAlpha = 1; c.restore();
  if (G.mode === 'play') drawHud(c);
}
const Title = { t: 0, draw(c) { const V = View, k = Math.min(V.cw, V.ch) / 400 * (V.portrait ? 1.5 : 1.75), x = V.portrait ? V.cw * .5 : V.cw * .3, y = V.portrait ? V.ch * .56 : V.ch * .9; c.save(); c.translate(x, y); c.scale(k, k); c.fillStyle = hexA(PAL.ink, .14); c.beginPath(); c.ellipse(0, 0, 32, 8, 0, 0, TAU); c.fill(); const t = this.t, q = []; for (let i = 0; i < 9; i++) q.push([-3 - i * 8, -43 + Math.sin(t * .9 + i * .6) * i * 1.1 + i * .6]); brush(c, q, 9, 'out', PAL.red, 0); brush(c, [[-14, -30], [22, -14]], 3.4, 'flat', PAL.ink, 0); drawSprite(c, 'player', 0, 0, { sy: 1 + Math.sin(t * 1.4) * .008 }); c.restore(); } };
