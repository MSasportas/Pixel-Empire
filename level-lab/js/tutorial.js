// Step-by-step tutorial with Cog the lab boss. It only lets you tap what the step asks for.
const $ = s => document.querySelector(s);

export class Tutorial {
  constructor({ world, getLevel, onDone, icons }) {
    this.world = world; this.getLevel = getLevel; this.onDone = onDone; this.icons = icons;
    this.active = false; this.i = 0; this.lastScore = null;
    const block = e => {
      if (!this.active) return;
      const s = this.steps[this.i]; if (!s) return;
      const el = e.target;
      if (!(el instanceof Element)) return;
      if (el.closest('#tut')) return;
      if ((s.allow || []).some(sel => el.closest(sel))) return;
      if (s.canvas && el.id === 'c') return;
      e.stopPropagation(); e.preventDefault();
    };
    for (const ev of ['pointerdown', 'click', 'pointerup']) document.addEventListener(ev, block, true);
    const L = () => this.getLevel();
    const has = k => !!L().grid[k];
    this.steps = [
      { text: 'Hi! I\'m <b>Cog</b>, the boss of Level Lab. You build levels, and my robot testers play them!', next: true },
      { text: 'Robots start on the <b>green pad</b> and run to the <b>gold flag</b>.', cells: () => [L().start, L().goal], ring: 'cells', next: true },
      { text: 'Press <b>PLAY</b> and watch them try!', target: '#play', allow: ['#play'], wait: ev => ev === 'runStart' },
      { text: 'Here they go! Watch what happens...', pos: 'top', allow: ['#speed-btn'], wait: ev => ev === 'results', noRing: true, autoHide: 2.5 },
      { text: () => this.lastScore?.verdict === 'easy' ? 'Everyone made it. That is <b>too easy</b>. Easy levels only get a few fans.' : 'Nice! Now let\'s learn what fans like.', target: '#res-verdict', pos: 'top', next: true },
      { text: 'Tap <b>Tweak it</b> to change your level.', target: '#res-tweak', pos: 'top', allow: ['#res-tweak'], wait: ev => ev === 'tweak' },
      { text: 'Let\'s add some danger! Tap <b>Spikes</b>.', target: '.tool[data-tool="spike"]', allow: ['.tool[data-tool="spike"]'], wait: (ev, d) => ev === 'tool' && d === 'spike', pos: 'top' },
      { text: 'Tap the <b>glowing square</b> to put spikes there.', cells: () => [[7, 1]], canvas: true, ring: 'cells', wait: () => L().grid['7,1'] === 'spike', pos: 'top' },
      { text: 'Now tap the <b>Eraser</b>.', target: '.tool[data-tool="erase"]', allow: ['.tool[data-tool="erase"]'], wait: (ev, d) => ev === 'tool' && d === 'erase', pos: 'top' },
      { text: 'Tap <b>both glowing squares</b> to dig a hole.', cells: () => [[12, 0], [13, 0]].filter(c => has(c[0] + ',' + c[1])), canvas: true, ring: 'cells', wait: () => !has('12,0') && !has('13,0'), pos: 'top' },
      { text: 'Press <b>PLAY</b> again. Who will make it this time?', target: '#play', allow: ['#play'], wait: ev => ev === 'runStart' },
      { text: 'Watch closely! Some robots jump better than others.', pos: 'top', allow: ['#speed-btn'], wait: ev => ev === 'results', noRing: true, autoHide: 2.5 },
      { text: () => {
          const v = this.lastScore?.verdict;
          if (v === 'fair' || v === 'tough') return 'Some robots won and some lost. That is <b>tough but fair</b>, and fans LOVE it!';
          if (v === 'easy') return 'Everyone still made it! Next time try a <b>wider hole</b>. Fans like levels that are <b>tough but fair</b>.';
          return 'Nobody made it! <b>Impossible</b> levels get no fans. Fans like levels that are <b>tough but fair</b>.';
        }, target: '#res-verdict', pos: 'top', next: true },
      { text: 'This pointer shows how hard your level was. Aim for the <b>green part</b>!', target: '.meter', pos: 'top', next: true },
      { text: 'More danger means more fans, as long as some robots still win. Tap <b>Tweak it</b>.', target: '#res-tweak', pos: 'top', allow: ['#res-tweak'], wait: ev => ev === 'tweak' },
      { text: 'Fans unlock new blocks, worlds and testers. This bar shows what comes next!', target: '#fans', next: true },
      { text: 'These are your testers. Each one is different. Tap one any time to meet them.', target: '#testers', next: true },
      { text: 'Tip: <b>drag</b> to paint lots of blocks at once. Tap a block with the same tool to remove it. <b>Undo</b> fixes mistakes.', target: '#toolbox', pos: 'top', next: true },
      { text: 'Tap <b>Levels</b> to make new levels, pick worlds and see what fans want. Now go build something awesome!', target: '#menu-btn', next: true, last: true },
    ];
  }

  start() { this.active = true; this.i = 0; this.show(); }

  stop(done = true) {
    this.active = false; $('#tut-layer').innerHTML = ''; this.world.setHilites([]);
    if (done) this.onDone();
  }
  next() {
    this.i++;
    if (this.i >= this.steps.length) return this.stop(true);
    this.show();
  }
  fire(ev, data) {
    if (ev === 'results') this.lastScore = data;
    if (!this.active) return;
    const s = this.steps[this.i];
    if (s.wait && s.wait(ev, data)) setTimeout(() => this.next(), ev === 'results' ? 450 : 120);
    else if (s.cells) this.world.setHilites(s.cells());
  }
  cellOk(c) {
    if (!this.active) return true;
    const s = this.steps[this.i];
    if (!s.canvas) return false;
    return s.cells().some(x => x[0] === c[0] && x[1] === c[1]);
  }
  show() {
    const s = this.steps[this.i];
    const text = typeof s.text === 'function' ? s.text() : s.text;
    const cog = this.icons()['robot:cog'];
    const layer = $('#tut-layer');
    layer.innerHTML = `${s.noRing ? '' : `<div id="tut-ring" class="${s.target || s.cells ? '' : 'soft'}" style="opacity:${s.target || s.cells ? 1 : 0}"></div><div id="tut-arrow" style="opacity:0"></div>`}
      <div id="tut"><img alt="" src="${cog}"><div class="tx"><div class="who">Cog</div><p class="msg">${text}</p>
      <div class="row"><button class="skip" id="tut-skip">${s.last ? '' : 'Skip tutorial'}</button><span class="step">${this.i + 1} / ${this.steps.length}</span>${s.next ? `<button class="btn go" id="tut-next">${s.last ? 'Let\'s go!' : 'Next'}</button>` : ''}</div></div></div>`;
    const nb = $('#tut-next'); if (nb) nb.onclick = () => this.next();
    const sk = $('#tut-skip'); if (sk && !s.last) sk.onclick = () => { if (!sk.dataset.sure) { sk.dataset.sure = 1; sk.textContent = 'Tap again to skip'; return; } this.stop(true); };
    this.world.setHilites(s.cells && s.canvas ? s.cells() : []);
    this.shownAt = performance.now();
    this.place();
  }
  rectOf(s) {
    if (s.cells) {
      const cs = s.cells(); if (!cs.length) return null;
      let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
      for (const c of cs) { const q = this.world.cellRect(c[0], c[1]); l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.left + q.width); b = Math.max(b, q.top + q.height); }
      if (cs.length === 2 && !s.canvas) { // start and goal: ring the first one, arrow is enough
        const q = this.world.cellRect(cs[0][0], cs[0][1]); const g = this.world.cellRect(cs[1][0], cs[1][1]);
        return { left: q.left, top: Math.min(q.top, g.top), width: g.left + g.width - q.left, height: Math.max(q.height, g.height) };
      }
      return { left: l, top: t, width: r - l, height: b - t };
    }
    if (s.target) { const el = document.querySelector(s.target); if (el) return el.getBoundingClientRect(); }
    return null;
  }
  place() {
    if (!this.active) return;
    const s = this.steps[this.i];
    const box = $('#tut'); if (!box) return;
    const ring = $('#tut-ring'), arrow = $('#tut-arrow');
    const r = this.rectOf(s);
    const vh = window.innerHeight;
    if (ring && r) {
      const pad = 6;
      ring.style.opacity = 1;
      ring.style.left = (r.left - pad) + 'px'; ring.style.top = (r.top - pad) + 'px';
      ring.style.width = (r.width + pad * 2) + 'px'; ring.style.height = (r.height + pad * 2) + 'px';
      if (arrow) {
        arrow.style.opacity = 1;
        const above = r.top > 90;
        arrow.style.left = (r.left + r.width / 2 - 14) + 'px';
        arrow.style.top = above ? (r.top - pad - 30) + 'px' : (r.top + r.height + pad + 8) + 'px';
        arrow.style.transform = above ? '' : 'rotate(180deg)';
      }
    }
    // put Cog's box away from the target
    let pos = s.pos;
    if (!pos) pos = r && r.top + r.height / 2 < vh * 0.5 ? 'bottom' : 'top';
    if (pos === 'top') { box.style.top = `calc(8px + env(safe-area-inset-top, 0px))`; box.style.bottom = 'auto'; }
    else { box.style.bottom = `calc(${Math.min(140, vh * 0.25)}px + env(safe-area-inset-bottom, 0px))`; box.style.top = 'auto'; }
    // don't cover the target
    if (r) {
      const b = box.getBoundingClientRect();
      if (b.bottom > r.top - 34 && b.top < r.top + r.height && pos === 'top') { box.style.top = Math.max(8, r.top + r.height + 40) + 'px'; if (r.top + r.height + 40 + b.height > vh) box.style.top = Math.max(8, r.top - b.height - 40) + 'px'; }
    }
  }
  update() {
    if (!this.active) return;
    const s = this.steps[this.i];
    if (s.autoHide && performance.now() - this.shownAt > s.autoHide * 1000) { const b = $('#tut'); if (b && !b.classList.contains('gone')) { b.classList.add('gone'); } }
    this.place();
    this.world.pulseHilites();
  }
}
