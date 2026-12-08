// Low-poly prototype QA: opens the showcase farm in a real browser and saves screenshots at
// several zoom levels, plus the same farm in classic art for a before/after.
//   npx vite build --mode e2e && node tests/e2e/lowpoly-shots.mjs OUT_DIR
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { launchArgs, startPreview } from './server.mjs';

const out = process.argv[2] ?? 'docs/qa/lowpoly';
mkdirSync(out, { recursive: true });
const { url, close } = await startPreview();
const browser = await chromium.launch({ args: launchArgs });
const errors = [];

async function open(hash, viewport, dpr = 2) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: dpr });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${url}#${hash}`);
  await page.waitForFunction(() => !!window.__farmTest, null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  // dismiss the tutorial / help if it shows
  for (const label of ['No thanks', 'Skip', 'Close']) {
    const b = page.getByRole('button', { name: label });
    if (await b.count()) await b.first().click().catch(() => {});
  }
  await page.waitForTimeout(300);
  return { ctx, page };
}

async function zoomTo(page, gx, gy, steps) {
  const p = await page.evaluate(([x, y]) => window.__farmTest.toScreen(x, y), [gx, gy]);
  await page.mouse.move(p.x, p.y);
  for (let i = 0; i < Math.abs(steps); i++) {
    await page.mouse.wheel(0, steps > 0 ? -200 : 200);
    await page.waitForTimeout(40);
  }
  await page.waitForTimeout(400);
}

const shots = [];
async function shot(page, name) {
  const path = `${out}/${name}.png`;
  await page.screenshot({ path });
  shots.push(path);
}

// desktop, low-poly
{
  const { ctx, page } = await open('showcase', { width: 1440, height: 900 });
  await shot(page, 'desktop-full-farm');
  await zoomTo(page, 24, 24, 3);
  await shot(page, 'desktop-medium');
  await zoomTo(page, 14, 10, 4);
  await shot(page, 'desktop-closeup-crops');
  await ctx.close();
}
{
  const { ctx, page } = await open('showcase', { width: 1440, height: 900 });
  await zoomTo(page, 40, 22, 6);
  await shot(page, 'desktop-closeup-animals');
  await ctx.close();
}
{
  const { ctx, page } = await open('showcase', { width: 1440, height: 900 });
  await zoomTo(page, 40, 30, 5);
  await shot(page, 'desktop-closeup-buildings');
  await ctx.close();
}
{
  const { ctx, page } = await open('showcase', { width: 1440, height: 900 });
  await zoomTo(page, 15, 46, 6);
  await shot(page, 'desktop-closeup-orchard');
  await ctx.close();
}
// classic art, same farm, same framing (before)
{
  const { ctx, page } = await open('showcase,classic', { width: 1440, height: 900 });
  await shot(page, 'before-classic-full-farm');
  await zoomTo(page, 24, 24, 3);
  await shot(page, 'before-classic-medium');
  await ctx.close();
}
{
  const { ctx, page } = await open('showcase', { width: 1440, height: 900 });
  await zoomTo(page, 24, 24, 3);
  await shot(page, 'after-lowpoly-medium');
  await ctx.close();
}
// phone
{
  const { ctx, page } = await open('showcase', { width: 390, height: 844 }, 3);
  await shot(page, 'phone-farm');
  await zoomTo(page, 20, 18, 4);
  await shot(page, 'phone-closeup');
  await ctx.close();
}
await browser.close();
close();
console.log(shots.join('\n'));
if (errors.length) { console.log('PAGE ERRORS:\n' + [...new Set(errors)].join('\n')); process.exitCode = 1; }
