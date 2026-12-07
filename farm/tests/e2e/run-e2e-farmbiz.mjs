// Farm-to-table browser checks (modern twist 1): unlock at level 10, place the stand, harvests fill it and then
// sell as usual, the coin bubble, collecting, the window and the café upgrade.
// Build first:  npx vite build --mode e2e --base=/Pixel-Empire/farm/
// Usage: node tests/e2e/run-e2e-farmbiz.mjs [screenshot dir]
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

async function run(viewport, isMobile) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: shots ? 2 : 1, hasTouch: isMobile, isMobile });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  await page.waitForSelector('.hud');
  await page.waitForTimeout(1200);
  const tag = isMobile ? 'phone' : 'desktop';
  const at = (x, y) => page.evaluate(([x, y]) => window.__farmTest.toScreen(x, y), [x, y]);
  const tap = async (x, y) => {
    const p = await at(x, y);
    if (isMobile) await page.touchscreen.tap(p.x, p.y);
    else await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(450);
  };
  const place = async (x, y) => { await tap(x, y); if (isMobile) await tap(x, y); };
  const state = () => page.evaluate(() => window.__farmTest.state());
  const patch = async (p) => { await page.evaluate((p) => window.__farmTest.patch(p), p); await page.waitForTimeout(300); };
  const obj = async (pred) => (await state()).entities.find((e) => e.type === 'object' && pred(e.defId));
  const isRest = (d) => ['farm_stand', 'cafe', 'restaurant'].includes(d);
  const coins = async () => (await state()).coins;
  const closeup = async (name, gx, gy, w = 360, h = 300) => {
    if (!shots) return;
    const p = await at(gx, gy);
    const vw = viewport.width, vh = viewport.height;
    const x = Math.max(0, Math.min(vw - w, p.x - w / 2)), y = Math.max(0, Math.min(vh - h, p.y - h * 0.62));
    await page.screenshot({ path: `${shots}/${tag}-${name}.png`, clip: { x, y, width: Math.min(w, vw), height: Math.min(h, vh) } });
  };
  const ripen = async () => {
    const s = await state();
    const now = Date.now();
    await patch({ entities: s.entities.map((e) => (e.type === 'plot' ? { ...e, fallow: false, crop: { cropId: 'strawberry', catalogVersion: 'sunny-1.0.0', plantedAt: now - 4 * 3600e3 - 5000, readyAt: now - 5000, witherAt: now + 4 * 3600e3, harvestCoins: 35 } } : e)) });
  };
  if (await page.locator('button:has-text("Skip tips")').count()) { await page.click('button:has-text("Skip tips")'); await page.waitForTimeout(400); }
  check(`${tag}: the neighbour strip is gone`, (await page.locator('.neighbors').count()) === 0);

  const ribbons = Object.fromEntries(['crops_harvested', 'coins_earned', 'coins_spent', 'trees_harvested', 'animal_collections', 'buildings_owned', 'decorations_owned'].map((id) => [id, 4]));
  // level 10 with room to spare (no level-up window), every ribbon earned so no ribbon toasts
  await patch({ coins: 200000, level: 10, xp: 1900, achievements: ribbons, mastery: {}, farmBiz: null });
  await ripen();
  // the first action at level 10 unlocks farm-to-table
  await tap(10, 10);
  await page.waitForTimeout(1200);
  let s = await state();
  check(`${tag}: farm-to-table unlocks at level 10`, !!s.farmBiz && s.giftBox.some((g) => g.defId === 'farm_stand'));

  // place the stand from Storage
  await page.click('button:has-text("Storage")');
  if (shots) await page.screenshot({ path: `${shots}/${tag}-rewards.png` });
  await page.click('.gift-box .card:has-text("Farm Stand") .card-buy');
  await place(28, 10);
  const stand = await obj(isRest);
  check(`${tag}: stand placed`, !!stand, JSON.stringify([stand?.x, stand?.y]));

  // harvests now go to the stand
  const c0 = await coins();
  for (const [x, y] of [[14, 10], [18, 10], [10, 14], [14, 14], [18, 14]]) await tap(x, y);
  for (let k = 0; k < 40 && (await state()).farmBiz.stock.length < 5; k++) await page.waitForTimeout(250);
  await page.waitForTimeout(800);
  s = await state();
  check(`${tag}: harvests stock the stand instead of selling`, s.farmBiz.stock.length === 5 && (await coins()) === c0, `${s.farmBiz.stock.length} crates, coins +${(await coins()) - c0}`);

  // half an hour later: coin bubble
  await patch({ farmBiz: { ...s.farmBiz, headStartedAt: s.farmBiz.headStartedAt - 50 * 60e3 } });
  await page.waitForTimeout(1300);
  const sx = stand.x + 2.5, sy = stand.y + 2;
  await closeup('coin-bubble', sx, sy);
  if (shots) await page.screenshot({ path: `${shots}/${tag}-farm.png` });
  const c1 = await coins();
  await tap(sx, sy);
  await page.waitForTimeout(1500);
  const got = (await coins()) - c1;
  check(`${tag}: tapping the bubble collects about 1.5x market`, got >= 2 * 53 && got <= 3 * 53, `+${got}`);

  // no coins left: tapping opens the window
  await tap(sx, sy);
  check(`${tag}: restaurant window opens`, (await page.locator('[aria-label="Farm Stand"]').count()) === 1);
  if (shots) await page.screenshot({ path: `${shots}/${tag}-stand-window.png` });

  // upgrade to the café
  const c2 = await coins();
  await page.click('[aria-label="Farm Stand"] .biz-upgrade button');
  await page.waitForTimeout(600);
  check(`${tag}: upgraded to the café for 20,000`, (await obj(isRest)).defId === 'cafe' && c2 - (await coins()) === 20000);
  await page.click('.modal .close');
  await page.waitForTimeout(300);

  // a full stand: the next harvest sells as usual
  s = await state();
  await patch({ farmBiz: { ...s.farmBiz, stock: Array.from({ length: 25 }, () => ({ cropId: 'wheat', coins: 115 })), headStartedAt: Date.now(), headPaid: 0, banked: 0 } });
  await ripen();
  const c3 = await coins();
  await tap(10, 10);
  for (let k = 0; k < 20 && (await coins()) === c3; k++) await page.waitForTimeout(250);
  check(`${tag}: a full café sends the harvest to the market`, (await coins()) - c3 === 35 && (await state()).farmBiz.stock.length === 25, String((await coins()) - c3));

  // the café and restaurant art on the farm
  await closeup('cafe', sx, sy);
  s = await state();
  await patch({ entities: s.entities.map((e) => (e.type === 'object' && isRest(e.defId) ? { ...e, defId: 'restaurant' } : e)), farmBiz: { ...s.farmBiz, tier: 2 } });
  await page.waitForTimeout(1300);
  await closeup('restaurant', sx, sy);

  await page.reload();
  await page.waitForSelector('.hud');
  await page.waitForTimeout(1200);
  s = await state();
  check(`${tag}: restaurant saved`, s.farmBiz?.tier === 2 && !!(await obj(isRest)));
  check(`${tag}: no page errors`, errors.length === 0, errors.join(' | '));
  await ctx.close();
}

try {
  await run({ width: 1280, height: 800 }, false);
  await run({ width: 390, height: 844 }, true);
} finally {
  await browser.close();
  await close();
}
console.log(failures ? `${failures} check(s) failed` : 'All farm-to-table browser checks passed');
process.exit(failures ? 1 : 0);
