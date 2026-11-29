// Menus, panels, pop-ups and the in-game HUD (all plain HTML).
import { S, save, arena, arenaIndex, heroDef, heroStats, owned, upgradeCost, canUpgrade, upgrade, startUnlock, slotReady, skipCost, skip, openSlot, unlocking,
  freeReady, openFree, starReady, openStar, claimQuest, questDef, roadClaimable, claimRoad, reset } from './state.js';
import { ARENAS, HEROES, RARITY, BOXES, ROAD, LEVELS, STARS_FOR_STAR_BOX, TIMING } from './data.js';
import { sfx, setSound } from './audio.js';

export const $ = s => document.querySelector(s);
// only touch the page when something changed (so taps aren't lost)
function setHTML(el, html) { if (el._h === html) return false; el._h = html; el.innerHTML = html; return true; }
let G = null; // game controller (set by init)
export let portraits = {};
export function initUI(game, pics) { G = game; portraits = pics; }

// ---------------- icons (drawn as SVG, no image files) ----------------
export const ICON = {
  trophy: '<svg viewBox="0 0 32 32"><path d="M9 4h14v6a7 7 0 01-14 0z" fill="#fde047" stroke="#0b1b3f" stroke-width="2.2"/><path d="M9 7H4a5 5 0 005 6M23 7h5a5 5 0 01-5 6" fill="none" stroke="#0b1b3f" stroke-width="2.2"/><path d="M13 17h6l1 5h-8z" fill="#f59e0b" stroke="#0b1b3f" stroke-width="2.2"/><rect x="9" y="22" width="14" height="5" rx="1.5" fill="#b45309" stroke="#0b1b3f" stroke-width="2.2"/><path d="M12 6v4" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/></svg>',
  coin: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="#fbbf24" stroke="#0b1b3f" stroke-width="2.4"/><circle cx="16" cy="16" r="8" fill="#fde047" stroke="#b45309" stroke-width="1.6"/><path d="M16 11v10M13 13.5h4.5a2 2 0 010 4H13" stroke="#b45309" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
  gem: '<svg viewBox="0 0 32 32"><path d="M8 5h16l6 8-14 15L2 13z" fill="#4ade80" stroke="#0b1b3f" stroke-width="2.4" stroke-linejoin="round"/><path d="M2 13h28M11 5l5 8 5-8M16 13v15" stroke="#15803d" stroke-width="1.6" fill="none"/><path d="M8 9l2-3" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
  star: '<svg viewBox="0 0 32 32"><path d="M16 3l3.9 8 8.8 1.2-6.4 6.1 1.6 8.7L16 22.8 8.1 27l1.6-8.7-6.4-6.1 8.8-1.2z" fill="#fde047" stroke="#0b1b3f" stroke-width="2.2" stroke-linejoin="round"/></svg>',
  cap: '<svg viewBox="0 0 32 32"><path d="M5 20a11 11 0 0122 0z" fill="#3b82f6" stroke="#0b1b3f" stroke-width="2.4"/><path d="M3 20h24c2 0 3 3 0 3H5c-3 0-3-3-2-3z" fill="#1d4ed8" stroke="#0b1b3f" stroke-width="2.2"/><circle cx="16" cy="9" r="2" fill="#fde047" stroke="#0b1b3f" stroke-width="1.5"/></svg>',
  ball: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="#fff" stroke="#0b1b3f" stroke-width="2.4"/><path d="M8 7c4 5 4 13 0 18M24 7c-4 5-4 13 0 18" stroke="#dc2626" stroke-width="2" fill="none" stroke-dasharray="2.5 2"/></svg>',
  road: '<svg viewBox="0 0 32 32"><path d="M9 4h14v6a7 7 0 01-14 0z" fill="#fde047" stroke="#0b1b3f" stroke-width="2.2"/><path d="M13 17h6l1 5h-8z" fill="#f59e0b" stroke="#0b1b3f" stroke-width="2.2"/><rect x="9" y="22" width="14" height="5" rx="1.5" fill="#b45309" stroke="#0b1b3f" stroke-width="2.2"/></svg>',
  scroll: '<svg viewBox="0 0 32 32"><rect x="6" y="5" width="20" height="23" rx="3" fill="#fef3c7" stroke="#0b1b3f" stroke-width="2.4"/><path d="M10 11h12M10 16h12M10 21h8" stroke="#b45309" stroke-width="2" stroke-linecap="round"/><circle cx="24" cy="24" r="5" fill="#4ade80" stroke="#0b1b3f" stroke-width="2"/><path d="M22 24l1.5 1.5L26 23" stroke="#fff" stroke-width="1.8" fill="none"/></svg>',
  lock: '<svg viewBox="0 0 32 32"><rect x="7" y="14" width="18" height="14" rx="3" fill="#94a3b8" stroke="#0b1b3f" stroke-width="2.4"/><path d="M11 14v-4a5 5 0 0110 0v4" fill="none" stroke="#0b1b3f" stroke-width="2.4"/></svg>',
  stadium: '<svg viewBox="0 0 32 32"><path d="M3 22c4-12 22-12 26 0z" fill="#22c55e" stroke="#0b1b3f" stroke-width="2.2"/><path d="M16 25l-6-6 6-6 6 6z" fill="#d39a5d" stroke="#0b1b3f" stroke-width="1.8"/><path d="M3 22h26v4H3z" fill="#2563eb" stroke="#0b1b3f" stroke-width="2.2"/></svg>',
};
export function boxSvg(type, cls = 'bx') {
  const c = BOXES[type].color;
  return `<svg class="${cls}" viewBox="0 0 60 50"><defs><linearGradient id="g${type}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
    <rect x="5" y="20" width="50" height="27" rx="4" fill="${c}" stroke="#0b1b3f" stroke-width="3"/>
    <path d="M3 21q0-14 27-14t27 14z" fill="${c}" stroke="#0b1b3f" stroke-width="3" stroke-linejoin="round"/>
    <rect x="5" y="20" width="50" height="27" rx="4" fill="url(#g${type})"/>
    <path d="M24 7h12v40H24z" fill="#0b1b3f" opacity=".25"/>
    <rect x="25" y="17" width="10" height="12" rx="2" fill="#fde047" stroke="#0b1b3f" stroke-width="2.5"/>
    <path d="M10 14q8-5 18-6" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".6"/></svg>`;
}
const COACH_FACE = `<svg class="face" viewBox="0 0 80 80"><circle cx="40" cy="44" r="30" fill="#fde047" stroke="#0b1b3f" stroke-width="3.5"/><path d="M14 40h52M16 52h48" stroke="#0b1b3f" stroke-width="5" opacity=".9"/><circle cx="30" cy="40" r="7" fill="#fff" stroke="#0b1b3f" stroke-width="2.5"/><circle cx="50" cy="40" r="7" fill="#fff" stroke="#0b1b3f" stroke-width="2.5"/><circle cx="31" cy="41" r="3.2" fill="#0b1b3f"/><circle cx="51" cy="41" r="3.2" fill="#0b1b3f"/><path d="M30 58q10 8 20 0" stroke="#0b1b3f" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M12 26a28 28 0 0156 0z" fill="#ef4444" stroke="#0b1b3f" stroke-width="3.5"/><path d="M40 26h30q4 0 2 4H40z" fill="#b91c1c" stroke="#0b1b3f" stroke-width="3"/><path d="M28 12q-6-10-12-8M52 12q6-10 12-8" stroke="#0b1b3f" stroke-width="3" fill="none"/><circle cx="16" cy="4" r="3" fill="#0b1b3f"/><circle cx="64" cy="4" r="3" fill="#0b1b3f"/></svg>`;
const POINTER = `<svg viewBox="0 0 54 54"><path d="M22 4c3 0 5 2 5 5v15l12 3c4 1 6 4 5 8l-3 12c-1 3-3 5-6 5H22c-2 0-4-1-5-3L8 33c-2-3 1-7 5-5l4 3V9c0-3 2-5 5-5z" fill="#fff" stroke="#0b1b3f" stroke-width="3.5" stroke-linejoin="round"/></svg>`;
const fmt = n => n >= 10000 ? (n / 1000).toFixed(1) + 'k' : String(n);
export function timeLeft(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  if (s >= 3600) return Math.floor(s / 3600) + 'h ' + Math.floor(s % 3600 / 60) + 'm';
  if (s >= 60) return Math.floor(s / 60) + 'm ' + (s % 60) + 's';
  return s + 's';
}

// ---------------- toast, callouts, confetti ----------------
let toastT = 0;
export function toast(msg, ms = 2200) { const t = $('#toast'); t.innerHTML = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }
export function callout(text, cls = '', color = '#fff', top = null) {
  const d = document.createElement('div'); d.className = 'co ' + cls; d.innerHTML = text; d.style.color = color;
  if (top !== null) d.style.top = top;
  $('#callouts').appendChild(d); setTimeout(() => d.remove(), cls.includes('huge') ? 2100 : 1400);
  return d;
}
export function floatAt(text, x, y, color = '#fde047') {
  const d = document.createElement('div'); d.className = 'co float'; d.innerHTML = text; d.style.color = color; d.style.left = x + 'px'; d.style.top = y + 'px';
  $('#callouts').appendChild(d); setTimeout(() => d.remove(), 1200);
}
export function confetti(n = 80) {
  const box = $('#confetti'); const cols = ['#f43f5e', '#facc15', '#38bdf8', '#4ade80', '#a855f7', '#fb923c', '#fff'];
  for (let i = 0; i < n; i++) {
    const c = document.createElement('i'); c.style.left = Math.random() * 100 + 'vw'; c.style.background = cols[i % cols.length];
    c.style.animationDuration = 1.8 + Math.random() * 1.8 + 's'; c.style.animationDelay = Math.random() * 0.6 + 's'; c.style.transform = `rotate(${Math.random() * 360}deg)`;
    box.appendChild(c); setTimeout(() => c.remove(), 4400);
  }
}

// ---------------- modal ----------------
export function modal(html, { close = true, onClose = null, cls = '' } = {}) {
  const bg = document.createElement('div'); bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal ${cls}">${close ? '<button class="x" aria-label="Close">✕</button>' : ''}${html}</div>`;
  $('#modal-root').appendChild(bg);
  const done = () => { bg.remove(); onClose && onClose(); };
  if (close) { bg.querySelector('.x').onclick = () => { sfx.click(); done(); }; bg.addEventListener('pointerdown', e => { if (e.target === bg) done(); }); }
  return { el: bg.querySelector('.modal'), close: done, bg };
}

// ---------------- lobby ----------------
export function renderLobby() {
  const d = S.data, A = arena(), ai = arenaIndex();
  setHTML($('#tr-chip'), ICON.trophy + fmt(d.trophies));
  setHTML($('#coin-chip'), ICON.coin + fmt(d.coins));
  setHTML($('#gem-chip'), ICON.gem + fmt(d.gems));
  // next road reward
  const next = ROAD.find(r => r.at > d.best) || ROAD[ROAD.length - 1];
  const prevAt = [...ROAD].reverse().find(r => r.at <= d.best)?.at || 0;
  const pct = Math.min(100, (d.best - prevAt) / Math.max(1, next.at - prevAt) * 100);
  setHTML($('#arena-card'), `<div class="an out">${A.name}</div><div class="al">Ballpark ${ai + 1} of ${ARENAS.length} · Next reward at ${next.at} trophies</div>
    <div class="bar"><i style="width:${pct}%"></i><span>${d.best} / ${next.at} ${roadLabel(next)}</span></div>`);
  const h = heroStats(d.hero);
  setHTML($('#hero-tag'), `<span class="lv">Lv ${h.lvl}</span>${h.name}<span style="opacity:.7;font-size:12px">· tap Heroes to change</span>`);
  $('#play-sub').textContent = A.name;
  // side: free box + star box
  const fr = freeReady();
  setHTML($('#side-left'), `<button class="side-box ${fr ? 'ready' : ''}" id="free-box">${boxSvg('free')}<b>${fr ? 'OPEN!' : timeLeft(d.freeAt - Date.now())}</b>Free Box</button>`);
  const sr = starReady();
  setHTML($('#side-right'), `<button class="side-box ${sr ? 'ready' : ''}" id="star-box">${boxSvg('star')}<b>${sr ? 'OPEN!' : d.starClaimed ? 'Tomorrow' : `${d.stars}/${STARS_FOR_STAR_BOX}`}</b>${sr || d.starClaimed ? 'Star Box' : 'Home runs'}</button>`);
  $('#free-box').onclick = () => { sfx.click(); if (freeReady()) openBoxFlow(openFree(), 'free'); else toast(`A Free Box is ready every 4 hours. Next one in <b>${timeLeft(d.freeAt - Date.now())}</b>.`); };
  $('#star-box').onclick = () => { sfx.click(); if (starReady()) openBoxFlow(openStar(), 'star'); else if (d.starClaimed) toast('You already opened today\'s Star Box. A new one comes tomorrow!'); else toast(`Hit <b>${STARS_FOR_STAR_BOX} home runs</b> to open the Star Box (once a day). You have ${d.stars}.`); };
  renderSlots();
  renderBadges();
}
function roadLabel(r) {
  if (r.type === 'arena') return '· New ballpark!';
  if (r.type === 'hero') return '· New hero!';
  if (r.type === 'box') return '· ' + BOXES[r.box].name;
  return '';
}
export function renderSlots() {
  const d = S.data;
  const changed = setHTML($('#slots'), d.slots.map((s, i) => {
    if (!s) return `<div class="slot">Win games<br>to get boxes</div>`;
    const b = BOXES[s.type];
    if (slotReady(i)) return `<button class="slot full ready" data-i="${i}">${boxSvg(s.type)}<b>OPEN!</b></button>`;
    if (s.unlockAt) return `<button class="slot full ticking" data-i="${i}">${boxSvg(s.type)}<b>${timeLeft(s.unlockAt - Date.now())}</b><small>${ICON.gem.replace('<svg', '<svg class="ico"')} ${skipCost(i)}</small></button>`;
    return `<button class="slot full" data-i="${i}">${boxSvg(s.type)}<b>${unlocking() ? b.name.split(' ')[0] : 'Unlock'}</b><small>${timeLeft(b.secs * 1000)}</small></button>`;
  }).join(''));
  if (changed) $('#slots').querySelectorAll('button.slot').forEach(b => b.onclick = () => slotClick(+b.dataset.i));
}
function slotClick(i) {
  sfx.click();
  const s = S.data.slots[i]; if (!s) return;
  const b = BOXES[s.type];
  if (slotReady(i)) { const r = openSlot(i); openBoxFlow(r, s.type, () => G.tutEvent('boxOpened')); return; }
  const cost = skipCost(i);
  const m = modal(`<h2 class="out">${b.name}</h2>${boxSvg(s.type, 'bx-big')}<p>Has about <b>${b.coins[0]}-${b.coins[1]} coins</b> and <b>${b.cards} hero cards</b>${b.gems ? ` and <b>${b.gems} gems</b>` : ''}.</p>
    ${s.unlockAt ? `<p>Unlocking… <b>${timeLeft(s.unlockAt - Date.now())}</b> left.</p>` : unlocking() ? `<p>Another box is already unlocking. One at a time!</p>` : `<p>Unlocking takes <b>${timeLeft(b.secs * 1000)}</b>. You can keep playing while it unlocks.</p>`}
    <div class="row">${!s.unlockAt && !unlocking() ? `<button class="btn green" id="m-unlock">Start unlock</button>` : ''}<button class="btn" id="m-skip">Open now · ${ICON.gem.replace('<svg', '<svg class="ico"')} ${cost}</button></div>`);
  m.el.querySelector('.bx-big').style.cssText = 'width:140px;height:116px';
  const u = m.el.querySelector('#m-unlock'); if (u) u.onclick = () => { startUnlock(i); sfx.click(); m.close(); renderSlots(); };
  m.el.querySelector('#m-skip').onclick = () => {
    if (!skip(i)) { toast('Not enough gems. Get gems from Quests and the Trophy Road!'); sfx.bad(); return; }
    m.close(); const r = openSlot(i); openBoxFlow(r, s.type, () => G.tutEvent('boxOpened'));
  };
}
export function renderBadges() {
  const d = S.data;
  const up = HEROES.some(h => owned(h.id) && canUpgrade(h.id));
  const road = roadClaimable().length;
  const q = d.quests.list.filter(q => q.done && !q.claimed).length;
  const set = (tab, n) => { const b = document.querySelector(`#nav [data-tab=${tab}] .badge`); b.classList.toggle('on', !!n); b.textContent = n === true ? '!' : n || ''; };
  set('heroes', up ? '!' : 0); set('road', road); set('quests', q);
}

// ---------------- sheets ----------------
let curTab = 'home';
export function setTab(tab) {
  curTab = tab;
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  const sh = $('#sheet');
  if (tab === 'home') { sh.classList.add('hidden'); sh.innerHTML = ''; renderLobby(); return; }
  sh.classList.remove('hidden');
  if (tab === 'heroes') renderHeroes();
  if (tab === 'road') renderRoad();
  if (tab === 'quests') renderQuests();
}
export const tabNow = () => curTab;

function head(title) { return `<div class="sh-head"><h2>${title}</h2><div class="chip coin">${ICON.coin}${fmt(S.data.coins)}</div><div class="chip gem">${ICON.gem}${fmt(S.data.gems)}</div></div>`; }

export function renderHeroes() {
  const d = S.data;
  const cards = HEROES.map(h => {
    const st = d.heroes[h.id];
    const rar = RARITY[h.rarity];
    if (!st) {
      const r = ROAD.find(x => x.type === 'hero' && x.hero === h.id);
      return `<button class="hcard locked" data-id="${h.id}"><span class="rar" style="background:${rar.color}">${rar.label}</span><img src="${portraits[h.id] || ''}" alt=""><div class="nm">${h.name}</div><div class="rl">${h.role}</div><div class="lock">${ICON.lock.replace('<svg', '<svg class="ico"')} ${r ? r.at + ' trophies' : ''}</div></button>`;
    }
    const c = upgradeCost(h.id);
    const pct = c ? Math.min(100, st.cards / c.cards * 100) : 100;
    const ready = c && st.cards >= c.cards;
    return `<button class="hcard ${d.hero === h.id ? 'sel' : ''}" data-id="${h.id}"><span class="rar" style="background:${rar.color}">${rar.label}</span><span class="lvl">Lv ${st.lvl}</span><img src="${portraits[h.id] || ''}" alt="">
      ${canUpgrade(h.id) ? '<span class="up-arrow">▲</span>' : ''}
      <div class="nm">${h.name}</div><div class="rl">${h.role}</div>
      <div class="bar ${ready ? 'full' : ''}"><i style="width:${pct}%"></i><span>${c ? `${st.cards}/${c.cards}` : 'MAX'}</span></div></button>`;
  }).join('');
  $('#sheet').innerHTML = head('Heroes') + `<div class="scroll"><p class="note">Collect cards from boxes to level up. Tap a hero to see their Super!</p><div class="hero-grid">${cards}</div></div>`;
  $('#sheet').querySelectorAll('.hcard').forEach(b => b.onclick = () => { sfx.click(); heroModal(b.dataset.id); });
  G.tutEvent('heroesOpen');
}

export function heroModal(id) {
  const h = heroDef(id), st = S.data.heroes[id], hs = heroStats(id);
  const c = st ? upgradeCost(id) : null;
  const bar = (label, v, max) => `<div class="statrow"><span>${label}</span><div class="bar"><i style="width:${Math.min(100, v / max * 100)}%"></i></div></div>`;
  const r = ROAD.find(x => x.type === 'hero' && x.hero === id);
  const m = modal(`<h2 class="out">${h.name}</h2><div class="hero-big"><img src="${portraits[id] || ''}" alt=""></div>
    <p style="margin:4px 0 8px">${h.role} · <b style="color:${RARITY[h.rarity].color};text-shadow:0 1px 0 #0b1b3f">${RARITY[h.rarity].label}</b>${st ? ` · Level ${st.lvl}` : ''}</p>
    ${bar('Power', hs.powerX, 2)}${bar('Contact', hs.contactX, 2)}${bar('Speed', hs.speedX, 1.6)}
    <div class="super-box"><b>SUPER: ${h.superName}</b><br>${h.superDesc}<br><small>Charges after ${h.superCost} hits (home runs count double).</small></div>
    ${st ? `<div class="row">
      ${S.data.hero !== id ? `<button class="btn green" id="m-sel">Use this hero</button>` : `<button class="btn gray" disabled>Batting now</button>`}
      ${c ? `<button class="btn go" id="m-up" ${canUpgrade(id) ? '' : 'disabled'}>Level up<small>${st.cards}/${c.cards} cards · ${c.coins} coins</small></button>` : `<button class="btn gray" disabled>Max level</button>`}</div>`
      : `<p>Unlocks on the Trophy Road at <b>${r ? r.at : '?'} trophies</b>.</p>`}`);
  const sel = m.el.querySelector('#m-sel'); if (sel) sel.onclick = () => { S.data.hero = id; save(); sfx.click(); G.heroChanged(); m.close(); renderHeroes(); };
  const up = m.el.querySelector('#m-up');
  if (up) {
    up.onclick = () => {
      if (!canUpgrade(id)) return;
      upgrade(id); sfx.homer(); confetti(50); m.close(); toast(`<b>${h.name}</b> is now level ${S.data.heroes[id].lvl}! Hits fly farther.`);
      G.heroChanged(); renderHeroes(); G.tutEvent('upgraded');
    };
    if (!canUpgrade(id) && c) up.onclick = () => toast(st.cards < c.cards ? 'Need more cards. Open boxes to get them!' : 'Need more coins. Win games to earn them!');
    if (!canUpgrade(id) && c) up.removeAttribute('disabled'), up.classList.add('gray');
  }
  return m;
}

export function renderRoad() {
  const d = S.data;
  let you = false;
  const rows = ROAD.map(r => {
    const claimed = d.road[r.at], reach = d.best >= r.at;
    let icon = '', title = '', sub = '';
    if (r.type === 'coins') { icon = ICON.coin; title = `${r.amount} coins`; }
    if (r.type === 'gems') { icon = ICON.gem; title = `${r.amount} gems`; }
    if (r.type === 'box') { icon = boxSvg(r.box); title = BOXES[r.box].name; }
    if (r.type === 'hero') { const h = heroDef(r.hero); icon = `<img src="${portraits[r.hero] || ''}" alt="">`; title = h.name; sub = `New hero! Super: ${h.superName}`; }
    if (r.type === 'arena') { icon = ICON.stadium; title = ARENAS[r.arena].name; sub = 'New ballpark with new pitches'; }
    const cls = r.type === 'arena' ? 'arena' : '';
    const btn = claimed ? '<span style="font-family:var(--head)">✓</span>' : reach ? (r.type === 'arena' ? '<span style="font-family:var(--head)">✓</span>' : `<button class="btn go" data-at="${r.at}">Claim</button>`) : '';
    return `<div class="rstep ${cls} ${claimed || (reach && r.type === 'arena') ? 'done' : reach ? 'claim' : ''}" data-at="${r.at}"><div class="ri">${icon}</div><div class="rt"><b>${title}</b>${sub}</div>${btn}</div>`;
  });
  // where you are
  const idx = ROAD.findIndex(r => r.at > d.best);
  rows.splice(idx < 0 ? rows.length : idx, 0, `<div class="road-you">You: ${d.trophies} ${ICON.trophy.replace('<svg', '<svg class="ico"')}</div>`);
  $('#sheet').innerHTML = head('Trophy Road') + `<div class="scroll"><p class="note">Win games to get trophies. Every step on the road gives you a prize!</p><div class="road">${rows.join('')}</div>
    <div class="stat-grid">${statBox('Games won', d.stats.wins)}${statBox('Home runs', d.stats.hr)}${statBox('Longest hit', d.stats.bestHit + ' m')}${statBox('Best trophies', d.best)}</div></div>`;
  $('#sheet').querySelectorAll('[data-at] .btn').forEach(b => b.onclick = () => {
    const out = claimRoad(+b.dataset.at); if (!out) return;
    sfx.coin();
    if (out.type === 'box') openBoxFlow(out.result, out.box);
    else if (out.type === 'hero') { const h = heroDef(out.hero); sfx.homer(); confetti(70); modal(`<h2 class="out">New hero!</h2><div class="hero-big"><img src="${portraits[out.hero]}" alt=""></div><p><b>${h.name}</b> joined your team!</p><div class="super-box"><b>SUPER: ${h.superName}</b><br>${h.superDesc}</div><div class="row"><button class="btn green" id="m-use">Bat with ${h.name.split(' ')[1] || h.name}</button></div>`).el.querySelector('#m-use').onclick = function () { S.data.hero = out.hero; save(); G.heroChanged(); this.closest('.modal-bg').remove(); renderRoad(); }; }
    else toast(`You got <b>${out.amount}</b> ${out.type}!`);
    renderRoad(); renderBadges();
  });
  // scroll to "you"
  setTimeout(() => { const y = $('#sheet .road-you'); if (y) y.scrollIntoView({ block: 'center' }); }, 30);
}
const statBox = (l, v) => `<div class="stat"><b>${v}</b>${l}</div>`;

export function renderQuests() {
  const d = S.data;
  const rows = d.quests.list.map((q, i) => {
    const def = questDef(q.id);
    const rw = def.reward.coins ? ICON.coin.replace('<svg', '<svg class="ico"') + def.reward.coins : ICON.gem.replace('<svg', '<svg class="ico"') + def.reward.gems;
    return `<div class="quest ${q.claimed ? 'claimed' : ''}"><div class="qt">${def.text.replace('{n}', def.n)}<div class="bar"><i style="width:${q.prog / def.n * 100}%"></i><span>${q.prog}/${def.n}</span></div></div>
      ${q.claimed ? '<b style="font-family:var(--head)">Done ✓</b>' : q.done ? `<button class="btn go" data-i="${i}">${rw}</button>` : `<div class="rw">${rw}</div>`}</div>`;
  }).join('');
  const now = new Date(), mid = new Date(now); mid.setHours(24, 0, 0, 0);
  $('#sheet').innerHTML = head('Daily Quests') + `<div class="scroll"><p class="note">New quests every day. Next ones in ${timeLeft(mid - now)}.</p>${rows}</div>`;
  $('#sheet').querySelectorAll('.quest .btn').forEach(b => b.onclick = () => { const r = claimQuest(+b.dataset.i); if (r) { sfx.coin(); toast(r.coins ? `+${r.coins} coins!` : `+${r.gems} gems!`); renderQuests(); renderBadges(); } });
}

// ---------------- box opening ----------------
export function openBoxFlow(res, type, after) {
  if (!res) return;
  const stage = document.createElement('div'); stage.className = 'open-stage';
  stage.innerHTML = `<div class="rays"></div><h2 class="out">${BOXES[type].name}</h2><div class="bigbox shake">${boxSvg(type, 'bx')}</div><div class="hint">Tap to open!</div>`;
  stage.querySelector('.bigbox svg').style.cssText = 'width:100%;height:100%';
  document.body.appendChild(stage);
  sfx.box();
  const items = [];
  items.push({ html: `<div class="big out">${ICON.coin} +${res.coins}</div>`, snd: 'coin' });
  if (res.gems) items.push({ html: `<div class="big out">${ICON.gem} +${res.gems}</div>`, snd: 'coin' });
  for (const c of res.cards) {
    const h = heroDef(c.id), st = S.data.heroes[c.id], cost = upgradeCost(c.id);
    const pct = cost ? Math.min(100, st.cards / cost.cards * 100) : 100;
    items.push({ html: `<img src="${portraits[c.id] || ''}" alt=""><div class="big out">${h.name.split(' ').pop()} ×${c.n}</div><div class="bar"><i style="width:${pct}%"></i><span>${cost ? `${st.cards}/${cost.cards}` : 'MAX'}</span></div>${cost && st.cards >= cost.cards ? '<div class="out" style="font-family:var(--head);color:#4ade80">Ready to level up!</div>' : ''}`, snd: 'card' });
  }
  let idx = -1, opened = false, busy = false;
  const show = i => {
    stage.querySelectorAll('.loot, .loot-left').forEach(e => e.remove());
    if (i >= items.length) { stage.remove(); renderLobby(); if (curTab !== 'home') setTab(curTab); after && after(); return; }
    idx = i;
    const it = items[i];
    const l = document.createElement('div'); l.className = 'loot'; l.innerHTML = it.html; stage.appendChild(l);
    const left = document.createElement('div'); left.className = 'loot-left'; left.textContent = i < items.length - 1 ? `${items.length - i - 1} more · tap` : 'Tap to finish'; stage.appendChild(left);
    sfx[it.snd]();
  };
  stage.addEventListener('pointerdown', () => {
    if (busy) return;
    if (!opened) {
      opened = true; busy = true;
      const bb = stage.querySelector('.bigbox'); bb.classList.remove('shake'); bb.classList.add('burst');
      stage.querySelector('.hint').style.display = 'none';
      sfx.boom(); confetti(40);
      setTimeout(() => { bb.style.display = 'none'; busy = false; show(0); }, 320);
      return;
    }
    show(idx + 1);
  });
}

// ---------------- HUD ----------------
export function hud(m, rivalName) {
  const sy = $('#sc-you'), sr = $('#sc-rival');
  if (sy.textContent !== String(m.score.you)) { sy.textContent = m.score.you; sy.classList.remove('bump'); void sy.offsetWidth; sy.classList.add('bump'); }
  if (sr.textContent !== String(m.score.rival)) { sr.textContent = m.score.rival; sr.classList.remove('bump'); void sr.offsetWidth; sr.classList.add('bump'); }
  $('#rival-short').textContent = rivalName ? rivalName.split(' ').pop().toUpperCase() : 'RIVAL';
  $('#sc-inning').textContent = (m.half === 'top' ? '▲' : '▼') + m.inning;
  ['b1', 'b2', 'b3'].forEach((id, i) => document.getElementById(id).classList.toggle('on', m.bases[i]));
  const dots = document.querySelectorAll('#count .cnt');
  const fill = (el, n) => el.querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', i < n));
  fill(dots[0], m.balls); fill(dots[1], m.strikes); fill(dots[2], m.outs);
  const pl = $('#pleft'), left = m.pitchesLeft();
  pl.querySelector('b').textContent = left; pl.classList.toggle('low', left <= 3);
  // super
  const sb = $('#super-btn'); const pct = Math.min(100, m.superCharge / m.superCost() * 100);
  sb.style.setProperty('--p', m.superOn ? 100 : pct);
  sb.classList.toggle('ready', m.superReady());
  $('#super-name').textContent = m.hero.superName;
  $('#super-hint').textContent = m.superReady() ? 'TAP!' : m.superOn ? 'ON!' : `${m.superCharge}/${m.superCost()} hits`;
  const so = $('#super-on');
  if (m.superOn) { so.classList.remove('hidden'); so.textContent = `${m.hero.superName} ON${m.superOn.type === 'slow' || m.superOn.type === 'laser' || m.superOn.type === 'gold' ? ` · ${m.superOn.left} left` : ''}`; }
  else so.classList.add('hidden');
}
export function showTiming(m, err, tier) {
  const w = m.windows(), max = w.foul * 1.35;
  const segs = [['#64748b', max - w.foul], ['#f97316', w.foul - w.good], ['#60a5fa', w.good - w.great], ['#4ade80', w.great - w.perfect], ['#fde047', w.perfect * 2], ['#4ade80', w.great - w.perfect], ['#60a5fa', w.good - w.great], ['#f97316', w.foul - w.good], ['#64748b', max - w.foul]];
  const tot = max * 2;
  const tm = $('#timing-meter');
  tm.querySelector('.segs').innerHTML = segs.map(([c, v]) => `<i style="background:${c};width:${v / tot * 100}%"></i>`).join('');
  const x = Math.max(-max, Math.min(max, -err)); // early on the left
  tm.querySelector('.mark').style.left = ((x + max) / tot * 100) + '%';
  tm.classList.remove('hidden');
  clearTimeout(tm._t); tm._t = setTimeout(() => tm.classList.add('hidden'), 1600);
}

// ---------------- rival batting panel ----------------
export function rivalPanel(team, seq, runs, inning, done) {
  const p = $('#rival-panel'); p.classList.remove('hidden');
  p.innerHTML = `<h3 class="out">${team.name} are batting</h3><div style="font-size:13px;opacity:.8">Inning ${inning} · You bat next!</div><div class="ab"></div><div class="runs out">0 runs</div>`;
  const ab = p.querySelector('.ab'); let i = 0, r = 0;
  const label = { out: 'OUT', single: '1B', double: '2B', triple: '3B', hr: 'HOME RUN', walk: 'WALK' };
  const tick = () => {
    if (i >= seq.length) { setTimeout(() => { p.classList.add('hidden'); done(); }, 900); return; }
    const e = seq[i++]; r += e.r;
    const s = document.createElement('span'); s.className = e.k === 'out' ? 'out' : e.k === 'hr' ? 'hr' : e.k === 'walk' ? 'walk' : 'hit'; s.textContent = label[e.k] + (e.r ? ` +${e.r}` : '');
    ab.appendChild(s);
    p.querySelector('.runs').textContent = r + (r === 1 ? ' run' : ' runs');
    if (e.r) sfx.bad(); else if (e.k === 'out') sfx.tick(); else sfx.rivalHit();
    setTimeout(tick, e.k === 'hr' ? 600 : 360);
  };
  setTimeout(tick, 400);
}

// ---------------- VS splash ----------------
export function vsScreen(hero, team, A, done) {
  const v = document.createElement('div'); v.className = 'vs-screen';
  v.innerHTML = `<div class="side-v l"><img src="${portraits[hero.id] || ''}" alt=""><div class="nm out">${hero.name}</div><div style="font-size:13px">Lv ${hero.lvl}</div></div>
    <div class="vsx out">VS</div>
    <div class="side-v r"><div class="badge-team" style="background:radial-gradient(circle at 50% 35%, ${team.trim}, ${team.color})"><span class="out">${team.name.split(' ').map(w => w[0]).join('')}</span></div><div class="nm out">${team.name}</div><div style="font-size:13px">Pitcher: ${team.pitcher}</div></div>
    <div class="arena-n out">${A.name}</div>`;
  document.body.appendChild(v);
  sfx.organ();
  setTimeout(() => { v.style.transition = 'opacity .35s'; v.style.opacity = '0'; setTimeout(() => { v.remove(); done(); }, 350); }, 1900);
}

// ---------------- results ----------------
export function resultsScreen(m, out, team, done) {
  const r = m.result;
  const el = document.createElement('div'); el.className = 'results' + (r.won ? '' : ' lose');
  const inn = Math.max(m.lines.you.length, m.lines.rival.length);
  let th = '<tr><th></th>', ty = '<tr><th>YOU</th>', tr = `<tr><th>${team.name.split(' ').pop().toUpperCase()}</th>`;
  for (let i = 0; i < inn; i++) { th += `<th>${i + 1}</th>`; ty += `<td>${m.lines.you[i] ?? '-'}</td>`; tr += `<td>${m.lines.rival[i] ?? 0}</td>`; }
  th += '<th>R</th></tr>'; ty += `<td>${r.runs}</td></tr>`; tr += `<td>${r.rivalRuns}</td></tr>`;
  const title = r.won ? (m.walkoff ? 'WALK-OFF WIN!' : 'YOU WIN!') : r.draw ? 'TIE GAME' : 'SO CLOSE!';
  el.innerHTML = `<div class="banner">${title}</div>
    <div class="final"><span class="y">${r.runs}</span><span class="vs">to</span><span class="r">${r.rivalRuns}</span></div>
    <table class="linescore">${th}${ty}${tr}</table>
    <div class="rewards">
      <div class="reward" style="animation-delay:.2s">${ICON.trophy}<span class="out">${out.trophies >= 0 ? '+' : ''}${out.trophies}</span><small>Trophies</small></div>
      <div class="reward" style="animation-delay:.35s">${ICON.coin}<span class="out">+${out.coins}</span><small>Coins</small></div>
      ${out.stars ? `<div class="reward" style="animation-delay:.5s">${ICON.star}<span class="out">+${out.stars}</span><small>Star Box</small></div>` : ''}
      ${out.box ? `<div class="reward" style="animation-delay:.65s">${boxSvg(out.box)}<span class="out" style="font-size:15px">${BOXES[out.box].name}</span><small>Added to your slots</small></div>` : r.won ? `<div class="reward" style="animation-delay:.65s;font-size:13px">Box slots full!<small>Open a box to make room</small></div>` : ''}
    </div>
    <div class="mini-stats"><span><b>${r.hits}</b> hits</span><span><b>${r.hr}</b> home runs</span><span><b>${r.perfect}</b> perfect</span>${r.bestHit ? `<span><b>${r.bestHit} m</b> longest</span>` : ''}</div>
    ${!r.won && !r.draw ? `<div style="font-size:14px;max-width:340px;opacity:.9">Tip: ${tips[(Math.random() * tips.length) | 0]}</div>` : ''}
    <button class="btn big go" id="res-go"><span>CONTINUE</span></button>`;
  document.body.appendChild(el);
  if (r.won) { sfx.win(); confetti(120); } else sfx.lose();
  el.querySelector('#res-go').onclick = () => { sfx.click(); el.remove(); done(); };
}
const tips = [
  'Watch the ring. Tap right when it touches the white circle.',
  'Red rings are balls. Let them go by! 4 balls = a free walk.',
  'Save your Super for when runners are on base.',
  'Changeups are sneaky slow. Wait a little longer!',
  'Level up your hero with cards from boxes. Higher level = longer hits.',
];

// ---------------- coach (tutorial bubbles) ----------------
export function coach(html, { btn = null, onBtn = null, skip = null, top = false } = {}) {
  const c = $('#coach'); c.classList.remove('hidden'); c.classList.toggle('top', top);
  c.innerHTML = COACH_FACE + `<div class="bubble">${html}${btn || skip ? `<div class="btns">${skip ? '<button class="skip">Skip tutorial</button>' : ''}${btn ? `<button class="btn green">${btn}</button>` : ''}</div>` : ''}</div>`;
  c.style.animation = 'none'; void c.offsetWidth; c.style.animation = '';
  if (btn) c.querySelector('.btn').onclick = e => { e.stopPropagation(); sfx.click(); onBtn && onBtn(); };
  if (skip) c.querySelector('.skip').onclick = e => { e.stopPropagation(); skip(); };
  c.onpointerdown = e => e.stopPropagation();
}
export function hideCoach() { $('#coach').classList.add('hidden'); }
let pointAt = null;
export function pointer(sel) {
  const p = $('#pointer');
  document.querySelectorAll('.spot').forEach(e => e.classList.remove('spot'));
  pointAt = sel;
  if (!sel) { p.classList.add('hidden'); return; }
  p.innerHTML = POINTER; p.classList.remove('hidden');
  const place = () => {
    if (pointAt !== sel) return;
    const el = document.querySelector(sel);
    if (!el) { p.classList.add('hidden'); return; }
    p.classList.remove('hidden');
    el.classList.add('spot');
    const r = el.getBoundingClientRect();
    p.style.left = (r.left + r.width / 2 - 14) + 'px';
    p.style.top = (r.top + r.height * 0.55) + 'px';
    requestAnimationFrame(place);
  };
  place();
}

// ---------------- settings ----------------
export function settings() {
  const d = S.data;
  const m = modal(`<h2 class="out">Settings</h2>
    <div class="row"><button class="btn ${d.sound ? 'green' : 'gray'}" id="s-snd">Sound: ${d.sound ? 'ON' : 'OFF'}</button></div>
    <div class="row"><button class="btn" id="s-how">How to play</button><button class="btn" id="s-tut">Batting practice</button></div>
    <p style="font-size:13px;margin-top:16px">Your progress saves by itself on this device.</p>
    <div class="row"><button class="btn red" id="s-reset">Start over</button></div>
    <p style="font-size:12px;opacity:.75;margin-top:14px">Slugger Stars · made with free tools only (Three.js). Every picture and sound is made by code.</p>`);
  m.el.querySelector('#s-snd').onclick = () => { d.sound = !d.sound; setSound(d.sound); save(); m.close(); settings(); };
  m.el.querySelector('#s-how').onclick = () => { m.close(); howTo(); };
  m.el.querySelector('#s-tut').onclick = () => { m.close(); G.startDrills(false); };
  const rb = m.el.querySelector('#s-reset');
  rb.onclick = () => {
    if (rb.dataset.sure) { reset(); m.close(); location.reload(); return; }
    rb.dataset.sure = '1'; rb.textContent = 'Tap again to erase everything'; sfx.bad();
  };
}
export function howTo() {
  modal(`<h2 class="out">How to play</h2>
    <p style="text-align:left">⚾ <b>Swing:</b> tap anywhere (or press <b>Space</b>) when the shrinking ring reaches the little circle.</p>
    <p style="text-align:left">⭐ <b>Perfect</b> timing = <b>HOME RUN</b>. Great = big hit. Good = base hit.</p>
    <p style="text-align:left">🔴 <b>Red ring</b> = a ball outside the box. Don't swing! 4 balls = free walk to first base.</p>
    <p style="text-align:left">❌ 3 strikes = out. Your turn ends after <b>3 outs</b> or <b>10 pitches</b>.</p>
    <p style="text-align:left">⚡ Every hit charges your <b>Super</b>. Tap the Super button (or press <b>S</b>) when it glows.</p>
    <p style="text-align:left">🏆 Score more runs than the other team in 3 innings to win trophies, coins and boxes.</p>
    <div class="row"><button class="btn green" onclick="this.closest('.modal-bg').remove()">Got it!</button></div>`);
}
export { TIMING };
