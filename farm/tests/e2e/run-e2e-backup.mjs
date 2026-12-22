// Farm backup browser checks: copy the farm code on one "phone", paste it into a brand-new one
// (like deleting and re-adding the iPhone Home Screen icon) and get the same farm back.
// Build first:  npx vite build --mode e2e --base=/Pixel-Empire/farm/
// Usage: node tests/e2e/run-e2e-backup.mjs [screenshot dir]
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
const viewport = { width: 390, height: 844 };

async function open() {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: shots ? 2 : 1, hasTouch: true, isMobile: true });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  await page.waitForSelector('.hud');
  await page.waitForSelector('#splash', { state: 'detached' });
  await page.waitForFunction(() => window.__farmTest);
  if (await page.locator('button:has-text("Skip tips")').count()) await page.click('button:has-text("Skip tips")');
  return { ctx, page, errors };
}
const openSettings = (page) => page.click('button[aria-label="Settings"], button[aria-label="Open settings"]');

const a = await open();
await a.page.evaluate((p) => window.__farmTest.patch(p), { coins: 12345, level: 7, xp: 600 });
await a.page.waitForTimeout(300);
await openSettings(a.page);
await a.page.click('button:has-text("Copy farm code")');
await a.page.waitForSelector('.msg');
check('copy: says the code was copied', /copied/i.test(await a.page.textContent('.msg')));
const code = await a.page.evaluate(() => navigator.clipboard.readText());
check('copy: the clipboard holds the farm', code.includes('sunny-acres-farm') && code.includes('12345'), `${code.length} chars`);
if (shots) await a.page.screenshot({ path: `${shots}/phone-backup-copied.png` });

// A new install starts with an empty farm.
const b = await open();
const before = await b.page.evaluate(() => window.__farmTest.state());
check('new install: starts as a new farm', before.coins !== 12345);
await openSettings(b.page);
await b.page.click('button:has-text("Paste farm code")');
await b.page.fill('.code-box textarea', 'not a farm');
await b.page.click('button:has-text("Load this farm")');
check('paste: junk is refused kindly', /isn't a farm save/.test(await b.page.textContent('.msg')));
await b.page.fill('.code-box textarea', code);
if (shots) await b.page.screenshot({ path: `${shots}/phone-backup-paste.png` });
await b.page.click('button:has-text("Load this farm")');
await b.page.click('button:has-text("Yes, do it")');
await b.page.waitForTimeout(500);
const after = await b.page.evaluate(() => window.__farmTest.state());
check('paste: the farm comes back', after.coins === 12345 && after.level === 7, `coins ${after.coins}, level ${after.level}`);
if (shots) await b.page.screenshot({ path: `${shots}/phone-backup-loaded.png` });
await b.page.reload();
await b.page.waitForSelector('.hud');
const reloaded = await b.page.evaluate(() => window.__farmTest.state());
check('paste: the farm is saved after reopening', reloaded.coins === 12345);

// Clipboard blocked: the code is shown to copy by hand.
const c = await open();
await c.page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('blocked')); });
await openSettings(c.page);
await c.page.click('button:has-text("Copy farm code")');
const shown = await c.page.inputValue('.code-box textarea');
check('copy blocked: the code is shown instead', shown.includes('sunny-acres-farm'));

check('no page errors', [a, b, c].every((x) => x.errors.length === 0), [a, b, c].flatMap((x) => x.errors).join('; '));
await browser.close();
await close();
if (failures) { console.error(`${failures} backup check(s) failed`); process.exit(1); }
console.log('All backup browser checks passed');
