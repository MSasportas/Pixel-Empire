// Raids on computer farms (build plan step 3): scout, drop animals, finish, results saved. Desktop and touch phone.
// Build first: npx vite build --mode e2e --base=/Pixel-Empire/farm/
// Usage: node tests/e2e/run-e2e-raid.mjs [screenshot dir]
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
  const tag = isMobile ? 'phone' : 'desktop';
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: isMobile, isMobile });
  const page = await ctx.newPage();
  const errors = [], missing = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('response', (r) => r.status() >= 400 && missing.push(r.url()));
  const state = () => page.evaluate(() => window.__farmTest.state());
  const shot = (name) => shots && page.screenshot({ path: `${shots}/${tag}-raid-${name}.png` });
  const tap = async (p) => (isMobile ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y));
  const raidPoint = (x, y) => page.evaluate(([x, y]) => window.__raidTest.toScreen(x, y), [x, y]);

  await page.goto(url);
  await page.waitForSelector('.hud');
  await page.waitForTimeout(1200);
  // skip the tips and give the farm 10 chickens so the raid has an army
  if (await page.locator('.tutorial button:has-text("Skip tips")').count()) await page.click('.tutorial button:has-text("Skip tips")');
  await page.evaluate(() => window.__farmTest.patch({ army: { chicken: 10 } }));
  await page.waitForTimeout(300);

  await page.click('.toolbar button:has-text("Raid")');
  await page.waitForSelector('.raid-bar');
  await page.waitForTimeout(800);
  check(`${tag}: Raid opens a computer farm to scout`, (await page.textContent('.raid-bar'))?.includes('Computer farm') ?? false, await page.textContent('.raid-bar'));
  check(`${tag}: the farm's buttons are hidden during a raid`, (await page.locator('.toolbar').count()) === 0 && (await page.locator('.hud').count()) === 0);
  check(`${tag}: the tray shows the 10 fed chickens`, (await page.textContent('.raid-tray'))?.includes('x10') ?? false, await page.textContent('.raid-tray'));
  await shot('scout');

  // another farm costs coins
  const coins0 = (await state()).coins;
  const seed0 = (await state()).raid.seed;
  await page.click('.raid-bar button:has-text("Find another farm")');
  await page.waitForTimeout(600);
  let s = await state();
  check(`${tag}: Find another farm costs 10 coins at level 1`, s.coins === coins0 - 10 && s.raid.seed === seed0 + 1, `${coins0} -> ${s.coins}`);

  // a tap inside the fence drops nothing
  await tap(await raidPoint(320, 320));
  await page.waitForTimeout(200);
  check(`${tag}: tapping inside the fence drops nothing`, (await page.textContent('.raid-tray'))?.includes('x10') ?? false);

  // drop every chicken near the biggest stack, outside the fence
  const target = await page.evaluate(() => {
    const st = [...window.__raidTest.sim().stacks].sort((a, b) => b.hay0 - a.hay0)[0];
    const opts = [[st.x, 60], [st.x, 580], [60, st.y], [580, st.y]];
    return opts.sort((a, b) => Math.hypot(a[0] - st.x, a[1] - st.y) - Math.hypot(b[0] - st.x, b[1] - st.y))[0];
  });
  for (let i = 0; i < 10; i++) {
    await tap(await raidPoint(target[0] + (i % 3) * 8, target[1] + (i % 2) * 8));
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(600);
  s = await state();
  check(`${tag}: the first drop starts the raid (animals then need a rest)`, !!s.raid.active && s.raid.readyAt > Date.now(), JSON.stringify(s.raid));
  check(`${tag}: the raid timer and needles show`, (await page.locator('.raid-clock').count()) === 1 && (await page.locator('.raid-needles span').count()) === 3);
  const sent = await page.evaluate(() => Object.values(window.__raidTest.sim().sent).reduce((a, b) => a + b, 0));
  check(`${tag}: all 10 chickens went in`, sent === 10, String(sent));
  await page.waitForTimeout(3000);
  await shot('raid');

  // speed the raid up to the end in the sim, then let the screen settle it
  await page.evaluate(() => { const sim = window.__raidTest.sim(); for (let i = 0; i < 100 * 30 && sim.phase !== 'over'; i++) sim.advance(1 / 30); });
  await page.waitForSelector('.raid-result');
  await page.waitForSelector('.raid-rows', { timeout: 5000 });
  await page.waitForTimeout(400);
  const found = await page.evaluate(() => window.__raidTest.sim().found);
  const lost = await page.evaluate(() => Object.values(window.__raidTest.sim().outcome().lost).reduce((a, b) => a + b, 0));
  s = await state();
  check(`${tag}: the result is saved: ribbons, a raid counted, no raid going on`, s.ribbons === found && s.stats.raids === 1 && s.raid.active === null, JSON.stringify({ found, ribbons: s.ribbons, stats: s.stats }));
  check(`${tag}: netted chickens leave the barn`, (s.army.chicken ?? 0) === 10 - lost, `${s.army.chicken} left, ${lost} lost`);
  check(`${tag}: the result window lists coins and hay`, (await page.textContent('.raid-rows'))?.includes('Coins') ?? false);
  await shot('result');
  await page.click('.raid-result button:has-text("Go home")');
  await page.waitForSelector('.toolbar');
  await page.waitForTimeout(400);
  check(`${tag}: back home, the Raid button shows the rest time`, /\d+m/.test((await page.textContent('.toolbar')) ?? ''), await page.textContent('.toolbar'));
  await page.click('.toolbar button[title*="resting"]');
  await page.waitForTimeout(300);
  check(`${tag}: resting animals can't raid`, (await page.locator('.raid-bar').count()) === 0);
  // a reload keeps the result
  await page.reload();
  await page.waitForSelector('.hud');
  await page.waitForTimeout(1000);
  s = await state();
  check(`${tag}: the raid result survives a reload`, s.stats.raids === 1 && s.ribbons === found);
  check(`${tag}: no missing files`, missing.length === 0, missing.join(', '));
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
console.log(failures ? `${failures} check(s) failed` : 'All raid browser checks passed');
process.exit(failures ? 1 : 0);
