/* 戦闘の本体：主人公・当たり判定・部屋の進行 */
'use strict';
let W = 1000, H = 600; // 戦場の広さ（面積は一定、縦横比は画面に合わせる）
const G = {
  mode: 'title', run: null, p: null, foes: [], shots: [], haz: [], zones: [], fx: [], nums: [], spawns: [],
  waves: [], t: 0, slow: 0, stop: 0, paused: false, clearT: 0, banner: null, boss: null, tut: null, decals: null, roomHits: 0,
};
const In = { mx: 0, my: 0, atk: false, atkBuf: 0, dashBuf: 0, dashDir: null, art: false, holdT: 0 };

/* ---------- 技の参照 ---------- */
const lvOf = k => (G.run && G.run.boons[k]) || 0;
const bv = k => { const l = lvOf(k); return l ? BOONS[k].v(l) : 0; };
const schoolCount = s => G.run ? Object.keys(G.run.boons).filter(k => BOONS[k].s === s).length : 0;
const setOn = s => schoolCount(s) >= 3;
function addBoon(r, k, lv = 1) {
  const max = BOONS[k].max || 3, before = r.boons[k] || 0; r.boons[k] = Math.min(max, before + lv);
  if (k === 'm2') for (let i = before; i < r.boons[k]; i++) { const g = BOONS.m2.v(i + 1); r.maxhp += g; r.hp += g; }
  const sets = Object.keys(SCHOOLS).filter(setOn).length; if (sets >= 1) feat('set1'); if (sets >= 3) feat('set3');
}
const healMul = r => (1 + up('heal') * .12) * (r.karma >= 5 ? .7 : 1) * (S.opt.ease ? 1.25 : 1);
function healRun(r, v) { const a = Math.round(v * healMul(r)); r.hp = Math.min(r.maxhp, r.hp + a); return a; }
function hurtRun(r, v) { r.hp = Math.max(1, r.hp - v); }
function feat(k) { if (S.feats.includes(k)) return; S.feats.push(k); S.ink += FEATS[k].r; save(); UI.toast(`功名「${FEATS[k].n}」　墨 +${FEATS[k].r}`, false); }

/* ---------- 旅の開始と部屋 ---------- */
function newRun(mode, opt = {}) {
  const r = {
    mode, karma: opt.karma ?? 0, weapon: opt.weapon || S.weapon, art: opt.art || S.art, rs: (opt.seed ?? (Math.random() * 2 ** 31)) | 0,
    ch: 0, room: 0, depth: 0, maxhp: 100 + up('hp') * 8, hp: 0, ki: 0, money: up('money') * 40, boons: {}, reroll: up('reroll'), life: up('life'), moonUsed: false,
    might: 0, ink: 0, time: 0, kills: 0, parry: 0, just: 0, dealt: 0, taken: 0, chain: 0, next: null, step: 'room', day: opt.day,
  };
  r.hp = r.maxhp; G.run = r; G.p = null; S.st.runs++; if (S.st.runs >= 10) S.seen.s6 = 1; save();
  r.next = { k: 'boon', s: pick(Object.keys(SCHOOLS), runRnd) }; enterRoom();
}
const ROOMS = 6; // 0-3 戦い、4 休み、5 主
const chScale = r => r.mode === 'endless' ? { hp: 1 + r.depth * .13 + Math.pow(r.depth / 16, 2), dmg: 1 + r.depth * .034 } : { hp: [.85, 1.45, 2.1, 2.9, 3.4][r.ch], dmg: [.8, 1, 1.2, 1.4, 1.5][r.ch] };
function foeMul(r) {
  const c = chScale(r), k = r.karma;
  return { hp: c.hp * (k >= 1 ? 1.15 : 1) * (k >= 10 ? 1.25 : 1), dmg: c.dmg * (k >= 2 ? 1.2 : 1) * (k >= 12 ? 1.35 : 1) * (S.opt.ease ? .6 : 1), sp: k >= 6 ? 1.15 : 1, wind: (k >= 9 ? .84 : 1) * (S.opt.ease ? 1.18 : 1) };
}
function setChapterArt(idx) { if (palIdx !== idx || !G.bgReady) { palIdx = idx; PAL = PALETTES[idx]; document.body.dataset.ch = idx; View.rebuild(true); } }
function resetField() { G.foes = []; G.shots = []; G.haz = []; G.zones = []; G.fx = []; G.nums = []; G.spawns = []; G.waves = []; G.boss = null; G.slow = 0; G.stop = 0; G.clearT = 0; G.cleared = false; G.dying = 0; }

function makePlayer() {
  const r = G.run, w = WEAPONS[r.weapon];
  const p = { x: W / 2, y: H * .68, r: 13, vx: 0, vy: 0, face: -Math.PI / 2, flip: false, atk: null, step: 0, stepT: 0, dash: 0, dashA: 0, dashHit: null, inv: 0, parry: 0, parryAge: 9, charge: 0, hurt: 0, ki: Math.min(100, Math.max(r.ki, up('ki') * 12)), shield: bv('m3'), oboro: 0, hits: 0, chain: 0, chainT: 0, sure: 0, wind: 0, bolt: 4, walk: 0, w, echo: null, scarf: [], iaiT: 0, dashes: 0, dashCd: 0 };
  p.maxDash = Math.max(1, 2 + bv('w2') - (r.karma >= 11 ? 1 : 0)); p.dashes = p.maxDash;
  for (let i = 0; i < 9; i++) p.scarf.push({ x: p.x, y: p.y - 40 }); G.p = p; return p;
}
function enterRoom() {
  const r = G.run; r.step = 'room'; r.ki = G.p ? G.p.ki : r.ki; saveRun(); resetField(); UI.close(); G.mode = 'play'; G.paused = false;
  const endless = r.mode === 'endless'; setChapterArt(r.ch % 5); const fresh = r.shown !== r.ch; r.shown = r.ch; if (fresh || !G.decals) View.clearDecals(); else View.fadeDecals();
  makePlayer(); const n = r.next, isBoss = n.k === 'boss';
  G.roomHits = 0; G.roomT = 0; G.total = 0;
  if (isBoss) {
    const id = BOSS_ORDER[r.ch % 5]; G.p.y = H * .78; spawnBoss(id); Snd.mood = 'boss';
  } else { G.waves = buildWaves(r, n.k === 'elite'); Snd.mood = 'fight'; G.waveT = .7; }
  const ch = CHAPTERS[palIdx];
  if (isBoss) G.banner = { a: BOSSES[G.boss.type].n, b: BOSSES[G.boss.type].sub, t: 2.4 };
  else if (fresh && !endless) G.waveT = 1.6, G.banner = { a: ch.n, b: ch.t, c: ch.s, t: 3 };
  else G.banner = { a: endless ? `無間　${r.depth + 1}` : n.k === 'elite' ? '強敵' : `${KAN[r.room + 1]}の間`, b: '', t: 1.2 };
}
function buildWaves(r, elite) {
  const endless = r.mode === 'endless', ch = endless ? Math.min(3, Math.floor(r.depth / 4)) : Math.min(3, r.ch), prog = endless ? Math.min(14, r.depth * .6) : r.ch * 1.5 + r.room * .8;
  const list = Object.keys(FOES).filter(k => FOES[k].ch <= ch && !(ch >= 2 && FOES[k].cost === 1 && runRnd() < .5));
  const waves = [], n = (r.room < 1 && r.ch === 0 && !endless) ? 2 : ((r.room >= 2 && r.ch) || endless) ? 4 : 3, max = 6 + (r.karma >= 7 ? 2 : 0);
  for (let i = 0; i < n; i++) {
    let b = Math.round(3 + prog + i * .7) + (r.karma >= 7 ? 2 : 0); const w = []; let guard = 0;
    while (b > 0 && w.length < max && guard++ < 40) { const k = pick(list, runRnd), c = FOES[k].cost; if (c > b || (c >= 3 && w.filter(q => q.k === k).length >= 2)) continue; w.push({ k }); b -= c; }
    if (!w.length) w.push({ k: 'gaki' }); waves.push(w);
  }
  if (elite) { const last = waves[n - 1], cand = Object.keys(FOES).filter(k => FOES[k].ch <= ch && FOES[k].cost >= 2); last.length = Math.min(last.length, 3); last.unshift({ k: pick(cand, runRnd), e: pick(['速', '堅', '爆'], runRnd) }); if (r.karma >= 4) last.push({ k: pick(cand, runRnd), e: pick(['速', '堅', '爆'], runRnd) }); }
  return waves;
}
function queueSpawn(k, e, x, y, delay = .75) {
  if (x === undefined) { for (let i = 0; i < 12; i++) { x = rnd(50, W - 50); y = rnd(60, H - 40); if (Math.hypot(x - G.p.x, y - G.p.y) > 190) break; } }
  G.spawns.push({ k, e, x: clamp(x, 30, W - 30), y: clamp(y, 50, H - 20), t: delay, T: delay });
}
function saveRun() { const r = G.run; if (!r || r.mode === 'tut') return; store.set(RUN_KEY, r); }

function roomCleared() {
  const r = G.run, p = G.p, endless = r.mode === 'endless'; r.ki = p.ki; Snd.play('clear'); Snd.mood = 'calm'; feat('first');
  healRun(r, 6 + bv('m1'));
  r.money += 14 + Math.min(6, r.ch) * 4 + Math.floor(runRnd() * 8); r.ink += 5 + (endless ? Math.floor(r.depth / 5) : r.ch); if (r.money >= 400) feat('rich'); r.depth++;
  if (endless) { if (r.depth >= 20) feat('deep20'); if (r.depth >= 50) feat('deep50'); S.st.deep = Math.max(S.st.deep, r.depth); }
  if (r.next.k === 'boss') {
    r.money += 40; healRun(r, r.maxhp * .35);
    if (!endless) { r.ink += 12 + r.ch * 8; const last = r.ch === (r.karma >= 3 ? 4 : 3); if (last) return finishRun(true); r.ch++; } else { r.ink += 14; r.ch++; }
    r.room = 0; r.next = { k: 'boon', s: pick(Object.keys(SCHOOLS), runRnd) }; r.step = 'bossreward'; saveRun(); return UI.reward('rare', null, () => { r.step = 'door'; rollDoors(); });
  }
  r.step = 'reward'; saveRun(); giveReward();
}
function giveReward() {
  const r = G.run, n = r.next, go = () => { r.room++; r.step = 'door'; rollDoors(); };
  if (n.k === 'boon') return UI.reward('any', n.s, go);
  if (n.k === 'elite') { r.money += 25; r.ink += 4; return UI.reward('rare', n.s, go); }
  if (n.k === 'money') { const m = 55 + r.ch * 12; r.money += m; return UI.note('銭袋', `銭 +${m}`, go); }
  if (n.k === 'max') { r.maxhp += 12; r.hp += 12; return UI.note('骨太の線', '体力の上限 +12', go); }
  go();
}
function rollDoors() {
  const r = G.run, endless = r.mode === 'endless', d = [];
  if (r.room === ROOMS - 1) d.push({ k: 'boss' });
  else if (r.room === ROOMS - 2) d.push({ k: 'spring' }, { k: 'shop' });
  else {
    const have = Object.keys(SCHOOLS).filter(s => schoolCount(s)), a = have.length && runRnd() < .62 ? pick(have, runRnd) : pick(Object.keys(SCHOOLS), runRnd); let b; do b = pick(Object.keys(SCHOOLS), runRnd); while (b === a);
    d.push({ k: 'boon', s: a }); const q = runRnd(), el = r.karma >= 4 ? .5 : .3;
    d.push(q < el && (r.ch || r.room > 1) ? { k: 'elite', s: b } : q < .66 ? { k: 'boon', s: b } : q < .83 ? { k: 'max' } : { k: 'money' });
    if (runRnd() < .5) d.push({ k: 'event', e: Math.floor(runRnd() * EVENTS.length) });
  }
  r.doors = d; r.step = 'door'; saveRun(); UI.doors(d);
}
function chooseDoor(d) {
  const r = G.run; r.next = d; r.doors = null;
  if (d.k === 'spring') { const h = healRun(r, r.maxhp * .4); return UI.note('湧き水', `体力 +${h}`, () => { r.room++; rollDoors(); }); }
  if (d.k === 'shop') return UI.shop(() => { r.room++; rollDoors(); });
  if (d.k === 'event') return UI.event(EVENTS[d.e], () => { r.room++; rollDoors(); });
  enterRoom();
}
function resumeRun(r) {
  G.run = r; G.p = null; resetField(); G.mode = 'menu'; setChapterArt(r.ch % 5); View.clearDecals();
  if (r.step === 'room') return enterRoom(); makePlayer(); Snd.mood = 'calm';
  if (r.step === 'reward') return giveReward();
  if (r.step === 'bossreward') return UI.reward('rare', null, () => { r.step = 'door'; rollDoors(); });
  if (r.doors) UI.doors(r.doors); else rollDoors();
}
function finishRun(win) {
  const r = G.run; store.del(RUN_KEY); G.mode = 'result'; Snd.mood = 'calm';
  if (win) r.ink += 40; const gain = Math.round(r.ink * (1 + r.karma * .12) * (1 + up('ink') * .08)); S.ink += gain; S.st.time += r.time;
  let unlock = null;
  if (win) {
    S.st.wins++; S.wins[r.weapon] = Math.max(S.wins[r.weapon] ?? -1, r.karma); if (!S.st.best || r.time < S.st.best) S.st.best = r.time;
    if (r.mode === 'story' && r.karma >= S.karmaMax && S.karmaMax < KARMA.length - 1) { S.karmaMax = r.karma + 1; unlock = `業「${KAN[S.karmaMax]}」が解かれた`; }
    if (r.time <= 780) feat('fast'); if (r.karma >= 3) feat('k3'); if (r.karma >= 5) S.seen.s10 = 1; if (r.karma >= 8) feat('k8'); if (r.karma >= 12) feat('k12'); if (Object.keys(WEAPONS).every(k => S.wins[k] !== undefined)) feat('armsall');
  }
  if (r.mode === 'daily') { const sc = dailyScore(r, win); r.score = sc; const o = S.daily[r.day]; if (!o || sc > o) S.daily[r.day] = sc; }
  save(); Snd.play(win ? 'get' : 'fall'); UI.result(win, gain, unlock);
}
const dailyScore = (r, win) => Math.round(r.depth * 400 + r.kills * 12 + r.parry * 25 + r.just * 25 + (win ? 6000 + Math.max(0, 1800 - r.time) * 4 : 0) - r.taken * 2);

/* ---------- 敵への攻撃 ---------- */
function gainKi(v) { const p = G.p, b = p.ki; p.ki = Math.min(100, p.ki + v * (1 + bv('t6') / 100)); if (b < 100 && p.ki >= 100) Snd.play('ready'); }
function hitFoe(e, dmg, o = {}) {
  if (e.dead || e.inv > 0) return 0;
  const r = G.run, p = G.p; let m = 1 + up('atk') * .04 + (r.might || 0) / 100, crit = false, post = o.post || 0;
  if (o.slash) {
    if (p.wind > 0) m += bv('w4') / 100; if (p.oboro > 0) m += .5;
    let cr = .05 + bv('s1') / 100; if (p.sure > 0) { cr = 1; m += bv('s3') / 100; }
    if (Math.random() < cr) { crit = true; m *= 1.6 + bv('s2') / 100; if (setOn('kage')) p.dashCd = Math.max(0, p.dashCd - .45); }
  }
  if ((e.slow > 0 || e.frz > 0) && lvOf('i3')) m += bv('i3') / 100;
  if (e.stun > 0) m *= 1.5 + bv('s6') / 100;
  let guard = false;
  if (e.type === 'yoroi' && e.stun <= 0 && e.frz <= 0 && o.dir !== undefined && Math.abs(angDiff(e.face, o.dir + Math.PI)) < 1.15) { m *= .22; guard = true; post *= .8; }
  if (e.elite === '堅') m *= .75;
  dmg = Math.max(1, Math.round(dmg * m * rnd(.94, 1.06))); e.hp -= dmg; r.dealt += dmg; e.flash = .12;
  if (!e.boss && lvOf('s5') && o.slash && e.hp > 0 && e.hp < e.max * bv('s5') / 100) { e.hp = 0; crit = true; }
  if (S.opt.nums) G.nums.push({ x: e.x + rnd(-8, 8), y: e.y - e.r * 2.4 - 14, t: 0, v: guard ? '硬' : dmg, crit, c: o.col });
  if (o.slash) {
    gainKi(o.ki ?? 2.6); p.chain++; p.chainT = 2.6; if (p.chain > r.chain) r.chain = p.chain; if (p.chain === 50) feat('chain50'); if (p.chain === 150) feat('chain150');
    Snd.play(crit ? 'crit' : 'hit'); ink(e.x, e.y - e.r, crit ? 9 : 5, o.dir ?? 0); if (!e.boss && !guard && o.dir !== undefined) { const kb = (o.kb ?? 90) * (e.r > 22 ? .3 : 1); e.kx += Math.cos(o.dir) * kb; e.ky += Math.sin(o.dir) * kb; }
    if (lvOf('f1')) burn(e, bv('f1'));
    if (lvOf('i1')) chill(e, 1);
    if (lvOf('t1') && !o.echo && ++p.hits % 4 === 0) bolt(e, bv('t1'));
  }
  if (post && e.stun <= 0) { e.pos += post; e.posT = 0; if (e.pos >= e.post) breakFoe(e); }
  if (e.hp <= 0) killFoe(e, o); return dmg;
}
function breakFoe(e) { e.pos = 0; e.stun = e.boss ? 2.6 : 1.9; e.q = []; e.busy = 0; cancelHaz(e); G.nums.push({ x: e.x, y: e.y - e.r * 2.6 - 26, t: 0, v: '崩', crit: true, big: true }); Snd.play('break'); G.stop = Math.max(G.stop, .06); }
const cancelHaz = e => { G.haz = G.haz.filter(h => h.own !== e || h.free); };
function burn(e, dps) { e.burn = 3; e.burnD = Math.max(e.burnD || 0, dps * (1 + bv('f4') / 100)); }
function chill(e, n) { e.slow = Math.max(e.slow, 2); if (!lvOf('i1')) return; e.chill = (e.chill || 0) + n; if (e.chill >= bv('i1') * (e.boss ? 3 : 1)) { e.chill = 0; freeze(e, 1.3); } }
function freeze(e, t) { if (setOn('frost')) t *= 1.5; if (e.boss) t *= .35; e.frz = Math.max(e.frz, t); G.fx.push({ k: 'ring', x: e.x, y: e.y - e.r, r0: 8, r1: e.r + 26, t: 0, T: .35, c: SCHOOLS.frost.c }); }
function bolt(e, dmg, jumps = 2 + bv('t5')) {
  if (setOn('bolt')) dmg *= 1.5; const hit = [e]; let cur = e, from = { x: e.x + rnd(-40, 40), y: e.y - 190 };
  Snd.play('bolt'); for (let i = 0; i <= jumps; i++) { G.fx.push({ k: 'bolt', x: from.x, y: from.y, x2: cur.x, y2: cur.y - cur.r, t: 0, T: .24, s: Math.random() * 99 }); hitFoe(cur, dmg * Math.pow(.85, i), { col: SCHOOLS.bolt.c, post: 5 }); from = { x: cur.x, y: cur.y - cur.r }; let b = null, bd = 190; for (const f of G.foes) if (!f.dead && !hit.includes(f)) { const d = dist(cur, f); if (d < bd) { bd = d; b = f; } } if (!b) break; hit.push(b); cur = b; }
}
function blast(x, y, r, dmg, col, o = {}) { G.fx.push({ k: 'ring', x, y, r0: 10, r1: r, t: 0, T: .38, c: col, fat: true }); for (const e of [...G.foes]) if (!e.dead && Math.hypot(e.x - x, e.y - y) < r + e.r) { hitFoe(e, dmg, { col, post: o.post ?? 6 }); if (o.burn && !e.dead) burn(e, bv('f1') || 6); if (o.frz && !e.dead) freeze(e, o.frz); } }
function killFoe(e, o = {}) {
  if (e.dead) return; e.dead = true; const r = G.run; r.kills++; S.st.kills++; if (S.st.kills >= 1000) S.seen.s7 = 1; if (S.st.kills >= 500) feat('kill500'); if (S.st.kills >= 3000) feat('kill3000'); S.seen[e.type] = (S.seen[e.type] || 0) + 1;
  cancelHaz(e); Snd.play('kill'); const a = o.dir ?? angTo(G.p, e); View.stain(e.x, e.y - e.r * .5, e.r * rnd(.8, 1.15), a, e.boss); ink(e.x, e.y - e.r, 16, a);
  G.fx.push({ k: 'dissolve', sp: e.type, x: e.x, y: e.y, flip: e.flip, s: e.s, t: 0, T: .55 });
  if (lvOf('m4')) healRun(r, bv('m4'));
  if (e.burn > 0 && lvOf('f3')) blast(e.x, e.y, 92, bv('f3'), SCHOOLS.fire.c, { burn: true });
  if (lvOf('i5')) for (let i = 0; i < 6; i++) { const q = i / 6 * TAU + rnd(.5); G.shots.push({ x: e.x, y: e.y - 8, vx: Math.cos(q) * 330, vy: Math.sin(q) * 330, r: 6, dmg: bv('i5'), life: .7, mine: true, k: 'ice', hit: [e] }); }
  if (e.elite === '爆') addHaz({ sh: 'circle', x: e.x, y: e.y, r: 95, wind: .9, dmg: 16, free: true });
  if (e.boss) {
    S.bosses[e.type] = (S.bosses[e.type] || 0) + 1; const i = BOSS_ORDER.indexOf(e.type); feat('boss' + (i + 1)); S.seen[['s2', 's3', 's4', 's5', 's9'][i]] = 1; if (!G.roomHits) feat('clean');
    for (const f of G.foes) if (f !== e && !f.dead) killFoe(f); G.shots = []; G.haz = []; G.spawns = []; G.stop = .18; G.slow = 1;
  }
}
function ink(x, y, n, a) { if (G.fx.length > 230) return; for (let i = 0; i < n; i++) { const q = a + rnd(-.9, .9), v = rnd(50, 270); G.fx.push({ k: 'ink', x, y, vx: Math.cos(q) * v, vy: Math.sin(q) * v * .7 - 40, r: rnd(1.2, 4.2), t: 0, T: rnd(.25, .6) }); } }

/* ---------- 主人公の被弾・弾き・見切り ---------- */
const parryWin = () => .15 + up('parry') * .015 + bv('m5') / 1000 + (S.opt.ease ? .06 : 0);
function parried(e, melee) {
  const p = G.p, r = G.run; p.parry = Math.max(p.parry, .08); p.sure = 2.5; p.inv = Math.max(p.inv, .18); r.parry++; S.st.parry++; if (r.parry >= 25) feat('parry10'); if (S.st.parry >= 500) feat('parry300'); if (S.st.parry >= 100) S.seen.s8 = 1;
  Snd.play('parry'); vib(18); G.stop = Math.max(G.stop, .07); gainKi(11); G.fx.push({ k: 'parry', x: p.x + Math.cos(p.face) * 22, y: p.y - 26, t: 0, T: .32, a: rnd(TAU) }); if (G.tut) G.tut.parry++;
  if (e && !e.dead) { if (melee) { e.pos += e.boss ? 38 : 34; e.posT = 0; if (!e.boss) { e.busy = Math.max(e.busy, .55); e.kx += Math.cos(angTo(p, e)) * 190; e.ky += Math.sin(angTo(p, e)) * 190; } if (e.pos >= e.post) breakFoe(e); } if (lvOf('t3')) bolt(e, bv('t3'), 1 + bv('t5')); }
  if (lvOf('f6')) blast(p.x, p.y, 105, bv('f6'), SCHOOLS.fire.c, { burn: true });
}
function justDodge() { const p = G.p, r = G.run; if (p.justed) return; p.justed = true; p.sure = 2.5; r.just++; S.st.just++; if (r.just >= 20) feat('just20'); G.slow = .75; gainKi(10); Snd.play('just'); G.nums.push({ x: p.x, y: p.y - 72, t: 0, v: '見切', big: true, crit: true }); if (G.tut) G.tut.just++; }
/* 当たる寸前の攻撃の中から避けたか */
const threatened = p => { const w = setOn('wind') ? .3 : .22; return G.haz.some(h => !h.soft && !(h.fake && h.sh !== 'line') && h.T - h.t < w && hazHits(h, p)) || G.shots.some(s => { if (s.mine) return false; const v = Math.hypot(s.vx, s.vy), dx = p.x - s.x, dy = p.y - 16 - s.y; return Math.hypot(dx, dy) < s.r + 14 + v * w * .7 && dx * s.vx + dy * s.vy > 0; }); };
function hurtPlayer(dmg, o = {}) {
  const p = G.p, r = G.run; if (G.cleared || G.dying) return 'none';
  if (p.dash > 0 || p.iaiT > 0) { if (p.dash > 0 && p.dashAge < (setOn('wind') ? .19 : .13)) justDodge(); return 'dodge'; }
  if (o.block && p.parry > 0) { parried(o.own, o.melee); return 'parry'; }
  if (p.inv > 0 || p.oboro > 0) return 'none';
  if (p.shield > 0) { p.shield--; p.inv = .7; G.fx.push({ k: 'ring', x: p.x, y: p.y - 20, r0: 14, r1: 54, t: 0, T: .4, c: SCHOOLS.moon.c }); Snd.play('parry'); return 'shield'; }
  dmg = Math.max(1, Math.round(dmg * foeMul(r).dmg * (1 - bv('i4') / 100))); r.hp -= dmg; r.taken += dmg; G.roomHits++; p.inv = .75; p.hurt = .28; p.atk = null; p.charge = 0; p.chain = 0; Snd.play('hurt'); vib(45); G.stop = Math.max(G.stop, .06);
  G.nums.push({ x: p.x, y: p.y - 66, t: 0, v: '-' + dmg, me: true }); ink(p.x, p.y - 22, 8, rnd(TAU)); if (o.x !== undefined) { const a = Math.atan2(p.y - o.y, p.x - o.x); p.vx = Math.cos(a) * 260; p.vy = Math.sin(a) * 260; }
  if (lvOf('i4')) for (const e of G.foes) if (!e.dead && dist(e, p) < 130) freeze(e, 1.2);
  if (r.hp <= 0) {
    if (r.mode === 'tut') { r.hp = r.maxhp; return 'hit'; }
    const rev = r.life > 0 ? (r.life--, .5) : (setOn('moon') && !r.moonUsed) ? (r.moonUsed = true, .3) : 0;
    if (rev) { r.hp = Math.round(r.maxhp * rev); p.inv = 2.2; G.shots = G.shots.filter(s => s.mine); G.fx.push({ k: 'ring', x: p.x, y: p.y, r0: 10, r1: 220, t: 0, T: .8, c: SCHOOLS.moon.c, fat: true }); G.banner = { a: '描き直し', b: 'まだ、終わらない', t: 1.6 }; Snd.play('get'); } else { r.hp = 0; G.dying = 1.7; Snd.mood = 'calm'; View.stain(p.x, p.y - 8, 30, rnd(TAU)); }
  }
  return 'hit';
}

/* ---------- 斬撃 ---------- */
function aimTarget(range) {
  const p = G.p, mv = Math.hypot(In.mx, In.my) > .3 ? Math.atan2(In.my, In.mx) : null; let best = null, bs = 1e9;
  for (const e of G.foes) { if (e.dead || e.inv > 0) continue; const d = dist(p, e) - e.r; if (d > range) continue; const s = d + (mv === null ? 0 : Math.abs(angDiff(mv, angTo(p, e))) * 70); if (s < bs) { bs = s; best = e; } } return best;
}
function startSlash() {
  const p = G.p, w = p.w; if (p.stepT <= 0) p.step = 0; const s = w.combo[p.step], t = aimTarget(s.r + 90);
  p.face = t ? angTo(p, t) : Math.hypot(In.mx, In.my) > .25 ? Math.atan2(In.my, In.mx) : p.face; if (Math.abs(Math.cos(p.face)) > .1) p.flip = Math.cos(p.face) < 0;
  const sp = 1 + bv('w6') / 100, T = s.t / sp; const gap = t ? Math.max(0, dist(p, t) - t.r - s.r * .6) : 26;
  p.atk = { s, i: p.step, t: 0, T, hit: false, dir: p.face, lunge: Math.min(75, gap) / (T * .4), last: p.step === w.combo.length - 1 };
  p.parry = p.parryAge > .38 ? parryWin() : Math.min(.05, parryWin() * .35); p.parryAge = 0; p.step = (p.step + 1) % w.combo.length; p.stepT = T + .45; if (G.tut) G.tut.slash++; Snd.play(s.d > 24 ? 'heavy' : 'slash');
}
function slashHit(dir, s, mul, o = {}) {
  const p = G.p; let n = 0; for (const e of [...G.foes]) { if (e.dead) continue; const d = dist(p, e); if (d < s.r + e.r && (d < e.r + 22 || Math.abs(angDiff(dir, angTo(p, e))) < s.a / 2 + Math.asin(Math.min(1, e.r / Math.max(d, 1))))) { hitFoe(e, s.d * mul, { slash: true, dir: angTo(p, e), post: s.d * .8 * p.w.post, ...o }); n++; } }
  if (n) { p.sure = o.echo ? p.sure : 0; if (!o.echo) G.stop = Math.max(G.stop, s.d > 16 ? .05 : .028); } return n;
}
function iai() {
  const p = G.p, w = p.w, t = aimTarget(w.iaiR); p.face = t ? angTo(p, t) : Math.hypot(In.mx, In.my) > .25 ? Math.atan2(In.my, In.mx) : p.face; const a = p.face, mul = 1 + bv('m6') / 100, x0 = p.x, y0 = p.y; if (Math.abs(Math.cos(a)) > .1) p.flip = Math.cos(a) < 0;
  Snd.play('heavy'); vib(12); if (G.tut) G.tut.iai++; const o = { slash: true, post: 34 * w.post, ki: 5, kb: 150 };
  const line = (len, wd) => { for (const e of [...G.foes]) if (!e.dead && lineHit(x0, y0, a, len, wd, e.x, e.y, e.r)) hitFoe(e, w.iaiD * mul, { ...o, dir: a }); };
  if (w.iai === 'pass') { p.iaiT = .16; p.iaiV = { x: Math.cos(a) * w.iaiR / .16, y: Math.sin(a) * w.iaiR / .16 }; line(w.iaiR, 44); G.fx.push({ k: 'cut', x: x0, y: y0 - 22, a, len: w.iaiR + 40, w: 20, t: 0, T: .42 }); }
  else if (w.iai === 'pierce') { line(w.iaiR, 26); G.fx.push({ k: 'cut', x: x0, y: y0 - 22, a, len: w.iaiR, w: 26, t: 0, T: .4 }); }
  else if (w.iai === 'moon') { slashHit(a, { d: w.iaiD, r: w.iaiR, a: TAU }, mul, { post: 90, kb: 260 }); G.fx.push({ k: 'arc', x: p.x, y: p.y - 18, a, r: w.iaiR, w: TAU, t: 0, T: .42, big: true }); }
  else if (w.iai === 'pull') { for (const e of G.foes) if (!e.dead && dist(e, p) < w.iaiR + e.r) { if (!e.boss) { const q = angTo(e, p), d = Math.max(0, dist(e, p) - 60); e.kx = Math.cos(q) * d * 7; e.ky = Math.sin(q) * d * 7; e.busy = Math.max(e.busy, .5); cancelHaz(e); } } slashHit(a, { d: w.iaiD, r: w.iaiR, a: TAU }, mul, { kb: 0, post: 28 }); G.fx.push({ k: 'arc', x: p.x, y: p.y - 18, a, r: w.iaiR, w: TAU, t: 0, T: .4, big: true, rev: true }); }
  else p.flurry = { n: 6, t: 0, mul };
  p.parry = .1; p.sure = 0; if (lvOf('f5')) for (const q of [-.24, 0, .24]) G.shots.push({ x: p.x, y: p.y - 10, vx: Math.cos(a + q) * 430, vy: Math.sin(a + q) * 430, r: 15, dmg: bv('f5'), life: .8, mine: true, k: 'fire', pierce: true, hit: [] });
  if (lvOf('i2')) G.zones.push({ x: p.x, y: p.y, r: 95, t: 4, T: 4, k: 'ice', dps: bv('i2') });
}
function useArt() {
  const p = G.p; if (p.ki < 100) return; p.ki = 0; const a = G.run.art, col = PAL.ink; Snd.play('heavy'); Snd.play('get'); vib(25); if (G.tut) G.tut.art++; p.inv = Math.max(p.inv, .5);
  const mul = G.run.mode === 'endless' ? 1 + G.run.depth * .06 : 1 + G.run.ch * .25; G.banner = { a: ARTS[a].n, b: '', t: .8 };
  if (a === 'arashi') { G.shots = G.shots.filter(s => s.mine); blast(p.x, p.y, 235, 95 * mul, col, { post: 60 }); for (let i = 0; i < 5; i++) G.fx.push({ k: 'arc', x: p.x, y: p.y - 14, a: i * 1.3, r: 95 + i * 32, w: 2.6, t: -i * .04, T: .45, big: true }); }
  else if (a === 'shigure') p.rain = { n: 12, t: 0, d: 24 * mul };
  else if (a === 'oboro') p.oboro = 5;
  else { const t = aimTarget(2000), q = t ? angTo(p, t) : p.face; for (const e of [...G.foes]) if (!e.dead && lineHit(p.x, p.y, q, 2000, 80, e.x, e.y, e.r)) hitFoe(e, 165 * mul, { post: 110 }); G.fx.push({ k: 'dragon', x: p.x, y: p.y - 14, a: q, t: 0, T: 1 }); }
}
function lineHit(x, y, a, len, hw, px, py, r) { const dx = px - x, dy = py - y, u = dx * Math.cos(a) + dy * Math.sin(a), v = Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)); return u > -r && u < len + r && v < hw + r; }

/* ---------- 毎刻みの更新 ---------- */
function updatePlayer(dt) {
  const p = G.p, r = G.run, ml = Math.hypot(In.mx, In.my), mx = ml > 1 ? In.mx / ml : In.mx, my = ml > 1 ? In.my / ml : In.my;
  for (const k of ['inv', 'parry', 'stepT', 'hurt', 'oboro', 'sure', 'wind', 'chainT']) if (p[k] > 0) p[k] -= dt; p.parryAge += dt; if (p.chainT <= 0) p.chain = 0;
  if (p.dashes < p.maxDash) { p.dashCd -= dt * (1 + up('dash') * .1); if (p.dashCd <= 0) { p.dashes++; p.dashCd = .95; } }
  if (In.atkBuf > 0) In.atkBuf -= dt; if (In.dashBuf > 0) In.dashBuf -= dt;
  if (In.art) { In.art = false; useArt(); }
  if (p.rain) { p.rain.t -= dt; if (p.rain.t <= 0) { p.rain.t = .075; const al = G.foes.filter(e => !e.dead); if (al.length) { const e = pick(al); G.fx.push({ k: 'cut', x: e.x + 32, y: e.y - 165, a: 1.77, len: 175, w: 11, t: 0, T: .3 }); hitFoe(e, p.rain.d, { slash: true, ki: 0, dir: 1.6, kb: 0, post: 9 }); } if (--p.rain.n <= 0) p.rain = null; } }
  if (p.flurry) { p.flurry.t -= dt; if (p.flurry.t <= 0) { p.flurry.t = .06; const a = rnd(TAU); slashHit(a, { d: p.w.iaiD, r: p.w.iaiR, a: TAU }, p.flurry.mul, { kb: 12, post: 10, ki: 1.2 }); Snd.play('slash'); G.fx.push({ k: 'arc', x: p.x, y: p.y - 18, a, r: p.w.iaiR, w: 2.6, t: 0, T: .22 }); if (--p.flurry.n <= 0) p.flurry = null; } }
  if (p.echo) { p.echo.t -= dt; if (p.echo.t <= 0) { const e = p.echo; p.echo = null; G.fx.push({ k: 'arc', x: p.x, y: p.y - 18, a: e.dir, r: e.s.r + 12, w: e.s.a, t: 0, T: .28, pale: true, rev: true }); slashHit(e.dir, { ...e.s, r: e.s.r + 12 }, bv('s4') / 100, { echo: true, ki: .5, post: 2, kb: 20 }); } }
  if (lvOf('t4')) { p.bolt -= dt; if (p.bolt <= 0) { p.bolt = 4; const al = G.foes.filter(e => !e.dead && !(e.inv > 0)); if (al.length) bolt(pick(al), bv('t4')); } }
  if (lvOf('i6')) for (const e of G.foes) if (!e.dead && dist(e, p) < bv('i6')) e.slow = Math.max(e.slow, .3);

  if (p.iaiT > 0) { p.iaiT -= dt; p.x += p.iaiV.x * dt; p.y += p.iaiV.y * dt; }
  else if (p.dash > 0) {
    p.dash -= dt; p.dashAge += dt; p.x += Math.cos(p.dashA) * 880 * dt; p.y += Math.sin(p.dashA) * 880 * dt; if (Math.random() < .7) G.fx.push({ k: 'ghost', x: p.x, y: p.y, flip: p.flip, t: 0, T: .25 });
    if (lvOf('f2') && (p.trail -= dt) <= 0) { p.trail = .04; G.zones.push({ x: p.x, y: p.y, r: 30, t: 2.2, T: 2.2, k: 'fire', dps: bv('f2') }); }
    if (lvOf('t2') || setOn('wind')) for (const e of G.foes) if (!e.dead && !p.dashHit.includes(e) && dist(e, p) < e.r + 34) { p.dashHit.push(e); if (setOn('wind')) hitFoe(e, 15 + r.ch * 5, { slash: true, dir: p.dashA, post: 8, ki: 1 }); if (lvOf('t2') && !e.dead) bolt(e, bv('t2'), bv('t5')); }
    if (p.dash <= 0) { p.wind = 2; if (lvOf('w5')) blast(p.x, p.y, 92, bv('w5'), SCHOOLS.wind.c); }
  } else {
    if (In.dashBuf > 0 && p.dashes > 0 && p.hurt <= .1) {
      if (p.dashes === p.maxDash) p.dashCd = .95; p.dashes--; In.dashBuf = 0; p.dash = .17; p.dashAge = 0; p.justed = false; p.dashHit = []; p.trail = 0; p.nearMiss = threatened(p); p.dashA = In.dashDir ?? (ml > .25 ? Math.atan2(my, mx) : p.face); p.atk = null; p.charge = 0; p.chargeReady = false; p.face = p.dashA; if (Math.abs(Math.cos(p.dashA)) > .1) p.flip = Math.cos(p.dashA) < 0; Snd.play('dash'); if (p.nearMiss) justDodge(); if (G.tut) G.tut.dash++; In.dashDir = null;
    } else if (p.atk) {
      const a = p.atk; a.t += dt; if (a.t < a.T * .4) { p.x += Math.cos(a.dir) * a.lunge * dt; p.y += Math.sin(a.dir) * a.lunge * dt; }
      if (!a.hit && a.t >= a.T * .26) { a.hit = true; G.fx.push({ k: 'arc', x: p.x, y: p.y - 18, a: a.dir, r: a.s.r, w: Math.min(a.s.a, 5), t: 0, T: .2 + a.s.t * .25, rev: a.i % 2 === 1, thrust: a.s.a < 1.1, big: a.last }); slashHit(a.dir, a.s, 1); if (lvOf('s4')) p.echo = { t: .13, dir: a.dir, s: a.s }; if (a.last && lvOf('w3')) G.shots.push({ x: p.x, y: p.y - 12, vx: Math.cos(a.dir) * 520, vy: Math.sin(a.dir) * 520, r: 20, dmg: bv('w3'), life: .75, mine: true, k: 'wind', pierce: true, hit: [] }); }
      if (a.t >= a.T) p.atk = null; else if (a.t > a.T * .62 && In.atkBuf > 0) { p.atk = null; In.atkBuf = 0; startSlash(); }
    } else if (In.atkBuf > 0 && p.hurt <= 0 && !p.flurry) { In.atkBuf = 0; p.charge = 0; startSlash(); }
    /* 押し続けると溜め */
    const need = p.w.ch * (1 - bv('m6') / 100);
    if (In.atk && !p.atk && p.hurt <= 0 && !p.flurry) { p.charge += dt; if (p.charge >= need && !p.chargeReady) { p.chargeReady = true; Snd.play('ready'); vib(8); } } else if (!In.atk) { if (p.chargeReady && p.hurt <= 0) iai(); p.charge = 0; p.chargeReady = false; }
    if (p.hurt > 0) p.chargeReady = false;
    p.chargeF = clamp(p.charge / need, 0, 1);
    let sp = 222 * (1 + bv('w1') / 100) * (p.atk ? .32 : p.charge > .05 ? .5 : 1); if (G.zones.some(z => z.foe && z.k !== 'burn' && Math.hypot(z.x - p.x, z.y - p.y) < z.r)) sp *= .5;
    p.vx *= Math.pow(.0005, dt); p.vy *= Math.pow(.0005, dt); if (p.hurt <= .1) { p.x += mx * sp * dt; p.y += my * sp * dt; if (ml > .2 && !p.atk) { p.face = Math.atan2(my, mx); if (Math.abs(mx) > .15) p.flip = mx < 0; p.walk += dt * sp * .05 * Math.min(1, ml); if (G.tut) G.tut.move += dt; } } p.x += p.vx * dt; p.y += p.vy * dt;
  }
  p.x = clamp(p.x, 20, W - 20); p.y = clamp(p.y, 34, H - 14);
  const s = p.scarf, d = p.flip ? 1 : -1; s[0].x = p.x + d * 3; s[0].y = p.y - 43; for (let i = 1; i < s.length; i++) { s[i].x += d * 40 * dt + Math.sin(G.t * 2.6 + i * .7) * 7 * dt; s[i].y += (30 + Math.sin(G.t * 2.1 + i * .9) * 24) * dt; const a = Math.atan2(s[i].y - s[i - 1].y, s[i].x - s[i - 1].x), L = 5.6; if (Math.hypot(s[i].x - s[i - 1].x, s[i].y - s[i - 1].y) > L) { s[i].x = s[i - 1].x + Math.cos(a) * L; s[i].y = s[i - 1].y + Math.sin(a) * L; } }
}

/* 敵の攻撃範囲。wind 秒の予兆のあと dur 秒だけ当たる */
function addHaz(h) { const o = Object.assign({ x: 0, y: 0, a: 0, r: 60, w: 1.4, len: 200, hw: 16, wind: .7, dur: .1, dmg: 10, t: 0, block: false, own: null }, h); o.wind *= foeMul(G.run).wind; o.T = o.wind; G.haz.push(o); return o; }
function hazHits(h, p) {
  const d = Math.hypot(p.x - h.x, p.y - h.y); switch (h.sh) {
    case 'circle': return d < h.r + 5;
    case 'cone': return d < h.r + 8 && (d < 24 || Math.abs(angDiff(h.a, Math.atan2(p.y - h.y, p.x - h.x))) < h.w / 2 + .08);
    case 'line': return lineHit(h.x, h.y, h.a, h.len, h.hw, p.x, p.y, 7);
    case 'ring': return Math.abs(d - h.cr) < 13; case 'safe': return d > h.r;
  }
}
function updateHaz(dt) {
  const p = G.p; for (const h of [...G.haz]) {
    if (h.own && !h.free) { if (h.own.dead) { h.done = true; continue; } if (h.own.frz > 0) continue; if (h.stick) { h.x = h.own.x; h.y = h.own.y; } if (h.aim && h.t < h.T * h.aim) { h.a = angTo(h, p); if (!h.keep) h.own.face = h.a; } }
    h.t += dt * (h.own && h.own.slow > 0 && !h.own.boss ? .75 : 1);
    if (h.t >= h.T) {
      if (!h.fired) { h.fired = true; if (h.fn) h.fn(h); if (h.snd !== '') Snd.play(h.snd || (h.block ? 'slash' : 'slam')); }
      if (h.sh === 'ring') h.cr = (h.t - h.T) / h.dur * h.r;
      if (!h.hit && !h.fake && hazHits(h, p)) { const q = hurtPlayer(h.dmg, { block: h.block, own: h.own, melee: true, x: h.x, y: h.y }); if (q !== 'none') h.hit = true; }
      if (h.t >= h.T + h.dur) h.done = true;
    }
  }
  G.haz = G.haz.filter(h => !h.done);
}
function foeShot(e, a, sp, o = {}) { G.shots.push(Object.assign({ x: e.x, y: e.y - (e.r > 25 ? 26 : 16), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 7, dmg: e.dmg, life: 6, own: e, block: true, k: 'orb' }, o)); }
function updateShots(dt, fdt) {
  const p = G.p; for (const s of G.shots) {
    const d = s.mine ? dt : fdt; s.life -= d; if (s.home && !s.mine) { const a = Math.atan2(s.vy, s.vx), q = angDiff(a, Math.atan2(p.y - 16 - s.y, p.x - s.x)), v = Math.hypot(s.vx, s.vy), n = a + clamp(q, -s.home * d, s.home * d); s.vx = Math.cos(n) * v; s.vy = Math.sin(n) * v; }
    s.x += s.vx * d; s.y += s.vy * d; if (s.x < -30 || s.y < -40 || s.x > W + 30 || s.y > H + 30) s.life = 0;
    if (s.mine) { for (const e of G.foes) if (!e.dead && !s.hit.includes(e) && Math.hypot(e.x - s.x, e.y - e.r * .7 - s.y) < e.r + s.r) { s.hit.push(e); hitFoe(e, s.dmg, { post: s.post || 6, dir: Math.atan2(s.vy, s.vx) }); if (s.k === 'fire' && !e.dead) burn(e, bv('f1') || 6); if (s.k === 'ice' && !e.dead) e.slow = 2; if (!s.pierce) { s.life = 0; break; } } }
    else if (Math.hypot(p.x - s.x, p.y - 16 - s.y) < s.r + 11) {
      const q = hurtPlayer(s.dmg, { block: s.block, own: null, x: s.x, y: s.y }); if (q === 'parry') { const t = s.own && !s.own.dead ? s.own : aimTarget(900), a = t ? Math.atan2(t.y - t.r * .7 - s.y, t.x - s.x) : Math.atan2(-s.vy, -s.vx); s.mine = true; s.home = 0; s.hit = []; s.vx = Math.cos(a) * 640; s.vy = Math.sin(a) * 640; s.dmg = (s.own && s.own.boss ? 26 : 34) * (1 + G.run.ch * .3); s.post = 26; s.life = 2; if (lvOf('t3') && t) bolt(t, bv('t3'), 1 + bv('t5')); } else if (q === 'hit' || q === 'shield') s.life = 0;
    }
  }
  G.shots = G.shots.filter(s => s.life > 0);
}
function updateZones(dt) {
  const p = G.p; for (const z of G.zones) { z.t -= dt; if (z.foe) { if (z.k === 'burn' && (z.cd = (z.cd || 0) - dt) <= 0 && Math.hypot(z.x - p.x, z.y - p.y) < z.r) { if (hurtPlayer(z.dmg || 8, { x: z.x, y: z.y }) !== 'none') z.cd = .8; } continue; }
    z.tick = (z.tick || 0) - dt; if (z.tick <= 0) { z.tick = .5; for (const e of [...G.foes]) if (!e.dead && Math.hypot(e.x - z.x, e.y - z.y) < z.r + e.r) { if (z.k === 'fire' && (e.zcd || 0) > G.t) continue; e.zcd = G.t + .45; hitFoe(e, z.dps * .5, { col: SCHOOLS[z.k === 'fire' ? 'fire' : 'frost'].c }); if (z.k === 'ice') e.slow = Math.max(e.slow, 1); } } }
  G.zones = G.zones.filter(z => z.t > 0);
}
function updateFx(dt) { for (const f of G.fx) { f.t += dt; if (f.k === 'ink') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 420 * dt; f.vx *= .96; } } G.fx = G.fx.filter(f => f.t < f.T); for (const n of G.nums) n.t += dt; G.nums = G.nums.filter(n => n.t < .85); if (G.nums.length > 40) G.nums.splice(0, G.nums.length - 40); }

function step(dt) {
  if (G.mode !== 'play' || G.paused) return; const r = G.run;
  if (G.banner && (G.banner.t -= dt) <= 0) G.banner = null;
  if (G.stop > 0) { G.stop -= dt; updateFx(dt * .3); return; }
  if (G.dying > 0) { G.dying -= dt; updateFx(dt * .5); if (G.dying <= 0) { G.dying = 0; finishRun(false); } return; }
  G.t += dt; r.time += dt; G.roomT += dt; if (G.slow > 0) G.slow -= dt; const fdt = G.slow > 0 ? dt * .32 : dt;
  updatePlayer(dt); updateFoes(fdt); updateHaz(fdt); updateShots(dt, fdt); updateZones(dt); updateFx(dt);
  for (const s of G.spawns) { s.t -= fdt; if (s.t <= 0) makeFoe(s.k, s.x, s.y, s.e); } G.spawns = G.spawns.filter(s => s.t > 0); G.foes = G.foes.filter(e => !e.dead);
  if (G.tut) return Tut.update(dt);
  if (!G.foes.length && !G.spawns.length && !G.dying) {
    if (G.waves.length) { G.waveT -= dt; if (G.waveT <= 0) { for (const w of G.waves.shift()) queueSpawn(w.k, w.e, undefined, undefined, rnd(.6, 1)); G.waveT = .35; } }
    else { if (!G.cleared) { G.cleared = true; G.clearT = r.next.k === 'boss' ? 1.9 : .9; G.shots = G.shots.filter(s => s.mine); G.haz = []; } G.clearT -= dt; if (G.clearT <= 0) { G.mode = 'menu'; roomCleared(); } }
  }
}
