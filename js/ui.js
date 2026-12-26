/* 画面（題字・出立・技選び・記録など） */
'use strict';
const $ui = document.getElementById('ui');
const el = (tag, cls, html, on) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; if (on) e.addEventListener('click', ev => { Snd.init(); Snd.play('ui'); on(ev); }); if (tag === 'button') e.type = 'button'; return e; };
const seal = s => `<i class="seal" style="background:${SCHOOLS[s].c}">${SCHOOLS[s].n}</i>`;
const pips = (n, m) => `<span class="pips">${'●'.repeat(n)}${'○'.repeat(Math.max(0, m - n))}</span>`;
const DOOR = { boon: ['書', '技の書'], elite: ['強', '強敵'], money: ['銭', '銭袋'], max: ['骨', '骨太の線'], event: ['縁', '縁'], spring: ['泉', '湧き水'], shop: ['商', '行商'], boss: ['主', '主']};
const UI = {
  close() { $ui.className = ''; $ui.innerHTML = ''; document.getElementById('pause').hidden = false; },
  open(cls, ...kids) { $ui.innerHTML = ''; $ui.className = 'on ' + cls; $ui.append(...kids); $ui.scrollTop = 0; this.pump(); document.getElementById('pause').hidden = true; In.reset && In.reset(); },
  tq: [], tbusy: false,
  /* 一度にひとつ。功名の知らせは戦いの邪魔をしないよう、部屋を出てから出す */
  toast(t, now = true) { if (now) this.tq.unshift(t); else this.tq.push(t); this.pump(); },
  pump() { if (this.tbusy || !this.tq.length || (G.mode === 'play' && !G.paused)) return; this.tbusy = true; const e = el('div', 'toast', this.tq.shift()); document.getElementById('toasts').append(e); setTimeout(() => e.classList.add('off'), 1700); setTimeout(() => { e.remove(); this.tbusy = false; this.pump(); }, 2200); },
  sheet(title, body, back, cls = '') { const s = el('section', 'sheet ' + cls), h = el('header', '', `<h2>${title}</h2>`); if (back) h.prepend(el('button', 'back', '戻る', back)); s.append(h, body); this.open('dim', s); return s; },

  title() {
    G.mode = 'title'; G.run = null; G.p = null; setChapterArt(0); Snd.mood = 'calm'; const r = store.get(RUN_KEY), n = el('nav', 'menu');
    if (r) n.append(el('button', 'main', `つづきから<small>${r.mode === 'endless' ? `無間　${r.depth + 1}` : `${CHAPTERS[r.ch].n}　${KAN[r.room + 1]}`}　・　${WEAPONS[r.weapon].n}</small>`, () => resumeRun(r)));
    n.append(el('button', r ? '' : 'main', '旅に出る', () => S.tut ? this.loadout() : Tut.start()), el('button', '', '筆の記憶', () => this.upgrades()), el('button', '', '巻物', () => this.scrolls()), el('button', '', '稽古', () => Tut.start()), el('button', '', '設定', () => this.settings(() => this.title())));
    this.open('title', el('h1', '', '<b>墨</b><b>斬</b><span>すみきり</span>'), n, el('p', 'inkhave', `墨　${S.ink}`));
  },
  loadout(mode = 'story') {
    const b = el('div', 'load'), endOK = S.st.wins > 0, go = m => this.loadout(m), tabs = el('div', 'tabs'); if (mode === 'endless' && !endOK) mode = 'story';
    for (const [k, t] of [['story', '四幅の旅'], ['daily', '日替わり'], ['endless', '無間']]) { const q = el('button', mode === k ? 'sel' : '', t, () => go(k)); if (k === 'endless' && !endOK) { q.disabled = true; q.innerHTML += '<small>旅を終えると開く</small>'; } tabs.append(q); } b.append(tabs);
    const day = dayKey(), wk = Object.keys(WEAPONS)[day % 5], ak = Object.keys(ARTS)[(day >> 1) % 4];
    if (mode === 'daily') b.append(el('p', 'lead', `今日の一幅。武器は<b>${WEAPONS[wk].n}</b>、術は<b>${ARTS[ak].n}</b>。道中の並びは一日じゅう同じです。${S.daily[day] ? `<br>今日の最高　<b>${S.daily[day]}</b>点` : ''}`));
    else {
      if (mode === 'endless') b.append(el('p', 'lead', `終わりのない連戦。敵は進むほど強くなります。最深　<b>${S.st.deep}</b>`));
      const shelf = (title, D, own, cur, set) => { b.append(el('h3', '', title)); const g = el('div', 'grid'); for (const k in D) { const have = S[own].includes(k), d = D[k], q = el('button', 'item' + (S[cur] === k ? ' sel' : '') + (have ? '' : ' lock'), `<b>${d.n}</b><span>${d.d}</span>${have ? (own === 'weapons' && S.wins[k] !== undefined ? `<em>踏破　業${KAN[S.wins[k]]}</em>` : '') : `<em>墨 ${d.cost} で手に入れる</em>`}`, () => { if (have) S[cur] = k; else if (S.ink >= d.cost) { S.ink -= d.cost; S[own].push(k); S[cur] = k; Snd.play('get'); if (S.weapons.length === Object.keys(WEAPONS).length) feat('arms'); } else return this.toast('墨が足りません'); save(); keepScroll(() => go(mode)); }); g.append(q); } b.append(g); };
      shelf('武器', WEAPONS, 'weapons', 'weapon'); shelf('術', ARTS, 'arts', 'art');
      if (S.karmaMax > 0) { S.karma = clamp(S.karma, 0, S.karmaMax); const k = el('div', 'karma'), set = d => { S.karma = clamp(S.karma + d, 0, S.karmaMax); save(); keepScroll(() => go(mode)); }; const m = el('button', '', '−', () => set(-1)), p = el('button', '', '＋', () => set(1)); m.disabled = S.karma <= 0; p.disabled = S.karma >= S.karmaMax; m.setAttribute('aria-label', '業を下げる'); p.setAttribute('aria-label', '業を上げる'); k.append(m, el('div', '', `<b>業　${KAN[S.karma]}</b><span>${KARMA[S.karma]}</span><span>持ち帰る墨 +${S.karma * 12}%</span>`), p); b.append(el('h3', '', '業（難しさ）'), k); }
    }
    const start = () => { if (mode === 'daily') newRun('daily', { karma: 1, weapon: wk, art: ak, seed: day * 7919, day }); else newRun(mode, { karma: S.karma }); };
    let armed = false; const has = store.get(RUN_KEY), g = el('button', 'main go', '出立', () => { if (has && !armed) { armed = true; g.innerHTML = '途中の旅を捨てて出立'; return; } start(); }); this.sheet('支度', b, () => this.title()).append(g); $ui.querySelector('header').append(el('em', 'inkc', `墨 ${S.ink}`));
  },
  upgrades() {
    const b = el('div', 'grid up'); for (const k in UPGRADES) { const u = UPGRADES[k], l = up(k), mx = l >= u.max, c = upCost(k, l), q = el('button', 'item' + (mx ? ' sel' : ''), `<b>${u.n}</b>${pips(l, u.max)}<span>${u.d}</span><em>${mx ? '極めた' : `墨 ${c}`}</em>`, () => { if (S.ink < c) return this.toast('墨が足りません'); S.ink -= c; S.up[k] = l + 1; save(); Snd.play('get'); keepScroll(() => this.upgrades()); }); q.disabled = mx; b.append(q); }
    this.sheet('筆の記憶', b, () => this.title()); $ui.querySelector('header').append(el('em', 'inkc', `墨 ${S.ink}`)); $ui.querySelector('header').after(el('p', 'lead', '倒れるたび、墨は紙に還る。還った墨で、線は少しずつ確かになる。'));
  },
  scrolls(tab = 'story') {
    const b = el('div'), tabs = el('div', 'tabs'); for (const [k, t] of [['story', '物語'], ['foes', '妖'], ['feats', '功名'], ['rec', '記録']]) tabs.append(el('button', tab === k ? 'sel' : '', t, () => this.scrolls(k))); b.append(tabs);
    if (tab === 'story') STORY.forEach((s, i) => { const o = i === 0 || S.seen['s' + (i + 1)]; b.append(el('article', 'tale' + (o ? '' : ' lock'), o ? `<h3>${s.t}</h3><p>${s.s}</p>` : `<h3>${s.t.split('　')[0]}　———</h3><p>${s.c}と読める</p>`)); });
    if (tab === 'foes') { const g = el('div', 'grid'); const add = (k, d, n) => { const o = el('div', 'foe' + (n ? '' : ' lock')); const c = document.createElement('canvas'); c.width = 240; c.height = 210; const x = c.getContext('2d'); x.scale(1.55, 1.55); drawSprite(x, k, 77, 122, { s: BOSSES[k] || k === 'oni' ? 1 : 1.4 }); if (!n) { x.globalCompositeOperation = 'source-in'; x.fillStyle = 'rgba(90,80,70,.35)'; x.fillRect(0, 0, 240, 210); } o.append(c, el('div', '', n ? `<b>${d.n}</b><span>${d.d}</span><em>${n}体</em>` : '<b>？</b><span>まだ出会っていない</span>')); g.append(o); }; for (const k in FOES) add(k, FOES[k], S.seen[k]); for (const k in BOSSES) add(k, BOSSES[k], S.bosses[k]); b.append(g); }
    if (tab === 'feats') { b.append(el('p', 'lead', `${S.feats.length}／${Object.keys(FEATS).length}`)); const g = el('div', 'grid'); for (const k in FEATS) { const f = FEATS[k], o = S.feats.includes(k); g.append(el('div', 'item flat' + (o ? ' sel' : ' lock'), `<b>${f.n}</b><span>${f.d}</span><em>${o ? '達成' : `墨 ${f.r}`}</em>`)); } b.append(g); }
    if (tab === 'rec') { const s = S.st, d = Object.entries(S.daily).sort((a, b) => b[0] - a[0]).slice(0, 7); b.append(el('dl', 'rec', [['旅に出た', s.runs + '度'], ['旅を終えた', s.wins + '度'], ['最速', s.best ? mmss(s.best) : '—'], ['無間の最深', s.deep || '—'], ['斬った妖', s.kills + '体'], ['弾き', s.parry + '度'], ['見切り', s.just + '度'], ['旅の空', Math.floor(s.time / 60) + '分']].map(q => `<div><dt>${q[0]}</dt><dd>${q[1]}</dd></div>`).join(''))); if (d.length) b.append(el('h3', '', '日替わりの最高点'), el('dl', 'rec', d.map(q => `<div><dt>${q[0].slice(4, 6)}月${q[0].slice(6)}日</dt><dd>${+q[1]}点</dd></div>`).join(''))); }
    this.sheet('巻物', b, () => this.title());
  },
  settings(back) {
    const b = el('div', 'set'), o = S.opt, range = (t, k) => { const l = el('label', '', `<span>${t}</span>`), i = el('input'); i.type = 'range'; i.min = 0; i.max = 100; i.value = o[k]; i.oninput = () => { o[k] = +i.value; Snd.init(); Snd.vol(); save(); }; i.onchange = () => Snd.play('parry'); l.append(i); b.append(l); }, chk = (t, k, d, fn) => { const l = el('label', '', `<span>${t}${d ? `<small>${d}</small>` : ''}</span>`), i = el('input'); i.type = 'checkbox'; i.checked = !!o[k]; i.onchange = () => { o[k] = i.checked; save(); if (fn) fn(); }; l.append(i); b.append(l); };
    range('音楽', 'bgm'); range('効果音', 'sfx'); chk('やさしい太刀筋', 'ease', '受ける傷が減り、弾きの猶予が伸びます'); chk('左利きの配置', 'lefty', '', () => View.rebuild(true)); chk('傷の数字を出す', 'nums'); chk('振動', 'vib', '対応する端末のみ');
    const d = el('details', '', '<summary>記録の引き継ぎ</summary><p>下の文字列を控えておくと、別の端末へ移せます。</p>'), ta = el('textarea'); ta.value = JSON.stringify(S); ta.setAttribute('aria-label', '記録の文字列'); d.append(ta, el('button', '', '貼り付けた記録を読み込む', () => { let q; try { q = JSON.parse(ta.value); } catch (e) { q = null; } if (!q || typeof q !== 'object' || !q.st || !Array.isArray(q.weapons)) return this.toast('読み込めない文字列です'); q.ink = Math.max(0, Math.floor(+q.ink) || 0); loadSave(q); save(); Snd.vol(); this.toast('記録を読み込みました'); })); let sure = false; const w = el('button', 'warn', 'すべての記録を消す', () => { if (!sure) { sure = true; w.textContent = 'もう一度押すと消えます'; return; } store.del(SAVE_KEY); store.del(RUN_KEY); loadSave(); this.toast('記録を消しました'); this.title(); }); d.append(w); if (G.mode === 'title') b.append(d); this.sheet('設定', b, back);
  },
  pause() {
    if (G.mode !== 'play' || G.paused || G.dying) return; G.paused = true; const b = el('div', 'pausebody'), r = G.run;
    b.append(el('button', 'main', '戦いに戻る', () => { G.paused = false; this.close(); In.reset(); })); if (G.tut) b.append(el('button', '', '稽古を終える', () => Tut.end())); else { b.append(el('button', '', '設定', () => this.settings(() => { G.paused = false; this.pause(); }))); b.append(el('button', '', '中断して題字へ', () => this.title()), el('p', 'lead', '中断すると、次はこの部屋の最初から始まります。')); this.boonList(b); } this.sheet('小休止', b, null, 'small');
  },
  boonList(b) { const r = G.run, ks = Object.keys(r.boons); if (!ks.length) return; b.append(el('h3', '', '身につけた技')); const l = el('ul', 'boons'); for (const s in SCHOOLS) { const m = ks.filter(k => BOONS[k].s === s); if (!m.length) continue; l.append(el('li', '', `${seal(s)}<div>${m.map(k => `<b>${BOONS[k].n}</b>${pips(r.boons[k], BOONS[k].max || 3)} <span>${BOONS[k].d(BOONS[k].v(r.boons[k]))}</span>`).join('<br>')}<em class="${m.length >= 3 ? 'on' : ''}">極意 ${Math.min(3, m.length)}／3　${SCHOOLS[s].set}</em></div>`)); } b.append(l); },
  status() { const r = G.run; return `<p class="stat"><span>体力 <b>${r.hp}／${r.maxhp}</b></span><span>銭 <b>${r.money}</b></span></p>`; },

  rollBoons(kind, school, n = 3) {
    const r = G.run, open = k => (r.boons[k] || 0) < (BOONS[k].max || 3), all = Object.keys(BOONS).filter(open), pool = school ? all.filter(k => BOONS[k].s === school) : all, out = [];
    while (out.length < n) { let c = pool.filter(k => !out.some(o => o.k === k)); if (!c.length) c = all.filter(k => !out.some(o => o.k === k)); if (!c.length) break; if (!school && runRnd() < .5) { const m = c.filter(k => schoolCount(BOONS[k].s)); if (m.length) c = m; } const k = pick(c, runRnd), left = (BOONS[k].max || 3) - (r.boons[k] || 0); out.push({ k, lv: left > 1 && (kind === 'rare' || runRnd() < .08 + up('rare') * .05) ? 2 : 1 }); } return out;
  },
  boonCard(o, on, foot = '') { const d = BOONS[o.k], r = G.run, l = r.boons[o.k] || 0, m = d.max || 3, n = schoolCount(d.s) + (l ? 0 : 1); return el('button', 'card' + (o.lv > 1 ? ' rare' : ''), `${seal(d.s)}<b>${d.n}</b>${o.lv > 1 ? '<i class="hi">秘伝</i>' : ''}${pips(Math.min(m, l + o.lv), m)}<span>${d.d(d.v(l + o.lv))}</span>${l ? `<small>今　${d.d(d.v(l))}</small>` : ''}<em class="${n >= 3 ? 'on' : ''}">極意 ${Math.min(3, n)}／3　${SCHOOLS[d.s].set}</em>${foot}`, on); },
  reward(kind, school, done) {
    const r = G.run, L = this.rollBoons(kind, school); if (!L.length) { r.money += 60; return this.note('極まる', 'もう学ぶものはない。銭 +60', done); }
    const b = el('div', 'cards'); for (const o of L) b.append(this.boonCard(o, () => { addBoon(r, o.k, o.lv); Snd.play('get'); done(); })); const s = this.sheet(kind === 'rare' ? '秘伝を選ぶ' : school ? `${SCHOOLS[school].n}の書` : '技を選ぶ', b, null, 'wide'); s.querySelector('header').insertAdjacentHTML('beforeend', this.status()); if (r.reroll > 0) s.append(el('button', 'sub', `描き直す（残り${r.reroll}）`, () => { r.reroll--; this.reward(kind, school, done); }));
  },
  note(t, m, done) { const b = el('div', 'notebox', `<p>${m}</p>`); b.append(el('button', 'main', '進む', done)); this.sheet(t, b, null, 'small'); },
  doors(D) {
    const r = G.run, b = el('div', 'cards doors'); for (const d of D) { const q = DOOR[d.k], t = d.k === 'boon' ? `${SCHOOLS[d.s].n}の書` : d.k === 'elite' ? '強敵' : d.k === 'boss' ? BOSSES[BOSS_ORDER[r.ch % 5]].n : q[1], s = { boon: '戦いに勝つと、この流派の技をひとつ学ぶ', elite: d.s && `手強い相手。勝てば${SCHOOLS[d.s].n}の秘伝と銭`, money: '戦いに勝つと、まとまった銭', max: '戦いに勝つと、体力の上限が伸びる', event: '戦いはない。何かが待っている', spring: '体力を四割取り戻す', shop: '銭で技や薬を買う', boss: 'この幅の主が待つ' }[d.k]; const c = el('button', 'card door ' + d.k, `<i class="mark"${d.s ? ` style="color:${SCHOOLS[d.s].c}"` : ''}>${d.k === 'boon' ? SCHOOLS[d.s].n : q[0]}</i><b>${t}</b><span>${s}</span>`, () => chooseDoor(d)); b.append(c); }
    const s = this.sheet(D.length > 1 ? '道を選ぶ' : '最後の間', b, null, 'wide'); s.querySelector('header').insertAdjacentHTML('beforeend', this.status()); const x = el('details', 'mine', '<summary>身につけた技を見る</summary>'); this.boonList(x); if (x.children.length > 1) s.append(x); s.append(el('button', 'sub', '中断して題字へ', () => this.title()));
  },
  shop(done, stock) {
    const r = G.run; stock = stock || { b: this.rollBoons('any', null, 3).map(o => ({ ...o, c: o.lv > 1 ? 130 : 75 })), heal: 45, max: 60 }; const b = el('div', 'cards'), buy = (c, fn) => () => { if (r.money < c) return this.toast('銭が足りません'); r.money -= c; fn(); Snd.play('get'); this.shop(done, stock); };
    for (const o of stock.b) { const c = this.boonCard(o, buy(o.c, () => { addBoon(r, o.k, o.lv); stock.b = stock.b.filter(q => q !== o); }), `<strong>銭 ${o.c}</strong>`); c.classList.toggle('poor', r.money < o.c); b.append(c); }
    if (stock.heal) b.append(el('button', 'card' + (r.money < stock.heal ? ' poor' : ''), `<b>練り薬</b><span>体力を三割取り戻す</span><strong>銭 ${stock.heal}</strong>`, buy(stock.heal, () => { healRun(r, r.maxhp * .3); stock.heal = 0; }))); if (stock.max) b.append(el('button', 'card' + (r.money < stock.max ? ' poor' : ''), `<b>膠（にかわ）</b><span>体力の上限 +15</span><strong>銭 ${stock.max}</strong>`, buy(stock.max, () => { r.maxhp += 15; r.hp += 15; stock.max = 0; })));
    const s = this.sheet('行商', b, null, 'wide'); s.querySelector('header').insertAdjacentHTML('beforeend', this.status()); s.append(el('button', 'main go', '立ち去る', done));
  },
  event(ev, done) { const r = G.run, b = el('div', 'notebox', `<p>${ev.s}</p>`); for (const o of ev.o) { const q = el('button', 'opt', `<b>${o.l}</b><span>${o.e}</span>`, () => { const z = o.f(r) || {}; if (z.boon) return this.reward(z.boon, null, done); if (z.note) return this.note(ev.t, z.note, done); done(); }); if (o.c && !o.c(r)) q.disabled = true; b.append(q); } const s = this.sheet(ev.t, b, null, 'small'); s.querySelector('header').insertAdjacentHTML('beforeend', this.status()); },
  result(win, gain, unlock) {
    const r = G.run, b = el('div', 'result'), pic = View.painting(win); pic.setAttribute('aria-label', '今回の一幅'); const i = el('div', 'resinfo', `<p class="lead">${win ? '絵のなかの剣客は、笠を上げて余白へ歩いていった。' : pick(['墨は紙に還る。また描かれるまで。', '線が途切れた。筆は、まだ乾いていない。', '滲んで、消えた。次はもう少し濃く。'])}</p>${r.score ? `<p class="score">${r.score}点</p>` : ''}<dl class="rec">${[['越えた部屋', r.depth], ['斬った妖', r.kills], ['弾き', r.parry], ['見切り', r.just], ['最大の連', r.chain], ['時', mmss(r.time)]].map(q => `<div><dt>${q[0]}</dt><dd>${q[1]}</dd></div>`).join('')}</dl><p class="gain">墨　+${gain}</p>${unlock ? `<p class="gain">${unlock}</p>` : ''}`);
    i.append(el('button', 'main', '題字へ', () => this.title()), el('button', '', 'もう一度', () => this.loadout(r.mode)), el('button', '', 'この一幅を残す', () => pic.toBlob(async z => { const f = new File([z], 'sumikiri.png', { type: 'image/png' }); try { if (navigator.canShare && navigator.canShare({ files: [f] })) return await navigator.share({ files: [f] }); } catch (e) { return; } const a = document.createElement('a'); a.href = URL.createObjectURL(z); a.download = 'sumikiri.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }))); b.append(pic, i); this.boonList(i); this.sheet(win ? '一幅、成る' : '筆、折れる', b, null, 'wide');
  },
};
function keepScroll(fn) { const s = $ui.querySelector('.sheet'), y = s ? s.scrollTop : 0; fn(); const n = $ui.querySelector('.sheet'); if (n) n.scrollTop = y; }

/* ---------- 稽古 ---------- */
const TUT = [
  { t: '左側をなぞると動く', k: 'WASD', c: t => t.move > 1 },
  { t: '「斬」を押すと斬る。続けて押すと連撃になる', k: 'J', c: t => t.slash >= 3 },
  { t: '「避」で駆け抜ける。右側を素早くはじいても同じ', k: 'K', c: t => t.dash >= 2 },
  { t: '「斬」を押し続け、輪が赤くなったら離す', k: 'J 長押し', c: t => t.iai >= 1 },
  { t: '青い点線の攻撃は、当たる寸前に「斬」で弾ける', foe: 'gaki', c: t => t.parry >= 2 },
  { t: '赤い「危」は弾けない。「避」でかわす', foe: 'oni', c: t => t.just >= 1 || t.done >= 1 },
  { t: '気が満ちた。「術」を使う', k: 'L', ki: true, c: t => t.art >= 1 },
];
const Tut = {
  start() { G.run = { mode: 'tut', karma: 0, weapon: S.weapon, art: S.art, rs: 1, ch: 0, room: 0, depth: 0, maxhp: 100, hp: 100, ki: 0, money: 0, boons: {}, life: 0, kills: 0, parry: 0, just: 0, dealt: 0, taken: 0, chain: 0, time: 0 }; G.p = null; resetField(); UI.close(); View.clearDecals(); makePlayer(); G.p.ki = 0; G.banner = null; G.paused = false; G.mode = 'play'; Snd.mood = 'calm'; G.tut = { i: -1, wait: 0 }; In.reset(); this.next(); },
  next() { const t = G.tut; t.i++; Object.assign(t, { move: 0, slash: 0, dash: 0, iai: 0, parry: 0, just: 0, art: 0, done: 0, wait: 0 }); const s = TUT[t.i]; if (!s) { G.stop = 0; return this.finish(); } if (s.ki) G.p.ki = 100; G.foes = G.foes.filter(e => false); G.haz = []; document.getElementById('tut').hidden = false; document.getElementById('tut').innerHTML = `<small>${KAN[t.i + 1]}／${KAN[TUT.length]}</small>${s.t}${s.k && In.touch === false ? `　［${s.k}］` : ''}`; },
  update(dt) { const t = G.tut, s = TUT[t.i]; if (!s) return; G.run.hp = Math.max(G.run.hp, 40); if (s.foe && !G.foes.length && !G.spawns.length && !t.wait) queueSpawn(s.foe, undefined, W / 2, H * .35, .5); for (const e of G.foes) { e.hp = e.max; e.stun = Math.min(e.stun, .8); } if (s.foe === 'oni') { const h = G.haz.find(q => q.own && q.own.type === 'oni' && q.fired && !q.cnt); if (h) { h.cnt = 1; const n = G.roomHits; t.n = (t.n || 0) + 1; if (t.n > 1 && n === t.h) t.done++; t.h = n; } } if (!t.wait && s.c(t)) { t.wait = .9; Snd.play('ready'); } if (t.wait && (t.wait -= dt) <= 0) this.next(); },
  finish() { document.getElementById('tut').hidden = true; G.tut = null; S.tut = true; save(); G.mode = 'menu'; UI.note('稽古、終わり', '弾けば相手の体勢が崩れ、見切れば時が緩む。<br>あとは、旅のなかで。', () => UI.loadout()); },
  end() { document.getElementById('tut').hidden = true; G.tut = null; S.tut = true; save(); UI.loadout(); },
};
