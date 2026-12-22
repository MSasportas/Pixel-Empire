// Haystack Raids farm: browser checks against the real bundle served under the GitHub Pages sub-path,
// with real IndexedDB, on a desktop and a touch phone. Build first:
//   npx vite build --mode e2e --base=/Pixel-Empire/farm/
// Usage: node tests/e2e/run-e2e.mjs [screenshot dir]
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
const H = 3600_000;

async function run(viewport, isMobile) {
  const tag = isMobile ? 'phone' : 'desktop';
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: isMobile, isMobile });
  const page = await ctx.newPage();
  const errors = [], missing = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('response', (r) => r.status() >= 400 && missing.push(r.url()));
  const state = () => page.evaluate(() => window.__farmTest.state());
  const live = () => page.evaluate(() => window.__farmTest.live());
  const shot = (name) => shots && page.screenshot({ path: `${shots}/${tag}-${name}.png` });
  /** Screen point over the middle of an entity's footprint. */
  const at = async (id) => page.evaluate((id) => {
    const t = window.__farmTest;
    const e = t.state().entities.find((x) => x.id === id);
    const fp = e.type === 'field' ? { w: 4, h: 4 } : ({ silo: { w: 3, h: 3 }, barn: { w: 8, h: 6 }, haystack: { w: 3, h: 3 } }[e.defId] ?? { w: 1, h: 1 });
    return t.toScreen(e.x + fp.w / 2, e.y + fp.h / 2);
  }, id);
  const tap = async (p) => (isMobile ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y));
  const byDef = async (defId) => (await state()).entities.find((e) => e.defId === defId);

  await page.goto(url);
  await page.waitForSelector('.hud');
  await page.waitForTimeout(1500);
  let s = await state();
  check(`${tag}: starter farm: 1,500 coins, 4 chickens, 3 fields, 2 haystacks with 3 needles`,
    s.coins === 1500 && s.army.chicken === 4 && s.entities.filter((e) => e.type === 'field').length === 3 &&
    s.entities.filter((e) => e.defId === 'haystack').reduce((a, e) => a + e.needles, 0) === 3, JSON.stringify({ coins: s.coins, army: s.army }));
  check(`${tag}: tutorial starts on tip 1 of 5`, (await page.textContent('.tutorial'))?.includes('Tip 1 of 5') ?? false);
  check(`${tag}: no missing files under the sub-path`, missing.length === 0, missing.join(', '));
  await shot('start');

  // Tap the silo: its window opens and the tutorial moves on.
  const silo = await byDef('silo');
  await tap(await at(silo.id));
  await page.waitForTimeout(500);
  check(`${tag}: tapping the Feed Silo opens it`, (await page.locator('[role=dialog][aria-label="Feed Silo"]').count()) === 1);
  check(`${tag}: silo shows wheat`, (await page.textContent('.silo-rows'))?.includes('Wheat') ?? false);
  await shot('silo');
  await page.click('[role=dialog] .close');
  await page.waitForTimeout(300);
  check(`${tag}: tutorial moves on to the barn`, (await page.textContent('.tutorial'))?.includes('Your animal army') ?? false);

  // Barn: buy a chicken.
  const barn = await byDef('barn');
  await tap(await at(barn.id));
  await page.waitForTimeout(500);
  check(`${tag}: tapping the barn opens it`, (await page.locator('[role=dialog][aria-label="Red Barn"]').count()) === 1);
  await page.click('.army .card:has-text("Chicken") .card-buy:not(.sell)');
  await page.waitForTimeout(700);
  s = await state();
  check(`${tag}: buying a chicken costs 300 coins`, s.army.chicken === 5 && s.coins === 1200, `${s.army.chicken} chickens, ${s.coins} coins`);
  await shot('barn');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  check(`${tag}: Esc closes the window`, (await page.locator('[role=dialog]').count()) === 0);

  // Haystack: move a needle to the other stack.
  const stacks = (await state()).entities.filter((e) => e.defId === 'haystack');
  await tap(await at(stacks[0].id));
  await page.waitForTimeout(500);
  check(`${tag}: tapping a haystack opens it`, (await page.locator('[role=dialog][aria-label="Haystack 1"]').count()) === 1);
  await page.click('[role=dialog] button:has-text("To haystack 2")');
  await page.waitForTimeout(600);
  s = await state();
  const needles = s.entities.filter((e) => e.defId === 'haystack').map((e) => e.needles);
  check(`${tag}: a needle moves to haystack 2`, needles[0] === 1 && needles[1] === 2, JSON.stringify(needles));
  await shot('haystack');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  check(`${tag}: tutorial moves on to Edit farm`, (await page.textContent('.tutorial'))?.includes('Make it yours') ?? false);

  // The market says how many fields you may have.
  await page.click('.toolbar button:has-text("Market")');
  await page.waitForSelector('.modal.market');
  await shot('market-fields');
  check(`${tag}: the market shows the field limit`, (await page.textContent('.field-limit'))?.includes('Fields: 3 of 5') ?? false, await page.textContent('.field-limit'));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);

  // Market: buy a wheat field and place it (touch: first tap previews, second places).
  await page.click('.toolbar button:has-text("Market")');
  await page.waitForSelector('.modal.market');
  await page.click('.market .card:has-text("Wheat") .card-buy');
  await page.waitForTimeout(300);
  const spot = await page.evaluate(() => window.__farmTest.toScreen(18, 14));
  await tap(spot);
  if (isMobile) { await page.waitForTimeout(300); await tap(spot); }
  await page.waitForTimeout(700);
  s = await state();
  check(`${tag}: a new wheat field is placed on the field grid`, s.entities.some((e) => e.type === 'field' && e.x === 16 && e.y === 12) && s.coins === 1100, `${s.coins} coins`);
  await page.click('.placing-bar button:has-text("Done")');
  await page.waitForTimeout(300);

  // Tap the field: its window offers other crops.
  const field = s.entities.find((e) => e.type === 'field' && e.x === 16 && e.y === 12);
  await tap(await at(field.id));
  await page.waitForTimeout(500);
  check(`${tag}: tapping a field opens it`, (await page.locator('[role=dialog][aria-label="Wheat field"]').count()) === 1);
  await page.click('[role=dialog] .card:has-text("Hay") .card-buy');
  await page.waitForTimeout(600);
  s = await state();
  check(`${tag}: switching the field to hay costs 100`, s.entities.find((e) => e.id === field.id)?.cropId === 'hay' && s.coins === 1000, `${s.coins} coins`);

  // Edit farm: drag the barn somewhere else, undo, drag again, then save.
  await page.click('.toolbar button:has-text("Edit farm")');
  await page.waitForTimeout(300);
  check(`${tag}: Edit farm opens its bar`, (await page.locator('.edit-bar').count()) === 1);
  check(`${tag}: tutorial moves on after Edit farm`, (await page.textContent('.tutorial'))?.includes('Follow your goals') ?? false);
  const drag = async (fromId, dx, dy) => {
    // grab and drop in the middle of a cell, so the move is exactly dx, dy cells
    const e = (await state()).entities.find((x) => x.id === fromId);
    const a = await page.evaluate(([x, y]) => window.__farmTest.toScreen(x, y), [e.x + 4.5, e.y + 3.5]);
    const b = await page.evaluate(([x, y]) => window.__farmTest.toScreen(x, y), [e.x + 4.5 + dx, e.y + 3.5 + dy]);
    if (isMobile) {
      // touch drag through CDP
      const cdp = await ctx.newCDPSession(page);
      const ev = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: p.x, y: p.y }] });
      await ev('touchStart', a);
      for (let k = 1; k <= 12; k++) { await ev('touchMove', { x: a.x + ((b.x - a.x) * k) / 12, y: a.y + ((b.y - a.y) * k) / 12 }); await page.waitForTimeout(16); }
      await ev('touchEnd', b);
    } else {
      await page.mouse.move(a.x, a.y);
      await page.mouse.down();
      for (let k = 1; k <= 12; k++) await page.mouse.move(a.x + ((b.x - a.x) * k) / 12, a.y + ((b.y - a.y) * k) / 12);
      await page.mouse.up();
    }
    await page.waitForTimeout(400);
  };
  const barnAt0 = await byDef('barn');
  await drag(barnAt0.id, 0, 12);
  check(`${tag}: dragging in Edit farm does not save yet`, (await byDef('barn')).y === barnAt0.y);
  check(`${tag}: Edit farm counts the move`, (await page.textContent('.edit-hint'))?.includes('1 moved') ?? false, await page.textContent('.edit-hint'));
  await shot('edit');
  await page.click('.edit-bar button:has-text("Undo")');
  await page.waitForTimeout(300);
  check(`${tag}: Undo puts it back`, (await page.textContent('.edit-hint'))?.includes('Drag anything') ?? false);
  // drag the barn onto the silo: Save is blocked
  const siloNow = await byDef('silo');
  await drag(barnAt0.id, siloNow.x - barnAt0.x, 0);
  check(`${tag}: overlapping things block Save`, await page.locator('.edit-save').isDisabled());
  await page.click('.edit-bar button:has-text("Undo")');
  await page.waitForTimeout(300);
  await drag(barnAt0.id, 0, 12);
  await page.click('.edit-save');
  await page.waitForTimeout(700);
  const barnAt1 = await byDef('barn');
  check(`${tag}: Save moves the barn for good`, barnAt1.y === barnAt0.y + 12 && barnAt1.x === barnAt0.x, `${barnAt0.x},${barnAt0.y} -> ${barnAt1.x},${barnAt1.y}`);
  check(`${tag}: Edit farm closes after Save`, (await page.locator('.edit-bar').count()) === 0);

  // After the tutorial the goal card shows what to do next, and pays out.
  await page.click('.tutorial button:has-text("Let\'s farm")');
  await page.waitForSelector('.tutorial', { state: 'detached' });
  await page.waitForTimeout(300);
  check(`${tag}: goal card appears after the tutorial`, (await page.locator('.goal-card').count()) === 1);
  await shot('goal');
  check(`${tag}: buying a field finished the first goal`, (await page.textContent('.goal-card'))?.includes('Goal done') ?? false, await page.textContent('.goal-card'));
  const coinsBefore = (await state()).coins;
  await page.click('.goal-card button:has-text("Claim")');
  await page.waitForTimeout(600);
  check(`${tag}: claiming a goal pays coins`, (await state()).coins === coinsBefore + 100, `${coinsBefore} -> ${(await state()).coins}`);
  await page.click('.pill.level');
  await page.waitForTimeout(300);
  await shot('level');
  check(`${tag}: the level star explains how to get XP`, (await page.textContent('[role=dialog][aria-label="Levels"]'))?.includes('How to get XP') ?? false);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // Time passes: the silo fills (2 wheat fields) and the haystacks grow (2 hay fields).
  const before = await live();
  await page.evaluate((ms) => (window.__clockOffset = ms), 3 * H);
  await page.waitForTimeout(1300);
  const later = await live();
  const hay0 = before.entities.filter((e) => e.defId === 'haystack').reduce((a, e) => a + e.hay, 0);
  const hay1 = later.entities.filter((e) => e.defId === 'haystack').reduce((a, e) => a + e.hay, 0);
  check(`${tag}: 3 hours later the wheat went up by 2x30x3 - 5x5x3 = 105`, Math.abs(later.silo.stock.wheat - before.silo.stock.wheat - 105) < 1, `${before.silo.stock.wheat} -> ${later.silo.stock.wheat}`);
  check(`${tag}: and the haystacks gained hay`, hay1 - hay0 > 100, `${hay0} -> ${hay1}`);

  // Reload keeps everything.
  await page.reload();
  await page.waitForSelector('.hud');
  await page.waitForTimeout(1200);
  s = await state();
  check(`${tag}: everything survives a reload`, s.coins === 1100 && s.army.chicken === 5 && (await byDef('barn')).y === barnAt1.y);

  // Every visible button has a name, on the farm and in each window.
  const unnamed = () => page.$$eval('button', (bs) => bs.filter((b) => b.offsetParent !== null && !(b.getAttribute('aria-label') || b.textContent.trim() || b.title)).map((b) => b.outerHTML.slice(0, 80)));
  const noName = [...(await unnamed())];
  for (const open of [() => page.click('.toolbar button:has-text("Market")'), () => page.click('.toolbar button:has-text("Barn")'), () => page.click('.toolbar button:has-text("Storage")'), () => page.click('[aria-label="Settings"]')]) {
    await open();
    await page.waitForTimeout(300);
    noName.push(...(await unnamed()));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }
  check(`${tag}: every button has a name`, noName.length === 0, noName.join(' | '));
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
console.log(failures ? `${failures} check(s) failed` : 'All farm browser checks passed');
process.exit(failures ? 1 : 0);
