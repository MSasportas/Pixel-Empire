// B6 release checks on the test build: a dense 24x24-plot farm (speed and tap accuracy), accessibility basics,
// and final screenshots. Build first:  npx vite build --mode e2e --base=/Pixel-Empire/farm/
// Usage: node tests/e2e/run-e2e-b6.mjs [screenshot dir]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { startPreview, launchArgs } from './server.mjs';

const shots = process.argv[2] ?? null;
if (shots) mkdirSync(shots, { recursive: true });
const BASE = '/Pixel-Empire/farm/';
const { url: root, close } = await startPreview(BASE);
const url = root.endsWith(BASE) ? root : new URL(BASE, root).href;
const browser = await chromium.launch({ args: launchArgs });
let failures = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`);
  if (!ok) failures++;
};
const results = {};

/** Buttons with no text and no label, which a screen reader could not name. */
const unnamedButtons = (page) => page.$$eval('button', (bs) => bs.filter((b) => b.offsetParent !== null && !(b.getAttribute('aria-label') || b.textContent.trim() || b.title)).map((b) => b.outerHTML.slice(0, 80)));

async function run(viewport, isMobile) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: isMobile, isMobile });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  await page.waitForSelector('.hud');
  await page.waitForTimeout(1200);
  const tag = isMobile ? 'phone' : 'desktop';
  if (await page.locator('button:has-text("Skip tips")').count()) { await page.click('button:has-text("Skip tips")'); await page.waitForTimeout(400); }

  // A full 24x24-plot farm: 576 plots at every stage, 40 trees along the edge, level 40.
  const target = await page.evaluate(() => {
    const t = window.__farmTest;
    const now = Date.now();
    const H = 3600000;
    const crops = ['strawberry', 'wheat', 'pumpkin', 'eggplant', 'soybean', 'raspberry'];
    const grow = { strawberry: 4, wheat: 69, pumpkin: 8, eggplant: 46, soybean: 23, raspberry: 2 };
    const entities = [];
    let n = 1;
    for (let y = 0; y < 96; y += 4) for (let x = 0; x < 96; x += 4) {
      const cropId = crops[(x / 4 + y / 4) % crops.length];
      const g = grow[cropId] * H;
      const age = ((x * 7 + y * 13) % 100) / 100 * g; // spread over all stages, none ripe
      entities.push({ id: `p${n++}`, type: 'plot', x, y, fallow: false, crop: { cropId, catalogVersion: 'classic-1.3.0', plantedAt: now - age, readyAt: now - age + g, witherAt: now - age + g * 2.2, harvestCoins: 10 } });
    }
    // one ripe plot far from the middle, to test tap accuracy
    const ripe = entities.find((e) => e.x === 88 && e.y === 88);
    ripe.crop = { ...ripe.crop, cropId: 'strawberry', plantedAt: now - 5 * H, readyAt: now - H, witherAt: now + 3 * H, harvestCoins: 35 };
    const achievements = Object.fromEntries(['crops_harvested', 'coins_earned', 'coins_spent', 'trees_harvested', 'animal_collections', 'buildings_owned', 'decorations_owned'].map((id) => [id, 4]));
    t.patch({ width: 96, height: 96, entities, nextEntityNumber: n + 100, level: 40, xp: 51000, coins: 100000, achievements });
    return ripe.id;
  });
  await page.waitForTimeout(1500);
  await page.click('[aria-label="Fit farm to screen"]').catch(() => {});
  await page.waitForTimeout(600);

  // Speed: frames per second while dragging the camera around for 3 seconds.
  const box = await page.locator('canvas').boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  const fpsP = page.evaluate(() => new Promise((res) => {
    let frames = 0;
    const start = performance.now();
    const tick = () => { frames++; if (performance.now() - start < 3000) requestAnimationFrame(tick); else res(frames / ((performance.now() - start) / 1000)); };
    requestAnimationFrame(tick);
  }));
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (let k = 0; k < 60; k++) { await page.mouse.move(cx + Math.sin(k / 6) * 150, cy + Math.cos(k / 6) * 80); await page.waitForTimeout(40); }
  await page.mouse.up();
  const fps = await fpsP;
  results[`${tag} fps`] = Math.round(fps);
  // Headless Chromium here draws with a software GPU, so this is a floor; real phones and PCs are much faster.
  check(`${tag}: dense farm still animates while panning (software GPU)`, fps >= 8, `${fps.toFixed(1)} fps`);

  // Tap accuracy at the far corner: zoom in on the ripe plot, tap it, only it is harvested.
  for (let k = 0; k < 3; k++) await page.click('[aria-label="Zoom in"]');
  await page.waitForTimeout(300);
  const before = await page.evaluate(() => window.__farmTest.state().coins);
  // pan so the plot is in view
  const p = await page.evaluate(() => window.__farmTest.toScreen(90, 90));
  const vw = viewport.width, vh = viewport.height;
  const dx = vw / 2 - p.x, dy = vh / 2 - p.y;
  await page.mouse.move(vw / 2, vh / 2);
  await page.mouse.down();
  for (let k = 1; k <= 10; k++) await page.mouse.move(vw / 2 + (dx * k) / 10, vh / 2 + (dy * k) / 10);
  await page.mouse.up();
  await page.waitForTimeout(400);
  const q = await page.evaluate(() => window.__farmTest.toScreen(90, 90));
  if (isMobile) await page.touchscreen.tap(q.x, q.y); else await page.mouse.click(q.x, q.y);
  await page.waitForTimeout(2500);
  const after = await page.evaluate((id) => { const s = window.__farmTest.state(); return { coins: s.coins, plot: s.entities.find((e) => e.id === id), ripeLeft: s.entities.filter((e) => e.type === 'plot' && e.crop === null).length }; }, target);
  check(`${tag}: tapping the far corner plot harvests exactly that plot`, after.coins - before === 35 && after.plot.crop === null && after.ripeLeft === 1, `${after.coins - before} coins`);
  if (shots) {
    await page.click('[aria-label="Fit farm to screen"]').catch(() => {});
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${shots}/${tag}-dense-farm.png` });
  }

  // Accessibility basics: every visible button has a name, on the farm and in each window; Esc closes windows.
  const unnamed = [...(await unnamedButtons(page))];
  for (const open of [() => page.click('button:has-text("Market")'), () => page.click('[aria-label="Items and collections"]'), () => page.click('[aria-label="Ribbons and mastery"]'), () => page.click('[aria-label="Settings"]')]) {
    await open();
    await page.waitForTimeout(300);
    unnamed.push(...(await unnamedButtons(page)));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    if (await page.locator('[role=dialog]').count()) { check(`${tag}: Esc closes every window`, false); break; }
  }
  check(`${tag}: every button has a name`, unnamed.length === 0, unnamed.join(' | '));
  if (!isMobile) {
    await page.keyboard.press('m');
    await page.waitForTimeout(300);
    check(`${tag}: keyboard M opens the market`, (await page.locator('.modal.market').count()) === 1);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => document.activeElement?.tagName);
    check(`${tag}: Tab moves focus to the controls`, focused === 'BUTTON', String(focused));
  }
  check(`${tag}: no page errors`, errors.length === 0, errors.join(' | '));
  await ctx.close();
}

async function referenceShots(viewport, isMobile) {
  if (!shots) return;
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: isMobile, isMobile });
  const page = await ctx.newPage();
  await page.goto(url + '#reference');
  await page.waitForSelector('.hud');
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${shots}/${isMobile ? 'phone' : 'desktop'}-reference-farm.png` });
  await ctx.close();
}

try {
  await run({ width: 1280, height: 800 }, false);
  await run({ width: 390, height: 844 }, true);
  await referenceShots({ width: 1280, height: 800 }, false);
  await referenceShots({ width: 390, height: 844 }, true);
} finally {
  await browser.close();
  await close();
}
console.log(JSON.stringify(results));
console.log(failures ? `${failures} check(s) failed` : 'All B6 browser checks passed');
process.exit(failures ? 1 : 0);
