/* 共通処理・保存・音 */
'use strict';
const TAU = Math.PI * 2;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const pick = (arr, r = Math.random) => arr[Math.floor(r() * arr.length)];
const KAN = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const dayKey = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };

/* 旅の抽選用乱数。状態を run.rs に持つので中断・再開しても続きから引ける */
function runRnd() {
  const r = G.run; r.rs = (r.rs + 0x6D2B79F5) | 0;
  let t = Math.imul(r.rs ^ (r.rs >>> 15), 1 | r.rs);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/* ---------- 保存 ---------- */
const SAVE_KEY = 'sumikiri.save.v1', RUN_KEY = 'sumikiri.run.v1';
const freshSave = () => ({
  ink: 0, up: {}, weapons: ['katana'], arts: ['arashi'], weapon: 'katana', art: 'arashi',
  karma: 0, karmaMax: 0, tut: false, feats: [], seen: {}, bosses: {}, wins: {}, daily: {},
  st: { runs: 0, wins: 0, kills: 0, parry: 0, just: 0, time: 0, best: 0, deep: 0 },
  opt: { bgm: 55, sfx: 65, vib: true, nums: true, lefty: false, ease: 0 },
});
let S = freshSave();
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 保存できない環境でも遊べる */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* 同上 */ } },
};
function loadSave(raw) {
  const f = freshSave(), d = raw || store.get(SAVE_KEY);
  if (d && typeof d === 'object') {
    S = Object.assign(f, d);
    S.st = Object.assign(freshSave().st, d.st); S.opt = Object.assign(freshSave().opt, d.opt);
    if (!WEAPONS[S.weapon]) S.weapon = 'katana';
    if (!ARTS[S.art]) S.art = 'arashi';
  } else S = f;
}
const save = () => store.set(SAVE_KEY, S);
const up = k => S.up[k] || 0;
const vib = ms => { if (S.opt.vib && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { /* 非対応 */ } } };

/* ---------- 音：中低音域のみ。高音と急な大音量は使わない ---------- */
const Snd = {
  ac: null, mood: 'calm', next: 0, beat: 0, last: {},
  init() {
    if (this.ac) { if (this.ac.state !== 'running') this.ac.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const a = this.ac = new AC();
    const out = a.createDynamicsCompressor(); out.threshold.value = -18; out.connect(a.destination);
    const lp = f => { const n = a.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = f; n.Q.value = .3; return n; };
    this.bgm = a.createGain(); this.sfx = a.createGain();
    const l1 = lp(1300), l2 = lp(1700);
    this.bgm.connect(l1); l1.connect(out); this.sfx.connect(l2); l2.connect(out);
    /* 控えめな残響 */
    const dl = a.createDelay(1), fb = a.createGain(), wet = a.createGain();
    dl.delayTime.value = .33; fb.gain.value = .32; wet.gain.value = .28;
    l1.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(out);
    const len = a.sampleRate, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf; this.vol(); this.next = a.currentTime + .1;
    setInterval(() => this.tick(), 60);
  },
  vol() { if (!this.ac) return; this.bgm.gain.value = S.opt.bgm / 100 * .5; this.sfx.gain.value = S.opt.sfx / 100 * .7; },
  pause(p) { if (this.ac) (p ? this.ac.suspend() : this.ac.resume()).catch(() => {}); },
  tone(bus, f, t, dur, g, type = 'sine', f2) {
    const a = this.ac, o = a.createOscillator(), n = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    n.gain.setValueAtTime(0, t); n.gain.linearRampToValueAtTime(g, t + .008); n.gain.exponentialRampToValueAtTime(.0008, t + dur);
    o.connect(n); n.connect(bus); o.start(t); o.stop(t + dur + .03);
  },
  air(bus, f, t, dur, g, f2, q = .8) {
    const a = this.ac, s = a.createBufferSource(), b = a.createBiquadFilter(), n = a.createGain();
    s.buffer = this.noise; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + dur);
    n.gain.setValueAtTime(0, t); n.gain.linearRampToValueAtTime(g, t + dur * .2); n.gain.exponentialRampToValueAtTime(.0008, t + dur);
    s.connect(b); b.connect(n); n.connect(bus); s.start(t, Math.random() * .5); s.stop(t + dur + .03);
  },
  /* 陰音階（ソ・ラ・シ♭・レ・ミ♭） G3〜D5 */
  sc: [196, 220, 233.1, 293.7, 311.1, 392, 440, 466.2, 587.3],
  tick() {
    const a = this.ac; if (!a || a.state !== 'running' || document.hidden) return;
    if (this.next < a.currentTime - .5) this.next = a.currentTime + .05;
    while (this.next < a.currentTime + .2) {
      const t = this.next, b = this.beat++, m = this.mood, fight = m !== 'calm', B = this.bgm;
      const step = m === 'boss' ? .27 : fight ? .32 : .46, bar = b % 16;
      if (b % 64 === 0) this.idx = 4;
      if (Math.random() < (fight ? (bar % 2 ? .22 : .5) : (bar % 4 ? .13 : .6))) {
        this.idx = clamp((this.idx || 4) + pick([-2, -1, -1, 1, 1, 2]), 0, 8);
        this.tone(B, this.sc[this.idx], t, 1.3, .15, 'triangle');
        this.tone(B, this.sc[this.idx] * 2.003, t, .3, .02);
      }
      if (bar === 0) { this.tone(B, b % 32 ? 73.4 : 98, t, step * 15, .15); this.tone(B, b % 32 ? 146.8 : 146.8, t, step * 13, .05); }
      if (fight && [0, 6, 8, 11].includes(bar)) this.tone(B, 105, t, .3, bar ? .26 : .4, 'sine', 48);
      if (m === 'boss' && [3, 14, 15].includes(bar)) this.tone(B, 140, t, .18, .2, 'sine', 70);
      if (bar === 8 && Math.random() < .35) this.air(B, 420, t, step * 6, .05, 520, 7);
      this.next += step;
    }
  },
  play(k) {
    const a = this.ac; if (!a || a.state !== 'running' || !S.opt.sfx) return;
    const t = a.currentTime, B = this.sfx;
    if (t - (this.last[k] || 0) < .045) return; this.last[k] = t;
    switch (k) {
      case 'slash': this.air(B, 900, t, .14, .28, 380); break;
      case 'heavy': this.air(B, 650, t, .26, .42, 220); break;
      case 'hit': this.tone(B, 190, t, .11, .32, 'triangle', 80); this.air(B, 700, t, .06, .22); break;
      case 'crit': this.tone(B, 240, t, .2, .42, 'triangle', 62); this.air(B, 520, t, .15, .35, 240); break;
      case 'parry': this.tone(B, 622, t, .5, .22); this.tone(B, 933, t, .34, .1); this.tone(B, 165, t, .14, .35, 'triangle', 90); break;
      case 'dash': this.air(B, 340, t, .2, .28, 620); break;
      case 'just': this.tone(B, 294, t, .7, .22); this.tone(B, 440, t + .05, .7, .13); break;
      case 'hurt': this.tone(B, 130, t, .3, .55, 'triangle', 48); this.air(B, 280, t, .2, .3); break;
      case 'kill': this.air(B, 420, t, .28, .32, 130); break;
      case 'break': this.tone(B, 392, t, .4, .22, 'triangle', 196); this.tone(B, 98, t, .4, .45, 'sine', 45); break;
      case 'shot': this.air(B, 520, t, .12, .14, 330); break;
      case 'slam': this.tone(B, 92, t, .42, .6, 'sine', 36); this.air(B, 230, t, .25, .3); break;
      case 'bolt': this.air(B, 780, t, .18, .28, 180); this.tone(B, 120, t, .22, .26, 'triangle', 50); break;
      case 'ready': this.tone(B, 440, t, .5, .14); break;
      case 'warn': this.tone(B, 233, t, .28, .2, 'triangle'); break;
      case 'ui': this.tone(B, 330, t, .13, .16, 'triangle'); break;
      case 'get': [294, 392, 440, 587].forEach((f, i) => this.tone(B, f, t + i * .09, .7, .15, 'triangle')); break;
      case 'clear': [196, 294, 392].forEach((f, i) => this.tone(B, f, t + i * .13, 1.2, .18, 'triangle')); break;
      case 'fall': [294, 233, 196, 147].forEach((f, i) => this.tone(B, f, t + i * .24, 1.4, .18, 'triangle')); break;
    }
  },
};
