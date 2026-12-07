// B5 browser checks: building a coop from a foundation, housing chickens, crafting bread, items and collections.
// Build first:  npx vite build --mode e2e --base=/Pixel-Empire/farm/
// Usage: node tests/e2e/run-e2e-b5.mjs [screenshot dir]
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
    await page.waitForTimeout(450);
  };
  const place = async (x, y) => { await tap(x, y); if (isMobile) await tap(x, y); };
  const state = () => page.evaluate(() => window.__farmTest.state());
  const patch = async (p) => { await page.evaluate((p) => window.__farmTest.patch(p), p); await page.waitForTimeout(300); };
  const obj = async (defId) => (await state()).entities.find((e) => e.defId === defId);
  const coins = async () => (await state()).coins;
  if (await page.locator('button:has-text("Skip tips")').count()) { await page.click('button:has-text("Skip tips")'); await page.waitForTimeout(400); }
  const ribbons = Object.fromEntries(['crops_harvested', 'coins_earned', 'coins_spent', 'trees_harvested', 'animal_collections', 'buildings_owned', 'decorations_owned'].map((id) => [id, 4]));
  // xp 8600 = level 19 with room to spare (no level-up pop-ups during the test)
  await patch({ coins: 200000, level: 19, xp: 8600, achievements: ribbons });
  for (let k = 0; k < 6; k++) await page.click('[aria-label="Zoom out"]');
  await page.waitForTimeout(300);

  // buy a chicken coop: it arrives as a building site
  await page.click('button:has-text("Market")');
  await page.click('.tabs button:has-text("Buildings")');
  await page.click('.card:has-text("Chicken Coop") .card-buy');
  await place(33, 27);
  await page.click('.placing-bar button:has-text("Done")');
  let coop = await obj('chicken_coop');
  check(`${tag}: coop starts as a building site`, !!coop && !!coop.build, JSON.stringify(coop?.build));
  const cx = coop.x + 2.5, cy = coop.y + 1.5;
  await tap(cx, cy);
  check(`${tag}: tapping the site opens the build window`, (await page.locator('[aria-label="Build the Chicken Coop"]').count()) === 1);
  if (shots) await page.screenshot({ path: `${shots}/${tag}-build-coop.png` });
  const before = await coins();
  await page.click('[aria-label="Build the Chicken Coop"] button:has-text("Buy the rest")');
  await page.waitForTimeout(800);
  coop = await obj('chicken_coop');
  check(`${tag}: buying the materials finishes the coop`, !coop.build && before - (await coins()) === 15 * 250, String(before - (await coins())));
  check(`${tag}: the window turns into the coop window`, (await page.locator('[aria-label="Chicken Coop"]').count()) === 1);
  await page.click('[aria-label="Chicken Coop"] .close');

  // three chickens, then move them in
  await page.click('button:has-text("Market")');
  await page.click('.tabs button:has-text("Animals")');
  await page.click('.card:has-text("Chicken") .card-buy');
  for (const x of [40, 42, 44]) await place(x, 32);
  await page.click('.placing-bar button:has-text("Done")');
  const hens = (await state()).entities.filter((e) => e.defId === 'chicken').length;
  await tap(cx, cy);
  check(`${tag}: coop window opens`, (await page.locator('[aria-label="Chicken Coop"]').count()) === 1);
  await page.click('[aria-label="Chicken Coop"] button:has-text("Move in")');
  await page.waitForTimeout(500);
  coop = await obj('chicken_coop');
  check(`${tag}: chickens moved in`, coop.occupants?.length === hens && hens === 3, `${coop.occupants?.length} of ${hens}`);
  if (shots) await page.screenshot({ path: `${shots}/${tag}-coop-inside.png` });
  await page.click('[aria-label="Chicken Coop"] .close');

  // make them ready, tap the coop to collect them all
  const s = await state();
  await patch({ entities: s.entities.map((e) => (e.id === coop.id ? { ...e, occupants: e.occupants.map((o) => ({ ...o, cycleStartedAt: o.cycleStartedAt - 2 * 86400000 })) } : e)) });
  const c0 = await coins();
  await tap(cx, cy);
  await page.waitForTimeout(1500);
  check(`${tag}: one tap collects all three`, (await coins()) - c0 === 3 * 8, String((await coins()) - c0));

  // bakery: bake bread from bushels
  await page.click('button:has-text("Market")');
  await page.click('.tabs button:has-text("Buildings")');
  await page.click('.card:has-text("Bakery") .card-buy');
  await place(36, 37);
  await page.click('.placing-bar button:has-text("Done")');
  const bakery = await obj('bakery');
  await patch({ inventory: { ...(await state()).inventory, 'bushel:wheat': 3, 'bushel:soybean': 1, 'col:feather': 2, 'col:horseshoe': 1, 'col:milk_pail': 1, 'col:egg_basket': 1, 'col:cowbell': 1, 'col:butter_churn': 1, 'col:trowel': 1 } });
  const bx = bakery.x + 2.5, by = bakery.y + 2;
  await tap(bx, by);
  check(`${tag}: bakery window opens`, (await page.locator('[aria-label="Bakery"]').count()) === 1);
  if (shots) await page.screenshot({ path: `${shots}/${tag}-bakery.png` });
  await page.click('[aria-label="Bakery"] .recipe:has-text("Bread") button:has-text("Make")');
  await page.waitForTimeout(500);
  let b = await obj('bakery');
  check(`${tag}: bread started, bushels used`, b.craft?.recipeId === 'bread' && !(await state()).inventory['bushel:wheat']);
  await page.click('[aria-label="Bakery"] .close');
  const s2 = await state();
  await patch({ entities: s2.entities.map((e) => (e.id === b.id ? { ...e, craft: { ...e.craft, readyAt: Date.now() - 1000 } } : e)) });
  await tap(bx, by);
  await page.waitForTimeout(1500);
  check(`${tag}: tapping a ready bakery collects the bread`, (await state()).inventory['good:bread'] === 1);

  // items window: sell the bread, trade in a collection
  await page.click('[aria-label="Items and collections"]');
  if (shots) await page.screenshot({ path: `${shots}/${tag}-collections.png` });
  await page.click('.collection:has-text("Barnyard") button:has-text("Trade in")');
  await page.waitForTimeout(400);
  const inv = (await state()).inventory;
  check(`${tag}: barnyard set traded for a fuel can`, inv.fuel_50 === 1 && inv['col:feather'] === 1 && !inv['col:cowbell'], JSON.stringify(inv));
  await page.click('.tabs.inner button:has-text("Goods")');
  const c1 = await coins();
  await page.click('.thing:has-text("Bread") button:has-text("Sell")');
  await page.waitForTimeout(400);
  check(`${tag}: bread sold for 700`, (await coins()) - c1 === 700, String((await coins()) - c1));
  await page.click('[aria-label="Items"] .close');
  await page.waitForTimeout(300);
  if (shots) await page.screenshot({ path: `${shots}/${tag}-farm.png` });

  await page.reload();
  await page.waitForSelector('.hud');
  await page.waitForTimeout(1200);
  coop = await obj('chicken_coop');
  check(`${tag}: coop and its chickens saved`, coop?.occupants?.length === 3 && !coop.build);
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
console.log(failures ? `${failures} check(s) failed` : 'All B5 browser checks passed');
process.exit(failures ? 1 : 0);
