/* 敵と主（ボス）の行動 */
'use strict';
function makeFoe(k, x, y, elite) {
  const d = FOES[k], m = foeMul(G.run); const e = { type: k, x, y, r: d.r * (elite ? 1.25 : 1), s: elite ? 1.28 : 1, sp: d.sp * m.sp * (elite === '速' ? 1.4 : 1) * rnd(.92, 1.08), dmg: d.dmg * (elite ? 1.15 : 1), post: d.post * (elite ? 2 : 1), elite };
  e.hp = e.max = Math.round(d.hp * m.hp * (elite ? 3 : 1)); return initFoe(e);
}
function initFoe(e) { Object.assign(e, { kx: 0, ky: 0, face: Math.PI / 2, flip: false, cd: rnd(.5, 1.6), busy: 0, stun: 0, frz: 0, slow: 0, burn: 0, burnT: 0, pos: 0, posT: 0, flash: 0, inv: 0, q: [], walk: rnd(9), dead: false, orbit: Math.random() < .5 ? 1 : -1, born: 0 }); G.foes.push(e); return e; }
function spawnBoss(k) {
  const d = BOSSES[k], r = G.run, m = foeMul(r), base = r.mode === 'endless' ? 900 * m.hp / d.hp : m.hp / chScale(r).hp;
  const e = { type: k, boss: true, x: W / 2, y: H * .3, r: d.r, s: k === 'jibun' ? 1.1 : k === 'shuten' ? 1.35 : 1.3, sp: d.sp * m.sp, dmg: d.dmg / (r.mode === 'endless' ? 1 : chScale(r).dmg), post: d.post }; e.hp = e.max = Math.round(d.hp * base); initFoe(e); e.cd = 1.6; e.phase = 1; e.last = -1; G.boss = e; return e;
}
const later = (e, t, fn) => e.q.push([t, fn]);
const dashTo = (e, a, d, T) => { e.mv = { x: Math.cos(a) * d / T, y: Math.sin(a) * d / T, t: T }; };
const melee = (e, r, w, wind, o = {}) => { addHaz({ sh: 'cone', x: e.x, y: e.y, stick: true, own: e, a: angTo(e, G.p), aim: .6, r, w, wind, dmg: e.dmg, block: true, ...o }); e.busy = wind + (o.rest ?? .45); };

function updateFoes(dt) {
  const p = G.p, m = foeMul(G.run); let active = 0; for (const e of G.foes) if (e.busy > 0 && !e.boss) active++; const token = 2 + Math.min(3, G.run.ch) + (G.run.karma >= 7 ? 1 : 0);
  for (const e of [...G.foes]) {
    if (e.dead) continue; e.born += dt; if (e.flash > 0) e.flash -= dt; if (e.inv > 0) e.inv -= dt;
    if (e.burn > 0) { e.burn -= dt; e.burnT -= dt; if (e.burnT <= 0) { e.burnT = .5; hitFoe(e, e.burnD * .5, { col: SCHOOLS.fire.c }); if (setOn('fire') && !e.dead) for (const f of G.foes) if (f !== e && !f.dead && f.burn <= 0 && dist(e, f) < 95) burn(f, e.burnD * .8); } } else e.burnD = 0; if (e.dead) continue;
    e.x += e.kx * dt; e.y += e.ky * dt; const f = Math.pow(.002, dt); e.kx *= f; e.ky *= f; e.x = clamp(e.x, e.r, W - e.r); e.y = clamp(e.y, e.boss ? 145 : e.r + 34, H - 8);
    e.posT += dt; if (e.posT > 2.2 && e.pos > 0) e.pos = Math.max(0, e.pos - e.post * .16 * dt);
    if (e.slow > 0) e.slow -= dt; if (e.frz > 0) { e.frz -= dt; continue; } if (e.stun > 0) { e.stun -= dt; if (e.stun <= 0) e.cd = Math.max(e.cd, .4); continue; }
    const sl = e.slow > 0 ? (e.boss ? (setOn('frost') ? .8 : .92) : .58) : 1, d = dt * sl;
    if (e.mv) { e.x = clamp(e.x + e.mv.x * d, e.r, W - e.r); e.y = clamp(e.y + e.mv.y * d, e.boss ? 145 : e.r + 34, H - 8); e.mv.t -= d; if (e.mv.t <= 0) e.mv = null; }
    touchCheck(e, d); for (const k of ['raise', 'warn', 'hop', 'spin', 'air']) if (e[k] > 0) e[k] -= d;
    for (const q of [...e.q]) { q[0] -= d; if (q[0] <= 0) { e.q.splice(e.q.indexOf(q), 1); q[1](e); if (e.dead || e.stun > 0) break; } } if (e.dead || e.stun > 0) continue;
    if (e.busy > 0) { e.busy -= d; } else {
      e.cd -= d; const D = dist(e, p), a = angTo(e, p); e.face = a; if (Math.abs(p.x - e.x) > 8) e.flip = p.x < e.x;
      if (e.boss) bossAI(e, d, D, a); else { const go = AI[e.type](e, d, D, a, e.cd <= 0 && active < token && e.born > .5); if (go) { active++; e.cd = go * rnd(.85, 1.2) * (e.elite === '速' ? .7 : 1); } }
    }
    for (const o of G.foes) if (o !== e && !o.dead && !e.boss) { const q = dist(e, o), mn = (e.r + o.r) * .92; if (q < mn && q > .1) { const k = (mn - q) * .5; e.x += (e.x - o.x) / q * k; e.y += (e.y - o.y) / q * k; } }
  }
}
function walk(e, a, sp, d) { e.x += Math.cos(a) * sp * d; e.y += Math.sin(a) * sp * d; e.walk += d * sp * .06; }
/* 間合いを保って回り込む */
function keep(e, d, D, a, want, sp = e.sp) { if (D > want + 30) walk(e, a, sp, d); else if (D < want - 40) walk(e, a + Math.PI, sp * .8, d); else walk(e, a + Math.PI / 2 * e.orbit, sp * .45, d); if (e.x < e.r + 8 || e.x > W - e.r - 8 || e.y < e.r + 34 || e.y > H - 20) e.orbit = Math.random() < .02 ? -e.orbit : e.orbit; }

const AI = {
  gaki(e, d, D, a, ok) { if (D > 44) walk(e, a + Math.sin(e.born * 2 + e.walk) * .3, e.sp, d); if (ok && D < 74) { melee(e, 62, 1.5, .55); later(e, .5, () => dashTo(e, e.face, 26, .1)); return 1.5; } },
  onibi(e, d, D, a, ok) { keep(e, d, D, a, 230); if (ok) { e.busy = .7; e.warn = .5; later(e, .5, () => { foeShot(e, angTo(e, G.p), 205, { k: 'flame', r: 9 }); Snd.play('shot'); }); return 2.4; } },
  yumi(e, d, D, a, ok) { keep(e, d, D, a, 300); if (ok) { addHaz({ sh: 'line', own: e, stick: true, a, aim: .8, len: 900, hw: 2, wind: .85, dur: .02, fake: true, block: true, snd: 'shot', fn: h => foeShot(e, h.a, 520, { k: 'arrow', r: 5 }) }); e.busy = 1.2; return 2.5; } },
  yari(e, d, D, a, ok) { keep(e, d, D, a, 120, e.sp); if (ok && D < 190) { addHaz({ sh: 'line', own: e, stick: true, a, aim: .65, len: 175, hw: 13, wind: .7, dur: .12, dmg: e.dmg, block: true, fn: h => dashTo(e, h.a, 55, .1) }); e.busy = 1.25; return 2; } },
  kasa(e, d, D, a, ok) { keep(e, d, D, a, 150); if (ok) { const len = 330; addHaz({ sh: 'line', own: e, x: e.x, y: e.y, a, aim: .7, len, hw: 22, wind: .85, dur: .5, dmg: e.dmg, fake: true, fn: h => { dashTo(e, h.a, len, .55); e.spin = .55; e.touch = .55; } }); e.busy = 1.9; return 2.6; } },
  oni(e, d, D, a, ok) { if (D > 80) walk(e, a, e.sp, d); if (ok && D < 135) { if (Math.random() < .6) { const h = addHaz({ sh: 'circle', own: e, x: e.x + Math.cos(a) * 62, y: e.y + Math.sin(a) * 62, r: 78, wind: .95, dmg: e.dmg }); e.busy = 1.75; e.raise = .95; } else melee(e, 112, 2.3, .75, { rest: .8 }); return 1.9; } },
  kappa(e, d, D, a, ok) { keep(e, d, D, a, 160); if (ok) { if (Math.random() < .55) { const x = G.p.x, y = G.p.y, D2 = Math.min(280, D); addHaz({ sh: 'circle', own: e, x: e.x + Math.cos(a) * D2, y: e.y + Math.sin(a) * D2, r: 58, wind: .8, dmg: e.dmg, fn: h => G.zones.push({ x: h.x, y: h.y, r: 62, t: 5, T: 5, foe: true, k: 'water' }) }); later(e, .4, () => { dashTo(e, a, D2, .42); e.hop = .42; }); e.busy = 1.4; } else { e.busy = .8; e.warn = .45; later(e, .45, () => { for (const q of [-.22, 0, .22]) foeShot(e, angTo(e, G.p) + q, 230, { k: 'orb', dmg: e.dmg * .8 }); Snd.play('shot'); }); } return 2.4; } },
  tengu(e, d, D, a, ok) { keep(e, d, D, a, 210); if (ok) { const len = 400; addHaz({ sh: 'line', own: e, x: e.x, y: e.y, a, aim: .72, len, hw: 17, wind: .72, dur: .22, dmg: e.dmg, block: true, fn: h => dashTo(e, h.a, len, .22) }); e.busy = 1.5; return 2.2; } },
  onmyo(e, d, D, a, ok) { keep(e, d, D, a, 280); if (ok) { const hurt = G.foes.filter(f => f !== e && !f.dead && f.hp < f.max * .8); if (hurt.length && Math.random() < .5) { const f = pick(hurt); e.busy = 1.3; e.warn = 1; G.fx.push({ k: 'link', a: e, b: f, t: 0, T: 1 }); later(e, 1, () => { if (!f.dead) { f.hp = Math.min(f.max, f.hp + f.max * .35); G.nums.push({ x: f.x, y: f.y - 50, t: 0, v: '癒', c: SCHOOLS.wind.c }); } }); return 3; } e.busy = 1; e.warn = .5; for (let i = 0; i < 3; i++) later(e, .5 + i * .16, () => { foeShot(e, angTo(e, G.p) + (i - 1) * .5, 175, { k: 'paper', home: 1.5, life: 4.2 }); Snd.play('shot'); }); return 2.9; } },
  yoroi(e, d, D, a, ok) { if (D > 78) walk(e, a, e.sp, d); if (ok && D < 125) { if (Math.random() < .3) { addHaz({ sh: 'line', own: e, stick: true, a, aim: .7, len: 200, hw: 24, wind: .9, dur: .2, dmg: e.dmg, fn: h => dashTo(e, h.a, 160, .2) }); e.busy = 1.8; } else { melee(e, 106, 1.7, .62, { rest: 0 }); later(e, .85, () => melee(e, 106, 1.7, .5, { rest: .8 })); e.busy = 2.2; } return 1.8; } },
  kumo(e, d, D, a, ok) { keep(e, d, D, a, 150); if (ok) { if (Math.random() < .5) { const x = clamp(G.p.x + rnd(-40, 40), 40, W - 40), y = clamp(G.p.y + rnd(-40, 40), 50, H - 30); addHaz({ sh: 'circle', own: e, x, y, r: 60, wind: .8, fake: true, soft: true, snd: 'shot', fn: () => G.zones.push({ x, y, r: 64, t: 5, T: 5, foe: true, k: 'web' }) }); e.busy = 1.1; } else { addHaz({ sh: 'line', own: e, stick: true, a, aim: .6, len: 190, hw: 14, wind: .55, dur: .15, dmg: e.dmg, block: true, fn: h => dashTo(e, h.a, 170, .16) }); e.busy = 1.2; } return 1.9; } },
  kage(e, d, D, a, ok) { keep(e, d, D, a, 170); if (ok) { e.busy = 2; e.inv = .55; G.fx.push({ k: 'dissolve', sp: 'kage', x: e.x, y: e.y, flip: e.flip, s: 1, t: 0, T: .4 }); later(e, .5, () => { const q = G.p.face + Math.PI + rnd(-.4, .4); e.x = clamp(G.p.x + Math.cos(q) * 72, 30, W - 30); e.y = clamp(G.p.y + Math.sin(q) * 72, 50, H - 20); e.flip = G.p.x < e.x; melee(e, 98, 1.9, .55, { rest: .1 }); }); later(e, 1.3, () => { melee(e, 98, 1.9, .42, { rest: .7 }); }); return 2.3; } },
};
/* 傘化けの体当たりなど、動いている間の接触 */
function touchCheck(e, d) { if (e.touch > 0) { e.touch -= d; if (dist(e, G.p) < e.r + 16) { const q = hurtPlayer(e.dmg, { x: e.x, y: e.y }); if (q !== 'none') e.touch = 0; } } }

/* ---------- 主 ---------- */
function bossAI(e, d, D, a) {
  if (e.phase === 1 && e.hp < e.max * .5) { e.phase = 2; e.busy = 1.5; e.cd = .2; e.inv = 1.1; e.pos = 0; G.banner = { a: '', b: { shuten: '酔いが、醒めた', jorogumo: '糸が、鳴いている', daitengu: '風が、向きを変えた', tamamo: '尾が、九つに割れた', jibun: '線が、ほどけていく' }[e.type], t: 1.6 }; Snd.play('warn'); G.shots = G.shots.filter(s => s.mine); G.fx.push({ k: 'ring', x: e.x, y: e.y - 20, r0: 20, r1: 260, t: 0, T: .8, c: PAL.ink, fat: true }); return; }
  const want = { shuten: 90, jorogumo: 190, daitengu: 230, tamamo: 250, jibun: 130 }[e.type]; keep(e, d, D, a, want);
  if (e.cd <= 0) { const list = BOSS[e.type].filter((q, i) => i !== e.last && (!q.p || e.phase >= q.p) && (!q.k || G.run.karma >= q.k || G.run.depth > 30) && (!q.c || q.c(D))); const q = pick(list); e.last = BOSS[e.type].indexOf(q); e.busy = q.t; q.f(e, a, D); e.cd = (e.phase === 2 ? .55 : .95) * (G.run.karma >= 6 ? .8 : 1); }
}
const ringShots = (e, n, sp, o = {}, off = rnd(1)) => { for (let i = 0; i < n; i++) foeShot(e, off + i / n * TAU, sp, { dmg: e.dmg * .7, ...o }); Snd.play('shot'); };
const inside = (x, y) => ({ x: clamp(x, 40, W - 40), y: clamp(y, 60, H - 30) });
const cone = (e, r, w, wind, o = {}) => addHaz({ sh: 'cone', x: e.x, y: e.y, stick: true, own: e, a: angTo(e, G.p), aim: .6, r, w, wind, dmg: e.dmg, block: true, ...o });
const lineH = (e, a, len, hw, wind, o = {}) => addHaz({ sh: 'line', own: e, x: e.x, y: e.y, a, len, hw, wind, dur: .14, dmg: e.dmg, ...o });
const BOSS = {
  shuten: [
    { t: 1.9, c: D => D < 210, f: (e, a) => { e.raise = 1; addHaz({ sh: 'circle', own: e, x: e.x + Math.cos(a) * 85, y: e.y + Math.sin(a) * 85, r: 105, wind: 1, dmg: e.dmg * 1.2, fn: h => { if (e.phase > 1) addHaz({ sh: 'ring', x: h.x, y: h.y, r: 420, wind: .1, dur: 1.5, dmg: e.dmg * .8, own: e, free: true, snd: '' }); } }); } },
    { t: 2.3, c: D => D < 220, f: e => { cone(e, 160, 2.2, .7); later(e, .85, () => cone(e, 160, 2.2, .6)); if (e.phase > 1) later(e, 1.55, () => cone(e, 175, 2.6, .5)); } },
    { t: 2.2, f: (e, a) => { const len = 480; lineH(e, a, len, 34, 1, { aim: .75, dur: .4, fake: true, fn: h => { dashTo(e, h.a, len, .5); e.touch = .5; } }); } },
    { t: 1.6, p: 2, f: e => { e.raise = .6; for (let i = 0; i < 5; i++) later(e, .2 + i * .22, () => { const q = inside(G.p.x + rnd(-90, 90), G.p.y + rnd(-90, 90)); addHaz({ sh: 'circle', own: e, ...q, r: 62, wind: .95, dmg: e.dmg }); }); } },
    { t: 1.3, f: e => { if (G.foes.length < 3) for (let i = 0; i < 2; i++) queueSpawn('gaki'); else ringShots(e, 12, 170); } },
    { t: 2.4, k: 8, f: e => { for (let i = 0; i < 3; i++) later(e, i * .55, () => { e.raise = .5; addHaz({ sh: 'ring', x: e.x, y: e.y, r: 480, wind: .6, dur: 1.6, dmg: e.dmg * .8, own: e, free: true }); }); } },
  ],
  jorogumo: [
    { t: 1.5, f: (e, a) => { for (let k = 0; k < (e.phase > 1 ? 3 : 2); k++) later(e, .5 + k * .35, () => { const q = angTo(e, G.p); for (let i = -2; i <= 2; i++) foeShot(e, q + i * .24 + (k % 2) * .12, 235, { k: 'orb', dmg: e.dmg * .7 }); Snd.play('shot'); }); e.warn = .5; } },
    { t: 2.3, f: e => { for (let i = 0; i < 3 + (e.phase > 1 ? 2 : 0); i++) later(e, i * .3, () => lineH(e, angTo(e, G.p), 330, 15, .65, { block: true })); } },
    { t: 1.5, f: e => { for (let i = 0; i < 3; i++) { const q = inside(G.p.x + rnd(-150, 150), G.p.y + rnd(-120, 120)); addHaz({ sh: 'circle', own: e, ...q, r: 70, wind: .85, fake: true, soft: true, snd: 'shot', fn: () => G.zones.push({ ...q, r: 74, t: 7, T: 7, foe: true, k: 'web' }) }); } } },
    { t: 1.9, f: e => { e.inv = 1.05; e.hop = 1; const h = addHaz({ sh: 'circle', own: e, x: G.p.x, y: G.p.y, r: 100, wind: 1.05, dmg: e.dmg * 1.2 }); later(e, .95, () => { e.x = h.x; e.y = clamp(h.y, 60, H - 10); e.inv = 0; }); e.air = 1; } },
    { t: 1.2, p: 2, f: e => { if (G.foes.length < 4) { queueSpawn('kumo'); queueSpawn('kumo'); } else ringShots(e, 14, 190); } },
    { t: 2.6, k: 8, f: e => { for (let i = 0; i < 8; i++) lineH(e, i / 8 * TAU, 900, 12, 1, { stick: false }); later(e, .8, () => { for (let i = 0; i < 8; i++) lineH(e, (i + .5) / 8 * TAU, 900, 12, .9); }); } },
  ],
  daitengu: [
    { t: 2.2, f: e => { const n = e.phase > 1 ? 3 : 2; for (let i = 0; i < n; i++) later(e, i * .72, () => { const len = 440; lineH(e, angTo(e, G.p), len, 20, .52, { block: true, aim: .6, fn: h => dashTo(e, h.a, len, .18) }); }); e.busy = n * .72 + .6; } },
    { t: 1.4, f: e => { e.warn = .45; later(e, .45, () => { const q = angTo(e, G.p); for (let i = -4; i <= 4; i++) foeShot(e, q + i * .17, 285, { k: 'feather', dmg: e.dmg * .65 }); Snd.play('shot'); }); if (e.phase > 1) later(e, .85, () => { const q = angTo(e, G.p); for (let i = -4; i < 4; i++) foeShot(e, q + (i + .5) * .17, 285, { k: 'feather', dmg: e.dmg * .65 }); Snd.play('shot'); }); } },
    { t: 1.6, f: e => { for (let i = 0; i < (e.phase > 1 ? 4 : 3); i++) { const q = inside(rnd(W), rnd(H)); addHaz({ sh: 'circle', own: e, free: true, ...q, r: 56, wind: 1, dur: 2.6, dmg: e.dmg * .8, whirl: true }); } } },
    { t: 2, c: D => D < 240, f: e => { cone(e, 135, 2, .55); later(e, .65, () => cone(e, 135, 2, .4)); later(e, 1.12, () => cone(e, 150, 2.6, .55, { block: false })); e.busy = 2.3; } },
    { t: 2.2, p: 2, f: e => { const v = Math.random() < .5, n = 4; for (let i = 0; i < n; i++) later(e, i * .2, () => { const u = (i + .5) / n; addHaz({ sh: 'line', own: e, x: v ? W * u : 0, y: v ? 0 : H * u, a: v ? Math.PI / 2 : 0, len: Math.max(W, H), hw: (v ? W : H) / n * .29, wind: .95, dur: .15, dmg: e.dmg }); }); } },
    { t: 2.6, k: 8, f: e => { for (let i = 0; i < 4; i++) later(e, i * .5, () => { const q = rnd(TAU), x = clamp(G.p.x - Math.cos(q) * 260, 30, W - 30), y = clamp(G.p.y - Math.sin(q) * 260, 50, H - 20); e.x = x; e.y = y; lineH(e, angTo(e, G.p), 480, 18, .45, { block: true, fn: h => dashTo(e, h.a, 460, .15) }); }); } },
  ],
  tamamo: [
    { t: 1.7, f: e => { ringShots(e, 14, 160, { k: 'flame' }); later(e, .5, () => ringShots(e, 14, 160, { k: 'flame' })); if (e.phase > 1) later(e, 1, () => ringShots(e, 16, 195, { k: 'flame' })); } },
    { t: 1.9, f: e => { const o = rnd(TAU); for (let i = 0; i < 9; i++) lineH(e, o + i / 9 * TAU, 620, 15, .9); if (e.phase > 1) later(e, .7, () => { for (let i = 0; i < 9; i++) lineH(e, o + (i + .5) / 9 * TAU, 620, 15, .85); }); } },
    { t: 1.6, f: e => { e.warn = .5; for (let i = 0; i < 5; i++) later(e, .4 + i * .18, () => { foeShot(e, angTo(e, G.p) + (i - 2) * .6, 215, { k: 'flame', home: 1.9, life: 4, r: 9, dmg: e.dmg * .75 }); Snd.play('shot'); }); } },
    { t: 2.2, c: D => D < 230, f: e => { cone(e, 165, 2.4, .6); later(e, .75, () => cone(e, 165, 2.4, .45)); later(e, 1.25, () => addHaz({ sh: 'circle', own: e, stick: true, r: 150, wind: .7, dmg: e.dmg * 1.1 })); } },
    { t: 2.1, p: 2, f: e => { const q = inside(clamp(G.p.x + rnd(-170, 170), 130, W - 130), clamp(G.p.y + rnd(-150, 150), 130, H - 100)); addHaz({ sh: 'safe', own: e, ...q, r: 95, wind: 1.45, dur: .15, dmg: e.dmg * 1.25 }); } },
    { t: 1.3, p: 2, f: e => { if (G.foes.length < 3) { queueSpawn('onibi'); queueSpawn('onibi'); queueSpawn('kage'); } else ringShots(e, 18, 200, { k: 'flame' }); } },
    { t: 2.8, k: 8, f: e => { const o = rnd(TAU), s = pick([-1, 1]); for (let i = 0; i < 22; i++) later(e, .2 + i * .1, () => { for (const k of [0, Math.PI]) foeShot(e, o + s * i * .3 + k, 225, { k: 'flame', dmg: e.dmg * .65 }); Snd.play('shot'); }); } },
  ],
  jibun: [
    { t: 1.8, c: D => D < 260, f: e => { dashTo(e, angTo(e, G.p), Math.max(0, dist(e, G.p) - 70), .2); cone(e, 118, 2, .48); later(e, .55, () => cone(e, 118, 2, .32)); later(e, .95, () => cone(e, 130, 2.6, .42)); if (e.phase > 1) { later(e, 1.45, () => cone(e, 140, 3, .5, { block: false })); e.busy = 2.4; } } },
    { t: 1.6, f: e => { const len = 560; lineH(e, angTo(e, G.p), len, 20, .75, { block: true, aim: .75, dmg: e.dmg * 1.2, fn: h => { dashTo(e, h.a, len, .15); G.fx.push({ k: 'cut', x: e.x, y: e.y - 20, a: h.a, len, w: 18, t: 0, T: .4 }); } }); } },
    { t: 1.5, f: e => { const q = G.p.face + Math.PI; e.inv = .4; G.fx.push({ k: 'dissolve', sp: 'jibun', x: e.x, y: e.y, flip: e.flip, s: 1.1, t: 0, T: .35 }); later(e, .35, () => { e.x = clamp(G.p.x + Math.cos(q) * 85, 30, W - 30); e.y = clamp(G.p.y + Math.sin(q) * 85, 50, H - 20); e.flip = G.p.x < e.x; cone(e, 120, 2.2, .45); }); } },
    { t: 1.7, f: e => addHaz({ sh: 'circle', own: e, stick: true, r: 170, wind: .95, dmg: e.dmg * 1.1, fn: h => { if (e.phase > 1) addHaz({ sh: 'ring', x: h.x, y: h.y, r: 520, wind: .05, dur: 1.6, dmg: e.dmg * .8, own: e, free: true, snd: '' }); } }) },
    { t: 2.4, p: 2, f: e => { for (let i = 0; i < 6; i++) later(e, i * .26, () => { const q = rnd(Math.PI), L = 1400; addHaz({ sh: 'line', own: e, x: G.p.x - Math.cos(q) * L / 2, y: G.p.y - Math.sin(q) * L / 2, a: q, len: L, hw: 11, wind: .8, dur: .12, dmg: e.dmg }); }); } },
    { t: 1.5, f: e => { for (let k = 0; k < 3; k++) later(e, .35 + k * .3, () => { const q = angTo(e, G.p); for (const i of [-1, 0, 1]) foeShot(e, q + i * .3, 330, { k: 'wave', r: 11, dmg: e.dmg * .7 }); Snd.play('shot'); }); e.warn = .35; } },
    { t: 3, k: 8, f: e => { for (let i = 0; i < 4; i++) later(e, i * .62, () => { const q = inside(G.p.x + rnd(-120, 120), G.p.y + rnd(-120, 120)); addHaz({ sh: 'safe', own: e, ...q, r: 120 - i * 8, wind: 1, dur: .1, dmg: e.dmg }); }); } },
  ],
};
