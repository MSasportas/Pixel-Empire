// Press-and-drag farming on a touch phone: hold a finger still for a moment, then slide it
// across the field to plow, plant or harvest many plots in one go. A quick slide still moves
// the camera, and a quick tap still works like before.
// Build first:  npx vite build --mode e2e --base=/Pixel-Empire/farm/
// Usage: node tests/e2e/run-e2e-swipe.mjs [screenshot dir]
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

const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: shots ? 2 : 1, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(url);
await page.waitForSelector('.hud');
await page.waitForSelector('#splash', { state: 'detached' });
if (await page.locator('button:has-text("Skip tips")').count()) await page.click('button:has-text("Skip tips")');
await page.evaluate(() => window.__farmTest.patch({ coins: 5000, tutorial: { step: 6, done: true } }));
await page.waitForTimeout(300);

const cdp = await ctx.newCDPSession(page);
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
const screenAt = (gx, gy) => page.evaluate(([x, y]) => window.__farmTest.toScreen(x, y), [gx, gy]);
const state = () => page.evaluate(() => window.__farmTest.state());
/** Finger down at a grid point, optionally rest, then slide to another grid point and lift. */
async function swipe(from, to, holdMs, midShot) {
  const a = await screenAt(...from), b = await screenAt(...to);
  await touch('touchStart', a.x, a.y);
  await page.waitForTimeout(holdMs);
  const steps = 12;
  for (let i = 1; i <= steps; i++) {
    await touch('touchMove', a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps);
    await page.waitForTimeout(16);
    if (midShot && i === steps) await page.screenshot({ path: midShot });
  }
  await touch('touchEnd');
}
/** Wait until the farmer has finished every queued job. */
const settle = async () => { await page.evaluate(() => window.__farmTest.idle()); await page.waitForTimeout(200); };
const plotsInRow = (s, y) => s.entities.filter((e) => e.type === 'plot' && e.y === y && e.x >= 20 && e.x < 36);

await page.click('[aria-label="Fit farm to screen"]');
await page.waitForTimeout(300);
const s0 = await state();
check('test field is inside the farm', s0.width >= 40 && s0.height >= 40, `${s0.width}x${s0.height}`);
check('test field starts empty', plotsInRow(s0, 28).length === 0);

// 1. A quick slide (no rest) still moves the camera and plows nothing.
await page.click('.toolbar button:has-text("Plow")');
await page.waitForTimeout(200);
const camBefore = await screenAt(30, 30);
await swipe([22, 30], [34, 30], 0);
await page.waitForTimeout(500);
const camAfter = await screenAt(30, 30);
check('quick slide moves the camera', Math.hypot(camAfter.x - camBefore.x, camAfter.y - camBefore.y) > 30);
check('quick slide plows nothing', (await state()).entities.length === s0.entities.length);
await page.click('[aria-label="Fit farm to screen"]');
await page.waitForTimeout(300);

// 2. Hold, then slide: plows a whole row of plots.
const coins0 = (await state()).coins;
await swipe([22, 30], [34, 30], 450, shots ? `${shots}/phone-swipe-plowing.png` : null);
await settle();
let s = await state();
check('hold + slide plows 4 plots in one go', plotsInRow(s, 28).length === 4, `${plotsInRow(s, 28).length} plots`);
check('each plot was paid for once', coins0 - s.coins === 4 * 15, `${coins0 - s.coins} coins`);

// 3. Pick a seed, then hold + slide plants every plowed plot.
await page.click('.toolbar button:has-text("Market")');
await page.waitForSelector('.market');
await page.click('.card:has-text("Strawberries") .card-buy');
await page.waitForTimeout(300);
await swipe([22, 30], [34, 30], 450, shots ? `${shots}/phone-swipe-planting.png` : null);
await settle();
s = await state();
check('hold + slide plants all 4 plots', plotsInRow(s, 28).every((p) => p.crop?.cropId === 'strawberry'), plotsInRow(s, 28).map((p) => p.crop?.cropId ?? '-').join(','));

// 4. Crops ripen; the hand tool harvests them all with one slide.
await page.evaluate(() => (window.__clockOffset = 4 * 3600 * 1000 + 120000));
await page.waitForTimeout(1300);
await page.click('.toolbar button:has-text("Multi-tool")');
const coins1 = (await state()).coins;
await swipe([22, 30], [34, 30], 450);
await settle();
s = await state();
check('hold + slide harvests all 4 plots', plotsInRow(s, 28).every((p) => !p.crop), `+${s.coins - coins1} coins; left: ${plotsInRow(s, 28).filter((p) => p.crop).map((p) => p.x)}`);
check('harvest paid out', s.coins > coins1);
if (shots) await page.screenshot({ path: `${shots}/phone-swipe-harvested.png` });

// 5. A plain quick tap still works (plow tool on a fallow plot plows it again).
await page.click('.toolbar button:has-text("Plow")');
const before = (await state()).coins;
const t = await screenAt(22, 30);
await page.touchscreen.tap(t.x, t.y);
await settle();
check('a quick tap still works', before - (await state()).coins === 15);

check('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
close();
console.log(failures ? `${failures} check(s) failed` : 'all swipe checks passed');
process.exit(failures ? 1 : 0);
