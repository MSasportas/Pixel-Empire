// Release checks on the test build: a dense 24x24-field farm (speed and tap accuracy), accessibility basics,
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

  // A full 24x24-field farm: 576 fields of every crop, level 40.
  const target = await page.evaluate(() => {
    const t = window.__farmTest;
    const crops = ['wheat', 'hay', 'pumpkin', 'carrot', 'squash', 'sunflower'];
    const entities = [];
    let n = 1;
    for (let y = 0; y < 96; y += 4) for (let x = 0; x < 96; x += 4) entities.push({ id: `p${n++}`, type: 'field', x, y, cropId: crops[(x / 4 + y / 4) % crops.length] });
    const far = entities.find((e) => e.x === 88 && e.y === 88);
    t.patch({ width: 96, height: 96, entities, nextEntityNumber: n + 100, level: 40, xp: 51000, coins: 100000 });
    return far.id;
  });
  await page.waitForTimeout(1500);
  await page.click('[aria-label="Fit farm to screen"]').catch(() => {});
  await page.waitForTimeout(600);

  for (let k = 0; k < 3; k++) await page.click('[aria-label="Zoom in"]');
  await page.waitForTimeout(300);
  // pan so the far corner field is in view (a timed pan, to check the dense farm keeps drawing)
  const p = await page.evaluate(() => window.__farmTest.toScreen(90, 90));
  const vw = viewport.width, vh = viewport.height;
  const dx = vw / 2 - p.x, dy = vh / 2 - p.y;
  const t0 = Date.now();
  await page.mouse.move(vw / 2, vh / 2);
  await page.mouse.down();
  for (let k = 1; k <= 10; k++) await page.mouse.move(vw / 2 + (dx * k) / 10, vh / 2 + (dy * k) / 10);
  await page.mouse.up();
  results[tag] = { panMs: Date.now() - t0 };
  await page.waitForTimeout(400);
  const q = await page.evaluate(() => window.__farmTest.toScreen(90, 90));
  if (isMobile) await page.touchscreen.tap(q.x, q.y); else await page.mouse.click(q.x, q.y);
  await page.waitForTimeout(800);
  const crop = await page.evaluate((id) => window.__farmTest.state().entities.find((e) => e.id === id).cropId, target);
  const name = { wheat: 'Wheat', hay: 'Hay', pumpkin: 'Pumpkins', carrot: 'Carrots', squash: 'Squash', sunflower: 'Sunflowers' }[crop];
  check(`${tag}: tapping the far corner field opens exactly that field`, (await page.locator(`[role=dialog][aria-label="${name} field"]`).count()) === 1, crop);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  if (shots) {
    await page.click('[aria-label="Fit farm to screen"]').catch(() => {});
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${shots}/${tag}-dense-farm.png` });
  }

  // Accessibility basics: every visible button has a name, on the farm and in each window; Esc closes windows.
  const unnamed = [...(await unnamedButtons(page))];
  for (const open of [() => page.click('.toolbar button:has-text("Market")'), () => page.click('.toolbar button:has-text("Barn")'), () => page.click('[aria-label="Settings"]')]) {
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
