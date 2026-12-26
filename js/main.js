/* 入力と主ループ */
'use strict';
const ptr = new Map(), keys = {};
In.reset = () => { ptr.clear(); for (const k in keys) keys[k] = false; Object.assign(In, { mx: 0, my: 0, atk: false, atkBuf: 0, dashBuf: 0, dashDir: null, art: false, stick: null, press: null }); };
In.touch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
const pressAtk = () => { In.atk = true; In.atkBuf = .2; };
cv.addEventListener('pointerdown', e => {
  Snd.init(); if (G.mode !== 'play' || G.paused) return; e.preventDefault(); if (e.pointerType === 'touch') In.touch = true; try { cv.setPointerCapture(e.pointerId); } catch (q) { /* 合成イベント */ }
  const x = e.clientX, y = e.clientY, V = View; let role = null;
  for (const id of ['dash', 'art', 'atk']) { const b = V.btn[id]; if (Math.hypot(x - b.x, y - b.y) < b.r + 11) { role = id; break; } }
  if (!role) role = (S.opt.lefty ? x > V.cw * .5 : x < V.cw * .5) ? 'stick' : 'free';
  if (role === 'stick' && In.stick) return;
  ptr.set(e.pointerId, { role, x, y, t: performance.now(), f: false });
  if (role === 'stick') In.stick = { x, y }; else { In.press = role === 'free' ? 'atk' : role; if (role === 'dash') { In.dashBuf = .18; In.dashDir = null; } else if (role === 'art') In.art = true; else pressAtk(); }
});
cv.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p) return; const x = e.clientX, y = e.clientY;
  if (p.role === 'stick') { const s = In.stick, R = 50 * View.big; let dx = x - s.x, dy = y - s.y; const d = Math.hypot(dx, dy); if (d > R * 1.35) { s.x += dx * (1 - R * 1.35 / d); s.y += dy * (1 - R * 1.35 / d); } const m = d < R * .16 ? 0 : Math.min(1, d / (R * .8)); In.mx = d ? dx / d * m : 0; In.my = d ? dy / d * m : 0; }
  else if ((p.role === 'free' || p.role === 'atk') && !p.f && performance.now() - p.t < 230 && Math.hypot(x - p.x, y - p.y) > 32) { p.f = true; In.dashDir = Math.atan2(y - p.y, x - p.x); In.dashBuf = .18; In.atk = false; In.atkBuf = 0; }
});
const upPtr = e => { const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId); if (p.role === 'stick') { In.stick = null; In.mx = In.my = 0; } else { if (p.role !== 'dash' && p.role !== 'art') In.atk = false; In.press = null; } };
cv.addEventListener('pointerup', upPtr); cv.addEventListener('pointercancel', upPtr);
const kmove = () => { const x = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), y = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0), m = Math.hypot(x, y) || 1; In.mx = x / m; In.my = y / m; };
addEventListener('keydown', e => {
  const k = e.key.toLowerCase(); if (k === 'escape' || k === 'p') { if (G.mode === 'play') { if (G.paused) { G.paused = false; UI.close(); In.reset(); } else UI.pause(); } return; } if (G.mode !== 'play' || G.paused || e.repeat) return; Snd.init(); keys[k] = true;
  if (k === 'j' || k === ' ') { pressAtk(); e.preventDefault(); } else if (k === 'k' || k === 'shift') { In.dashBuf = .18; In.dashDir = null; } else if (k === 'l') In.art = true; kmove();
});
addEventListener('keyup', e => { const k = e.key.toLowerCase(); if (!keys[k]) return; keys[k] = false; if (k === 'j' || k === ' ') In.atk = false; kmove(); });
document.getElementById('pause').addEventListener('click', () => UI.pause());
for (const t of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(t, e => { if (!(e.target instanceof HTMLTextAreaElement)) e.preventDefault(); });
/* iOS はタップの終わりで音を許可する */
for (const t of ['touchend', 'click']) document.addEventListener(t, () => Snd.init(), { passive: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) { UI.pause(); Snd.pause(true); } else Snd.pause(false); });
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => View.rebuild(), 80); });

let last = 0, acc = 0, lock = null, slowN = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; Title.t += dt; acc += dt; let n = 0; while (acc >= 1 / 60 && n++ < 5) { acc -= 1 / 60; step(1 / 60); } if (n >= 5) acc = 0; render();
  const want = G.mode === 'play' && !G.paused; if (want && !lock && navigator.wakeLock) { lock = 1; navigator.wakeLock.request('screen').then(l => { lock = l; l.addEventListener('release', () => { lock = null; }); }).catch(() => { lock = 2; }); }
}
loadSave(); View.rebuild(true); UI.title(); requestAnimationFrame(frame);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
