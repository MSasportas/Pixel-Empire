// County Contracts browser checks (modern twist 2): the board unlocks at level 15, is placed from Storage,
// posts three timed orders, the order chip, seed market tags, a harvest filling an order, claiming the bonus,
// and the board saving across a reload. Desktop and touch phone.
// Build first:  npx vite build --mode e2e --base=/Pixel-Empire/farm/
// Usage: node tests/e2e/run-e2e-contracts.mjs [screenshot dir]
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
  const press = async (sel) => { if (isMobile) await page.tap(sel); else await page.click(sel); await page.waitForTimeout(400); };
  if (await page.locator('button:has-text("Skip tips")').count()) { await page.click('button:has-text("Skip tips")'); await page.waitForTimeout(400); }

  const ribbonIds = ['crops_harvested', 'coins_earned', 'coins_spent', 'trees_harvested', 'animal_collections', 'buildings_owned', 'decorations_owned', 'contracts_done'];
  const ribbons = Object.fromEntries(ribbonIds.map((id) => [id, 4]));
  // level 15 with room to spare (no level-up window), every ribbon earned so no ribbon toasts
  await patch({ coins: 200000, level: 15, xp: 5000, achievements: ribbons, mastery: {}, contracts: null });
  let s = await state();
  const plot = s.entities.find((e) => e.type === 'plot');
  // any action at level 15 unlocks the board
  await tap(plot.x + 2, plot.y + 2);
  await page.waitForTimeout(1000);
  s = await state();
  check(`${tag}: County Board unlocks at level 15`, !!s.contracts && s.giftBox.some((g) => g.defId === 'county_board'));
  check(`${tag}: no orders before the board is placed`, s.contracts && ['rush', 'daily', 'big'].every((k) => s.contracts.slots[k] === null));

  // place the board from Storage
  await press('button:has-text("Storage")');
  await press('.gift-box .card:has-text("County Board") .card-buy');
  await place(28, 10);
  s = await state();
  const board = s.entities.find((e) => e.type === 'object' && e.defId === 'county_board');
  check(`${tag}: board placed`, !!board, JSON.stringify([board?.x, board?.y]));
  for (let k = 0; k < 20 && !(await state()).contracts.slots.daily; k++) await page.waitForTimeout(250);
  s = await state();
  check(`${tag}: three orders post once it is placed`, ['rush', 'daily', 'big'].every((k) => !!s.contracts.slots[k]));
  await page.waitForTimeout(800);
  check(`${tag}: order chip shows under the bar`, (await page.locator('.order-chip').count()) === 1, await page.locator('.order-chip').textContent().catch(() => ''));
  if (shots) await page.screenshot({ path: `${shots}/${tag}-farm-board.png` });

  // seed market tags the crops the orders want
  await press('button:has-text("Market")');
  await page.waitForTimeout(400);
  const tags = await page.locator('.seed-order').count();
  check(`${tag}: seed market tags ordered crops`, tags >= 1, `${tags} tags`);
  if (shots) await page.screenshot({ path: `${shots}/${tag}-market-tags.png` });
  await press('.modal .close');

  // a simple daily order: 2 rice, posted a minute ago. Rice planted before it doesn't count, rice planted after does.
  const now = Date.now();
  const posted = now - 60e3;
  s = await state();
  const order = { id: 'daily-e2e', slot: 'daily', postedAt: posted, endsAt: posted + 24 * 3600e3, items: [{ kind: 'crop', id: 'rice', need: 2, have: 0 }], reward: { coins: 1230, xp: 30, cash: 0, materials: {} } };
  const plots = s.entities.filter((e) => e.type === 'plot').slice(0, 3);
  const rice = (plantedAt) => ({ cropId: 'rice', catalogVersion: 'sunny-1.1.0', plantedAt, readyAt: now - 5000, witherAt: now + 12 * 3600e3, harvestCoins: 96 });
  await patch({
    contracts: { ...s.contracts, slots: { ...s.contracts.slots, daily: order } },
    entities: s.entities.map((e) => {
      const k = plots.findIndex((p) => p.id === e.id);
      return k < 0 ? e : { ...e, fallow: false, crop: rice(k === 0 ? posted - 3600e3 : posted + 1000) };
    }),
  });
  await page.waitForTimeout(600);
  await tap(plots[0].x + 2, plots[0].y + 2);
  s = await state();
  check(`${tag}: rice planted before the order doesn't count`, s.contracts.slots.daily.items[0].have === 0);
  await tap(plots[1].x + 2, plots[1].y + 2);
  await tap(plots[2].x + 2, plots[2].y + 2);
  for (let k = 0; k < 20 && (await state()).contracts.slots.daily.items[0].have < 2; k++) await page.waitForTimeout(250);
  s = await state();
  check(`${tag}: rice planted after it fills the order`, s.contracts.slots.daily.items[0].have === 2);
  await page.waitForTimeout(600);
  check(`${tag}: chip says the order is ready`, (await page.locator('.order-chip.ready').count()) === 1);

  // open the board from the chip and claim
  await press('.order-chip');
  check(`${tag}: board window opens`, (await page.locator('[aria-label="County Board"]').count()) === 1);
  if (shots) await page.screenshot({ path: `${shots}/${tag}-board-window.png` });
  const c0 = (await state()).coins;
  await press('[aria-label="Daily order"] button:has-text("Claim bonus")');
  await page.waitForTimeout(600);
  s = await state();
  check(`${tag}: claiming pays the bonus and empties the slot`, s.coins - c0 === 1230 && s.contracts.slots.daily === null, `+${s.coins - c0}`);
  check(`${tag}: claimed order counts toward the ribbon`, (s.stats.contracts_done ?? 0) === 1);
  if (shots) await page.screenshot({ path: `${shots}/${tag}-board-claimed.png` });
  await press('.modal .close');

  // tapping the board itself opens the window too
  await tap(board.x + 1.5, board.y + 1);
  check(`${tag}: tapping the board opens it`, (await page.locator('[aria-label="County Board"]').count()) === 1);
  await press('.modal .close');
  if (shots) {
    const p = await at(board.x + 1.5, board.y + 1);
    const w = 320, h = 260;
    await page.screenshot({ path: `${shots}/${tag}-board-closeup.png`, clip: { x: Math.max(0, Math.min(viewport.width - w, p.x - w / 2)), y: Math.max(0, Math.min(viewport.height - h, p.y - h * 0.6)), width: w, height: h } });
  }

  await page.reload();
  await page.waitForSelector('.hud');
  await page.waitForTimeout(1200);
  s = await state();
  check(`${tag}: board and orders saved`, !!s.contracts && !!s.contracts.slots.rush && s.contracts.slots.daily === null && s.entities.some((e) => e.defId === 'county_board'));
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
console.log(failures ? `${failures} check(s) failed` : 'All County Contracts browser checks passed');
process.exit(failures ? 1 : 0);
