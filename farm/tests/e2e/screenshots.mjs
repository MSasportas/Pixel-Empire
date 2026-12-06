// In-game screenshots for the B1 visual review (spec 4.7): full farm, medium zoom,
// crop close-up, market open, neighbour strip, and a phone view.
//   npm run build && npm run shots
import { chromium, devices } from 'playwright';
import { mkdirSync } from 'node:fs';
import { startPreview, launchArgs } from './server.mjs';

const out = process.argv[2] ?? 'docs/qa/b1';
mkdirSync(out, { recursive: true });
const { url, close } = await startPreview();
const browser = await chromium.launch({ args: launchArgs });

async function open(ctxOpts) {
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('page error:', e.message));
  page.on('console', (m) => m.type() === 'error' && console.error('console:', m.text()));
  await page.goto(url + '?farm=reference');
  await page.waitForSelector('.hud');
  await page.waitForTimeout(2500);
  return { ctx, page };
}

const shot = (page, name) => page.screenshot({ path: `${out}/${name}.png` });
const zoomTo = async (page, pct) => {
  // use the zoom buttons like a player would
  await page.click('[aria-label="Fit farm to screen"]');
  let cur = parseInt(await page.textContent('.zoom-pct'));
  for (let i = 0; i < 20 && Math.abs(cur - pct) > 12; i++) {
    await page.click(cur < pct ? '[aria-label="Zoom in"]' : '[aria-label="Zoom out"]');
    cur = parseInt(await page.textContent('.zoom-pct'));
  }
  await page.waitForTimeout(300);
};

{
  const { ctx, page } = await open({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await shot(page, '01-full-farm');
  await zoomTo(page, 100);
  await shot(page, '02-medium-zoom');
  // pan toward the fields and zoom in on crops
  await page.mouse.move(720, 450);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -200);
  await page.waitForTimeout(300);
  await page.mouse.move(700, 440);
  await page.mouse.down();
  await page.mouse.move(700, 700, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  await page.mouse.move(640, 430);
  await page.waitForTimeout(400);
  await shot(page, '03-crop-closeup');
  await page.click('[aria-label="Fit farm to screen"]');
  await page.click('button:has-text("Market")');
  await page.waitForTimeout(500);
  await shot(page, '04-market');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  await page.locator('.neighbors').screenshot({ path: `${out}/05-neighbour-strip.png` });
  await ctx.close();
}
{
  const { ctx, page } = await open({ ...devices['iPhone 13'] });
  await shot(page, '06-phone-portrait');
  await ctx.close();
}
{
  const { ctx, page } = await open({ ...devices['iPhone 13 landscape'] });
  await shot(page, '07-phone-landscape');
  await ctx.close();
}
await browser.close();
close();
console.log('Screenshots in', out);
