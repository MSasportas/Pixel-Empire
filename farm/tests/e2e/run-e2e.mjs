// Browser checks against the real production bundle served under the GitHub Pages
// sub-path, with real IndexedDB. Build first:  npx vite build --mode e2e --base=/Pixel-Empire/farm/
import { chromium } from 'playwright';
import { startPreview, launchArgs } from './server.mjs';

const BASE = '/Pixel-Empire/farm/';
const { url: root, close } = await startPreview(BASE);
const url = root.endsWith(BASE) ? root : new URL(BASE, root).href;
const browser = await chromium.launch({ args: launchArgs });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
let failures = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`);
  if (!ok) failures++;
};
const coins = async (page) => Number((await page.textContent('.pill.money:not(.cash) b')).replace(/,/g, ''));
const xp = async (page) => Number((await page.getAttribute('[aria-label="Experience"]', 'aria-label')) && (await page.textContent('[aria-label="Experience"]')).split('/')[0].replace(/[^0-9]/g, ''));
const plotCenter = (page, x, y) => page.evaluate(([x, y]) => window.__farmTest.toScreen(x + 2, y + 2), [x, y]);

const errors = [];
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(e.message));
const missing = [];
page.on('response', (r) => r.status() >= 400 && missing.push(r.url()));
await page.goto(url);
await page.waitForSelector('.hud');
await page.waitForTimeout(1500);
check('starter farm balances', (await coins(page)) === 200);
check('tutorial starts on tip 1', (await page.textContent('.tutorial'))?.includes('Tip 1 of 6') ?? false);
check('no missing files under the sub-path', missing.length === 0, missing.join(', '));

// harvest a ripe starter plot
let p = await plotCenter(page, 8, 8);
await page.mouse.click(p.x, p.y);
await page.waitForTimeout(1400);
check('harvest pays 35 coins', (await coins(page)) === 235, String(await coins(page)));
check('tutorial moves on after harvesting', (await page.textContent('.tutorial'))?.includes('Plow the land') ?? false);

// double click on the second ripe plot harvests once
p = await plotCenter(page, 12, 8);
await page.mouse.dblclick(p.x, p.y);
await page.waitForTimeout(1600);
check('double click harvests once', (await coins(page)) === 270, String(await coins(page)));

// reload keeps everything
await page.reload();
await page.waitForSelector('.hud');
await page.waitForTimeout(1200);
check('save survives reload', (await coins(page)) === 270);
check('tutorial resumes after reload', (await page.textContent('.tutorial'))?.includes('Plow the land') ?? false);
await page.click('button:has-text("Skip tips")');
await page.waitForTimeout(300);
check('tips can be skipped', (await page.locator('.tutorial').count()) === 0);

// plant on a plowed plot through the market, then move time forward 4 hours
p = await plotCenter(page, 12, 12);
await page.mouse.click(p.x, p.y);
await page.waitForSelector('.market');
await page.click('.card:has-text("Strawberries") .card-buy');
await page.waitForTimeout(1400);
check('planting costs 10 and gives 1 XP', (await coins(page)) === 260 && (await xp(page)) === 1, `${await coins(page)} coins`);
await page.evaluate(() => (window.__clockOffset = 4 * 3600 * 1000 + 5000));
await page.waitForTimeout(1300);
await page.click('[aria-label="Fit farm to screen"]');
p = await plotCenter(page, 12, 12);
await page.mouse.click(p.x, p.y);
await page.waitForTimeout(1400);
check('crop ripens from stored timestamps (clock moved 4h)', (await coins(page)) === 295, String(await coins(page)));

// plow new land
await page.click('button:has-text("Plow")');
p = await plotCenter(page, 24, 24);
await page.mouse.click(p.x, p.y);
await page.waitForTimeout(1400);
check('plowing costs 15 coins', (await coins(page)) === 280, String(await coins(page)));
// drag does not plow
const before = await coins(page);
p = await plotCenter(page, 28, 28);
await page.mouse.move(p.x, p.y);
await page.mouse.down();
await page.mouse.move(p.x + 120, p.y + 60, { steps: 6 });
await page.mouse.up();
await page.waitForTimeout(500);
check('dragging pans instead of plowing', (await coins(page)) === before);

// a second tab is view-only and cannot overwrite
const page2 = await ctx.newPage();
await page2.goto(url);
await page2.waitForSelector('.hud');
await page2.waitForTimeout(1200);
check('second tab opens view-only', (await page2.locator('.banner').textContent())?.includes('view only') ?? false);
await page2.close();

// export downloads a farm file
await page.click('[aria-label="Settings"]');
const [dl] = await Promise.all([page.waitForEvent('download'), page.click('button:has-text("Save farm to a file")')]);
const text = await (await dl.createReadStream()).toArray().then((c) => Buffer.concat(c).toString());
check('export writes a valid farm file', JSON.parse(text).format === 'sunny-acres-farm');

check('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
close();
console.log(failures ? `${failures} check(s) failed` : 'All browser checks passed');
process.exit(failures ? 1 : 0);
