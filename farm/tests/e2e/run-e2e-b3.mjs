// B3 browser checks: buy and place, turn, move, sell, store, and screenshots.
// Build first:  npx vite build --mode e2e --base=/Pixel-Empire/farm/
// Usage: node tests/e2e/run-e2e-b3.mjs [screenshot dir]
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
  const coins = async () => Number((await page.textContent('.pill.money:not(.cash) b')).replace(/,/g, ''));
  const at = (x, y) => page.evaluate(([x, y]) => window.__farmTest.toScreen(x, y), [x, y]);
  const tap = async (x, y) => {
    const p = await at(x, y);
    if (isMobile) await page.touchscreen.tap(p.x, p.y);
    else await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(350);
  };
  const state = () => page.evaluate(() => window.__farmTest.state());
  if (await page.locator('button:has-text("Skip tips")').count()) { await page.click('button:has-text("Skip tips")'); await page.waitForTimeout(400); }
  await page.evaluate(() => window.__farmTest.patch({ coins: 60000, level: 12, xp: 2900 }));
  await page.waitForTimeout(300);
  // see the whole farm (it opens framed on the fields)
  for (let k = 0; k < 6; k++) await page.click('[aria-label="Zoom out"]');
  await page.waitForTimeout(300);
  const tag = isMobile ? 'phone' : 'desktop';

  // buy a cow from the market and place it (phones: tap to preview, tap again to place)
  await page.click('button:has-text("Market")');
  await page.click('.tabs button:has-text("Animals")');
  await page.click('.card:has-text("Cow") .card-buy');
  check(`${tag}: placing bar shows`, (await page.locator('.placing-bar').count()) === 1);
  await tap(31, 25);
  if (isMobile) {
    check(`${tag}: first tap only previews`, (await coins()) === 60000);
    await tap(31, 25);
  }
  check(`${tag}: cow placed and paid for`, (await coins()) === 59700, String(await coins()));
  await tap(34, 25);
  if (isMobile) await tap(34, 25);
  check(`${tag}: keeps placing the same item`, (await coins()) === 59400, String(await coins()));
  await page.click('.placing-bar button:has-text("Done")');

  // fences in a row, a gate turned, trees, a shed
  await page.click('button:has-text("Market")');
  await page.click('.tabs button:has-text("Decorations")');
  await page.click('.card:has-text("White Fence") .card-buy');
  for (let x = 28; x < 38; x++) { await tap(x + 0.5, 22.5); if (isMobile) await tap(x + 0.5, 22.5); }
  await page.click('.placing-bar button:has-text("Done")');
  const fences = (await state()).entities.filter((e) => e.defId === 'fence_straight').length;
  check(`${tag}: ten fences`, fences === 10, String(fences));
  await page.click('button:has-text("Market")');
  await page.click('.tabs button:has-text("Decorations")');
  await page.click('.card:has-text("Farm Gate") .card-buy');
  await page.click('.placing-bar button:has-text("Turn")');
  await tap(27.5, 25);
  if (isMobile) await tap(27.5, 25);
  await page.click('.placing-bar button:has-text("Done")');
  const gate = (await state()).entities.find((e) => e.defId === 'gate');
  check(`${tag}: gate placed turned`, gate?.rot === 1, JSON.stringify(gate));
  await page.click('button:has-text("Market")');
  await page.click('.tabs button:has-text("Trees")');
  await page.click('.card:has-text("Peach") .card-buy');
  for (const x of [29, 31, 33, 35]) { await tap(x + 0.5, 19.5); if (isMobile) await tap(x + 0.5, 19.5); }
  await page.click('.placing-bar button:has-text("Done")');
  await page.click('button:has-text("Market")');
  await page.click('.tabs button:has-text("Buildings")');
  await page.click('.card:has-text("Storage Shed") .card-buy');
  await tap(41, 27);
  if (isMobile) await tap(41, 27);
  await page.waitForTimeout(300);
  check(`${tag}: shed placed`, (await state()).entities.some((e) => e.defId === 'storage_shed'));

  // move the cow
  const cow = (await state()).entities.find((e) => e.defId === 'cow');
  await page.click('button:has-text("Move")');
  await tap(cow.x + 1, cow.y + 1);
  await tap(31, 31);
  if (isMobile) await tap(31, 31);
  const moved = (await state()).entities.find((e) => e.id === cow.id);
  check(`${tag}: cow moved, same timer`, moved.x !== cow.x || moved.y !== cow.y ? moved.cycleStartedAt === cow.cycleStartedAt : false, JSON.stringify(moved));

  // sell a peach tree, store another
  const peaches = (await state()).entities.filter((e) => e.defId === 'peach');
  await page.click('button:has-text("Sell")');
  await tap(peaches[0].x + 0.5, peaches[0].y + 0.5);
  check(`${tag}: sell asks first, with the price`, (await page.textContent('.confirm-box')).includes('25'));
  const before = await coins();
  await page.click('.confirm-box .btn.danger');
  await page.waitForTimeout(300);
  check(`${tag}: sold for 5%`, (await coins()) === before + 25, `${before} -> ${await coins()}`);
  await tap(peaches[1].x + 0.5, peaches[1].y + 0.5);
  await page.click('.confirm-box button:has-text("Put in storage")');
  await page.waitForTimeout(300);
  check(`${tag}: stored`, (await state()).storage.length === 1);
  await page.click('button:has-text("Multi-tool")');
  if (shots) {
    await page.evaluate(() => window.__farmTest.toScreen(0, 0));
    await page.screenshot({ path: `${shots}/${tag}-estate.png` });
  }
  await page.click('button:has-text("Storage")');
  await page.click('.storage > ul.cards .card-buy');
  await tap(29.5, 19.5);
  if (isMobile) await tap(29.5, 19.5);
  check(`${tag}: placed back from storage`, (await state()).storage.length === 0);
  if (shots) {
    // a fuller estate for the close-up: animals, decor, landmarks
    await page.evaluate(async () => {
      const t = window.__farmTest;
      const s = t.state();
      let n = s.nextEntityNumber;
      const add = (defId, x, y, extra = {}) => ({ id: `e${n++}`, type: extra.type ?? 'object', defId, x, y, rot: 0, ...extra });
      const P = (defId, x, y, facing = 0) => ({ id: `e${n++}`, type: 'producer', defId, x, y, cycleStartedAt: Date.now() - 4 * 86400000, facing });
      const more = [
        P('chicken', 27, 28), P('chicken', 28, 29), P('duck', 26, 30), P('pig', 33, 33), P('goat', 35, 30, 1), P('horse', 36, 33), P('sheep', 28, 32),
        P('lemon', 31, 19), P('lime', 33, 19), P('plum', 35, 19), P('banana', 37, 19), P('date', 39, 19),
        add('flower_bed', 22, 26), add('barrel', 25, 24), add('hay_roll', 24, 25), add('bench', 22, 29), add('scarecrow', 21, 23),
        add('well', 38, 22), add('tent', 22, 33), add('pond', 26, 36), add('silo', 45, 30), add('windmill', 41, 35),
        ...[0, 1, 2, 3, 4, 5].map((k) => add('dirt_path', 30 + k, 28)), ...[0, 1, 2, 3].map((k) => add('stone_path', 36 + k, 28)),
        ...[0, 1, 2, 3, 4].map((k) => add('wood_fence', 24, 31 + k, { rot: 1 })), add('fence_corner', 27, 22, { rot: 2 }),
      ];
      await t.patch({ entities: [...s.entities, ...more], nextEntityNumber: n });
    });
    await page.waitForTimeout(600);
    await page.click('[aria-label="Fit farm to screen"]');
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${shots}/${tag}-estate-full.png` });
    await page.click('[aria-label="Zoom in"]');
    await page.click('[aria-label="Zoom in"]');
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${shots}/${tag}-estate-closeup.png` });
  }
  await page.reload();
  await page.waitForSelector('.hud');
  await page.waitForTimeout(1000);
  for (let k = 0; k < 6; k++) await page.click('[aria-label="Zoom out"]');
  check(`${tag}: estate survives reload`, (await state()).entities.filter((e) => e.defId === 'fence_straight').length === 10);
  if (shots) {
    await page.click('button:has-text("Market")');
    await page.click('.tabs button:has-text("Decorations")');
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${shots}/${tag}-market-decor.png` });
    await page.click('.tabs button:has-text("Animals")');
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${shots}/${tag}-market-animals.png` });
    await page.keyboard.press('Escape');
  }
  check(`${tag}: no page errors`, errors.length === 0, errors.join(' | '));
  await ctx.close();
}

await run({ width: 1280, height: 800 }, false);
await run({ width: 390, height: 844 }, true);
await browser.close();
await close();
if (failures) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log('All B3 browser checks passed');
