// Byte the robot teaches the game one step at a time.
// Each step points at one thing. Only that thing can be tapped until the step is done.
const $ = id => document.getElementById(id);

export const STEPS = [
  { say: "Hi! I'm Byte, your helper robot. 👋 This is YOUR video game studio! Right now it's a little garage. Let's grow it into a giant tower!", box: 'mid', next: true },
  { say: 'Drag on the studio to spin it around. Pinch or use the mouse wheel to zoom in and out. Give it a try!', box: 'bottom', next: true, free: true, on: 'spin', nextLabel: 'Got it' },
  { say: "That's you at the desk! Tap yourself to get a coin. 🪙", box: 'top', worker: 0, on: 'tapWorker' },
  { say: "Now let's make your very first video game! Tap Make a Game.", box: 'top', target: '#makeBtn', on: 'openPicker' },
  { say: 'First, pick what KIND of game to make. Game makers call this the genre. Tap one!', box: 'top', target: '.genreChips', on: 'pickGenre', sheet: true },
  { say: 'Now pick what your game is about. Some ideas go great together. Try different ones to find out!', box: 'top', target: '.themeChips', on: 'pickTheme', sheet: true },
  { say: "You'll make it with Scratch, a real tool that game makers use. Tap Start!", box: 'top', target: '#startBuild', on: 'startProject', sheet: true },
  { say: 'Your team is writing the code! The bar fills up by itself. But if YOU play the mini-game, your game gets a lot better. Tap Play!', box: 'top', target: '.step .play', on: 'miniOpen' },
  { say: 'Awesome! Every game has 3 parts: Code, Art and Sound. Each part has its own mini-game. Better scores give your game more stars ⭐', box: 'top', target: '#steps', next: true, free: true },
  { hidden: true, on: 'projectReady' },
  { say: 'Your game is done! 🎉 Tap LAUNCH to show it to the whole world!', box: 'top', target: '#launchBtn', on: 'launchOpen' },
  { say: 'Your game will now earn coins every minute, forever, even when the game is closed! More games means more coins.', box: 'top', target: '#coinPill', next: true },
  { say: "Let's spend some coins. Tap the Shop!", box: 'top', target: '#shopBtn', on: 'openShop' },
  { say: 'Hire a helper! More people at more desks make games faster.', box: 'top', target: '[data-buy="hire"]', on: 'buy:hire', sheet: true },
  { say: 'Look, a new desk! Close the shop to see your new teammate.', box: 'top', target: '#sheetClose', on: 'closeSheet', sheet: true },
  { say: 'This bar is your big goal. Get enough fans 💖 and coins to move out of the garage into a real Office!', box: 'top', target: '#levelPill', next: true },
  { say: 'Goals give you bonus coins. When you finish one, a red dot shows up here.', box: 'bottom', target: '#goalsBtn', next: true },
  { say: "That's everything! Make games, launch them, upgrade, and grow your empire. You can see me again from the ☰ menu. Have fun! 🚀", box: 'mid', next: true, nextLabel: "Let's go!" },
];
export const DONE = 99;

export class Tutorial {
  constructor(game) {
    this.g = game; this.step = DONE; this.paused = false; this.tip = null;
    const block = e => {
      if (!this.active() || this.paused) return;
      const s = STEPS[this.step];
      if (!s || s.hidden) return;
      if (e.target.closest('#tutBox')) return;
      if (s.free && e.target.closest('#stage')) return;
      if (s.worker != null && e.target.closest('#stage')) return;
      const el = this.targetEl();
      if (el && el.contains(e.target)) return;
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation?.();
    };
    for (const ev of ['pointerdown', 'pointerup', 'click', 'mousedown', 'touchstart', 'wheel']) addEventListener(ev, block, { capture: true, passive: false });
    $('tutNext').onclick = () => { this.g.sfx.click(); if (this.tip) return this.closeTip(); if (STEPS[this.step]?.next) this.advance(); };
    $('tutSkip').onclick = () => { this.g.sfx.click(); this.finish(); };
    const loop = () => { this.place(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  active() { return this.step < STEPS.length; }
  start(n = 0) { this.step = n; this.paused = false; this.show(); }
  resume(n) {
    // put the tutorial back on a step that makes sense for how the game looks now
    const S = this.g.S;
    if (n >= STEPS.length) { this.step = DONE; this.hideAll(); return; }
    if (n >= 4 && n <= 6) n = S.project ? 7 : 3;
    if (n >= 7 && n <= 10 && !S.project) n = S.games.length ? 11 : 3;
    if (n === 7 && S.project && S.project.phase > 0) n = 8;
    if (n === 13 || n === 14) n = 12;
    if (n === 12 && S.up.hire > 0) n = 15;
    this.start(n);
    if (n === 9 && this.g.ready()) this.event('projectReady');
  }
  finish() { this.step = DONE; this.g.S.tut = DONE; this.g.save(); this.hideAll(); this.g.onTutorialDone?.(); }
  advance() {
    this.step++;
    if (this.step >= STEPS.length) return this.finish();
    this.g.S.tut = this.step; this.g.save();
    this.show();
    if (STEPS[this.step].on === 'projectReady' && this.g.ready()) this.event('projectReady');
  }
  event(name) {
    if (!this.active()) return;
    const s = STEPS[this.step];
    if (name === 'miniOpen' && s.on !== 'miniOpen') { this.paused = true; this.hideAll(); return; }
    if (name === 'miniDone' || name === 'launchClosed') { if (this.paused) { this.paused = false; this.show(); } }
    if (name === 'closeSheet' && s.sheet && s.on !== 'closeSheet') { this.step = s.on === 'buy:hire' ? 12 : 3; this.show(); return; }
    if (s.on === name) {
      if (name === 'miniOpen' || name === 'launchOpen') { this.paused = true; this.hideAll(); this.step++; this.g.S.tut = this.step; return; }
      setTimeout(() => this.advance(), name === 'tapWorker' ? 500 : 60);
    }
    // a game can finish while Byte is still talking about the steps
    if (name === 'projectReady' && this.step === 8) { this.step = 9; this.advance(); }
  }
  show() {
    const s = STEPS[this.step];
    if (!s || this.paused) return this.hideAll();
    if (s.hidden) return this.hideAll();
    $('tutMsg').textContent = s.say;
    $('tutNext').hidden = !s.next; $('tutNext').textContent = s.nextLabel || 'Next';
    $('tutSkip').hidden = false;
    const box = $('tutBox'); box.hidden = false; box.className = s.box || 'top';
    box.style.animation = 'none'; void box.offsetWidth; box.style.animation = '';
    $('tutShade').hidden = !(s.target || s.worker != null || (!s.free && s.next));
    this.place();
  }
  hideAll() { ['tutBox', 'tutRing', 'tutHand', 'tutShade'].forEach(id => { $(id).hidden = true; }); }
  targetEl() {
    const s = STEPS[this.step]; if (!s?.target) return null;
    const els = [...document.querySelectorAll(s.target)].filter(e => e.offsetParent !== null);
    return els[0] || null;
  }
  place() {
    if (this.tip) return;
    if (!this.active() || this.paused) return;
    const s = STEPS[this.step]; if (!s || s.hidden) return;
    const ring = $('tutRing'), hand = $('tutHand');
    let r = null;
    if (s.worker != null) {
      const p = this.g.world.workerScreen(s.worker);
      if (p) r = { left: p.x - 50, top: p.y - 70, width: 100, height: 130 };
    } else { const el = this.targetEl(); if (el) r = el.getBoundingClientRect(); }
    if (!r) { ring.hidden = true; hand.hidden = true; $('tutShade').style.background = s.next && !s.free ? 'rgba(8,6,26,.55)' : 'transparent'; return; }
    $('tutShade').style.background = 'transparent';
    const pad = 8;
    ring.hidden = false; ring.classList.toggle('free', !!s.free);
    Object.assign(ring.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
    hand.hidden = !!s.next;
    const hx = r.left + r.width / 2 - 14, hy = r.top + r.height * 0.55;
    Object.assign(hand.style, { left: hx + 'px', top: hy + 'px' });
    // keep Byte's box away from the thing it points at
    const box = $('tutBox');
    if (s.box !== 'mid') {
      const mid = r.top + r.height / 2;
      const want = mid > innerHeight * 0.5 ? 'top' : 'bottom';
      if (box.className !== want) box.className = want;
    }
  }
  // a one-time tip after the tutorial (does not block anything)
  showTip(text) {
    if (this.active()) return false;
    this.tip = text;
    $('tutMsg').textContent = text; $('tutNext').hidden = false; $('tutNext').textContent = 'OK!'; $('tutSkip').hidden = true;
    const box = $('tutBox'); box.hidden = false; box.className = 'top';
    $('tutRing').hidden = true; $('tutHand').hidden = true; $('tutShade').hidden = true;
    return true;
  }
  closeTip() { this.tip = null; $('tutBox').hidden = true; this.g.nextTip?.(); }
}
