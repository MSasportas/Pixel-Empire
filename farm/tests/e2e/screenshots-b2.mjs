// B2 review screenshots: first-time tips, harvesting with the farmer, the full seed market,
// a level-up, and a crop close to withering. Uses the e2e build only to find plots on screen;
// it looks the same as the normal build.
//   npx vite build --mode e2e && node tests/e2e/screenshots-b2.mjs docs/qa/b2
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { startPreview, launchArgs } from './server.mjs';

const out = process.argv[2] ?? 'docs/qa/b2';
mkdirSync(out, { recursive: true });
const { url, close } = await startPreview();
const browser = await chromium.launch({ args: launchArgs });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.error('page error:', e.message));
const shot = (name) => page.screenshot({ path: `${out}/${name}.png` });
const at = (x, y) => page.evaluate(([x, y]) => window.__farmTest.toScreen(x + 2, y + 2), [x, y]);

await page.goto(url);
await page.waitForSelector('.hud');
await page.waitForTimeout(2000);
// zoom in a little on the starter plots
for (let i = 0; i < 2; i++) await page.click('[aria-label="Zoom in"]');
await page.waitForTimeout(500);
await shot('01-first-tip');

let p = await at(8, 8);
await page.mouse.click(p.x, p.y);
await page.waitForTimeout(650);
await shot('02-harvest-coins');
await page.waitForTimeout(1200);
await shot('03-next-tip-plow');

// show a crop growing (tooltip)
await page.click('button:has-text("Skip tips")');
await page.click('button:has-text("Market")');
await page.waitForTimeout(500);
await shot('04-seed-market');
await page.keyboard.press('Escape');

// load a saved farm one XP short of level 2 with a ripe crop about to wither, via Settings -> Load
const now = Date.now();
const H = 3600_000;
const farm = {
  format: 'sunny-acres-farm', schemaVersion: 1, catalogVersion: 'classic-1.0.0', revision: 0, savedAt: now, farmId: 'home',
  state: {
    farmId: 'home', name: 'My Farm', createdAt: now, width: 48, height: 48, coins: 180, cash: 5, xp: 29, level: 1,
    entities: [
      { id: 'e1', type: 'plot', x: 8, y: 8, fallow: false, crop: { cropId: 'strawberry', catalogVersion: 'classic-1.0.0', plantedAt: now - 8.5 * H, readyAt: now - 4.5 * H, witherAt: now + 0.5 * H, harvestCoins: 35 } },
      { id: 'e2', type: 'plot', x: 12, y: 8, fallow: false, crop: null },
      { id: 'e3', type: 'plot', x: 16, y: 8, fallow: false, crop: { cropId: 'soybean', catalogVersion: 'classic-1.0.0', plantedAt: now - 10 * H, readyAt: now + 13 * H, witherAt: now + 37 * H, harvestCoins: 63 } },
    ],
    nextEntityNumber: 4, avatar: { x: 7, y: 7, name: 'Farmer' }, inventory: {}, unlocks: [], achievements: {}, mastery: {}, vehicle: null,
    tutorial: { step: 6, done: true }, settings: { musicVolume: 0.6, sfxVolume: 0.8, reducedMotion: false },
  },
};
writeFileSync('/tmp/farm-lv.json', JSON.stringify(farm));
await page.click('[aria-label="Settings"]');
await page.setInputFiles('input[type=file]', '/tmp/farm-lv.json');
await page.click('button:has-text("Yes, do it")');
await page.click('[aria-label="Close settings"]');
await page.click('[aria-label="Fit farm to screen"]');
for (let i = 0; i < 3; i++) await page.click('[aria-label="Zoom in"]');
await page.waitForTimeout(1200);
p = await at(8, 8);
await page.mouse.move(p.x, p.y);
await page.waitForTimeout(400);
await shot('05-wither-warning');
p = await at(12, 8);
await page.mouse.click(p.x, p.y);
await page.click('.card:has-text("Strawberries") .card-buy');
await page.waitForTimeout(1600);
await shot('06-level-up');
await browser.close();
close();
console.log('done');
