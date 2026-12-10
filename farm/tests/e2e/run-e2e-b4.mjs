// B4 browser checks: vehicles and fuel, buying land, ribbons window, and screenshots.
// Build first:  npx vite build --mode e2e --base=/Pixel-Empire/farm/
// Usage: node tests/e2e/run-e2e-b4.mjs [screenshot dir]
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
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: isMobile, isMobile });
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
    await page.waitForTimeout(400);
  };
  const place = async (x, y) => { await tap(x, y); if (isMobile) await tap(x, y); };
  const state = () => page.evaluate(() => window.__farmTest.state());
  let oldPlots = new Set();
  const plotsIn = (s) => s.entities.filter((e) => e.type === 'plot' && !oldPlots.has(e.id));
  const fuel = async () => Number(await page.textContent('.pill.fuel b'));
  if (await page.locator('button:has-text("Skip tips")').count()) { await page.click('button:has-text("Skip tips")'); await page.waitForTimeout(400); }
  // Every ribbon already won, so award pop-ups stay out of the way of these checks.
  const ribbons = Object.fromEntries(['crops_harvested', 'coins_earned', 'coins_spent', 'trees_harvested', 'animal_collections', 'buildings_owned', 'decorations_owned'].map((id) => [id, 4]));
  await page.evaluate((a) => window.__farmTest.patch({ coins: 60000, cash: 30, level: 12, xp: 2900, achievements: a }), ribbons);
  await page.waitForTimeout(300);
  for (let k = 0; k < 6; k++) await page.click('[aria-label="Zoom out"]');
  await page.waitForTimeout(300);

  // buy a tractor and a seeder in Farm Aides
  check(`${tag}: no fuel gauge before a vehicle`, (await page.locator('.pill.fuel').count()) === 0);
  await page.click('button:has-text("Market")');
  await page.click('.tabs button:has-text("Farm Aides")');
  if (shots) await page.screenshot({ path: `${shots}/${tag}-farm-aides.png` });
  await page.click('.card:has-text("Tractor") .card-buy');
  await place(41.5, 30);
  await page.click('.placing-bar button:has-text("Done")');
  await page.click('button:has-text("Market")');
  await page.click('.tabs button:has-text("Farm Aides")');
  await page.click('.card:has-text("Seeder") .card-buy');
  await place(41.5, 34);
  await page.click('.placing-bar button:has-text("Done")');
  check(`${tag}: two vehicles on the farm`, (await state()).entities.filter((e) => ['tractor', 'seeder'].includes(e.defId)).length === 2);
  check(`${tag}: first vehicle fills the tank`, (await fuel()) === 150, String(await page.locator('.pill.fuel').count() && (await fuel())));

  // plow 4 plots in one tap
  oldPlots = new Set((await state()).entities.filter((e) => e.type === 'plot').map((e) => e.id));
  await page.click('.toolbar button:has-text("Vehicle")');
  await page.click('.vehicle-menu button:has-text("Plow")');
  await tap(34, 6);
  let s = await state();
  check(`${tag}: tractor plows 4 plots`, plotsIn(s).length === 4, String(plotsIn(s).length));
  check(`${tag}: one fuel per plot`, (await fuel()) === 146, String(await fuel()));
  // plant them: picking Plant asks for a seed first
  await page.click('.vehicle-menu button:has-text("Plant")');
  check(`${tag}: plant asks for a seed`, (await page.locator('.market-note').count()) === 1);
  await page.click('.card:has-text("Strawberries") .card-buy');
  await tap(34, 6);
  s = await state();
  check(`${tag}: seeder plants 4 plots`, plotsIn(s).filter((p) => p.crop?.cropId === 'strawberry').length === 4);
  check(`${tag}: fuel now 142`, (await fuel()) === 142, String(await fuel()));
  await page.waitForTimeout(500);
  if (shots) await page.screenshot({ path: `${shots}/${tag}-vehicles.png` });
  await page.keyboard.press('Escape');
  await page.click('.toolbar button:has-text("Farm")').catch(() => {});

  // buy land
  await page.click('button:has-text("Market")');
  await page.click('.tabs button:has-text("Farm Aides")');
  await page.click('.card:has-text("Expand to 14") .card-buy:not(.cash)');
  check(`${tag}: buying land asks first`, (await page.locator('[aria-label="Expand your farm"]').count()) === 1);
  if (shots) await page.screenshot({ path: `${shots}/${tag}-expand-ask.png` });
  await page.click('[aria-label="Expand your farm"] button:has-text("Pay")');
  await page.waitForTimeout(600);
  s = await state();
  check(`${tag}: farm is now 14x14 plots`, s.width === 56 && s.height === 56, `${s.width}x${s.height}`);
  await tap(50, 50);
  if (shots) await page.screenshot({ path: `${shots}/${tag}-expanded.png` });

  // ribbons and mastery window
  await page.click('[aria-label="Ribbons and mastery"]');
  check(`${tag}: ribbons window lists every ribbon (8 with County Contractor)`, (await page.locator('.ribbons li').count()) === 8);
  if (shots) await page.screenshot({ path: `${shots}/${tag}-ribbons.png` });
  await page.click('[aria-label="Ribbons and mastery"] .close');

  // everything survives a reload
  await page.reload();
  await page.waitForSelector('.hud');
  await page.waitForTimeout(1200);
  s = await state();
  check(`${tag}: land, plots and fuel saved`, s.width === 56 && plotsIn(s).length === 4 && (await fuel()) >= 142, `${s.width} ${plotsIn(s).length}`);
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
console.log(failures ? `${failures} check(s) failed` : 'All B4 browser checks passed');
process.exit(failures ? 1 : 0);
